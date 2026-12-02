#!/usr/bin/env node
// Atualiza somente arquivos do aplicativo. Não executa npm, migrações ou publicação.
import {
  existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync,
  renameSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';

const PROJECT_NAME = 'para-sempre-cris';
const RELEASE = '2.2.0';
const ACCEPTED_VERSIONS = ['2.0.0', '2.1.0', RELEASE];
const BACKUPS = '.cris-update-backups';
const LOCK_MARKER = 'node_modules/.cris-lock.sha256';
const ROOT_FILES = [
  'package.json', 'package-lock.json', 'next.config.ts', 'tsconfig.json',
  'next-env.d.ts', 'README.md', 'INICIAR.bat', 'ATUALIZAR.bat',
];
const TREES = ['src', 'public', 'scripts', 'docs', 'tests', 'migrations', 'out', 'relatos-originais'];
const REQUIRED_SOURCE = [
  ...ROOT_FILES, 'src/server/worker.js', 'src/app/page.tsx',
  'scripts/update-project.mjs', 'scripts/dev.mjs', 'scripts/local-server.mjs',
  'migrations/0001_init.sql', 'migrations/0002_seed.sql', 'migrations/0003_more_family_stories.sql',
  'relatos-originais/Relato Denice.txt', 'relatos-originais/Relato Anacarla.txt',
  'relatos-originais/relato catia(irmã mais velha).docx',
  'relatos-originais/relato catia(irmã mais velha).extraido.txt',
  'out/index.html', 'out/admin/index.html',
];
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const canonical = (value) => JSON.stringify(sortObject(value));

function sortObject(value) {
  if (Array.isArray(value)) return value.map(sortObject);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortObject(value[key])]));
  }
  return value;
}

function validRelative(name) {
  if (!name || isAbsolute(name) || /[\\\x00-\x1f<>:"|?*]/.test(name)) {
    throw new Error(`Caminho de arquivo inválido no pacote: ${name}`);
  }
  const parts = name.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..' || /[. ]$/.test(part)
    || /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(part))) {
    throw new Error(`Caminho de arquivo inválido no pacote: ${name}`);
  }
  return parts;
}

function inspect(root, name) {
  const parts = validRelative(name);
  let current = root;
  for (let index = 0; index < parts.length; index += 1) {
    current = join(current, parts[index]);
    let stat;
    try { stat = lstatSync(current); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    if (stat.isSymbolicLink()) throw new Error(`Link ou junção não permitido: ${name}`);
    if (index < parts.length - 1 && !stat.isDirectory()) {
      throw new Error(`Um arquivo ocupa o lugar de uma pasta: ${name}`);
    }
    if (index === parts.length - 1) return stat;
  }
  return null;
}

function fileState(root, name, required = false) {
  const stat = inspect(root, name);
  if (!stat) {
    if (required) throw new Error(`Arquivo necessário não encontrado: ${name}`);
    return null;
  }
  if (!stat.isFile()) throw new Error(`O caminho precisa ser um arquivo comum: ${name}`);
  const bytes = readFileSync(join(root, name));
  return { sha256: sha256(bytes), size: bytes.length, mode: stat.mode & 0o777, bytes };
}

function readJson(root, name) {
  const file = fileState(root, name, true);
  try { return JSON.parse(file.bytes.toString('utf8').replace(/^\uFEFF/, '')); }
  catch { throw new Error(`JSON inválido em ${name}. Não foi feita nenhuma alteração.`); }
}

function rootsOverlap(source, target) {
  const normalize = (p) => process.platform === 'win32' ? p.toLowerCase() : p;
  const within = (a, b) => {
    const rest = relative(normalize(a), normalize(b));
    return rest === '' || (!isAbsolute(rest) && rest !== '..' && !rest.startsWith(`..${sep}`));
  };
  return within(source, target) || within(target, source);
}

function ignoreEntry(name) {
  return name.startsWith('.') || name === 'node_modules' || name === '__pycache__'
    || name === 'wrangler.jsonc' || /(?:\.pyc|\.pyo|\.log|\.tsbuildinfo)$/i.test(name);
}

function walk(root, directory, files) {
  const stat = inspect(root, directory);
  if (!stat) return;
  if (!stat.isDirectory()) throw new Error(`Pasta necessária inválida: ${directory}`);
  for (const entry of readdirSync(join(root, directory)).sort()) {
    if (ignoreEntry(entry)) continue;
    const name = `${directory}/${entry}`;
    const info = inspect(root, name);
    if (info.isDirectory()) walk(root, name, files);
    else if (info.isFile()) files.push(name);
    else throw new Error(`Tipo de arquivo não permitido: ${name}`);
  }
}

function lockWithoutRelease(lock) {
  const normalized = structuredClone(lock);
  delete normalized.version;
  if (normalized.packages?.['']) delete normalized.packages[''].version;
  return normalized;
}

function checkLock(lock, manifest) {
  if (lock.name !== PROJECT_NAME || lock.version !== manifest.version || lock.lockfileVersion !== 3
    || lock.packages?.['']?.name !== PROJECT_NAME || lock.packages[''].version !== manifest.version) {
    throw new Error('package.json e package-lock.json não correspondem. Use o pacote completo.');
  }
  for (const section of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    if (canonical(manifest[section] ?? {}) !== canonical(lock.packages[''][section] ?? {})) {
      throw new Error(`As ${section} do package.json não correspondem ao lock.`);
    }
  }
}

// Um marcador válido confirma a instalação anterior. Conferimos também todas as
// versões presentes e a existência das dependências obrigatórias, sem instalar nada.
function installedDependenciesMatch(target, lock) {
  for (const [name, item] of Object.entries(lock.packages)) {
    if (name === '') continue;
    if (!name.startsWith('node_modules/') || item.link || !item.version) return false;
    const stat = inspect(target, `${name}/package.json`);
    if (!stat) {
      if (!item.optional) return false;
      continue;
    }
    const installed = readJson(target, `${name}/package.json`);
    const expectedName = item.name ?? name.split('node_modules/').at(-1);
    if (installed.name !== expectedName || installed.version !== item.version) return false;
  }
  return fileState(target, 'node_modules/next/package.json') !== null;
}

export function planUpdate({ sourceRoot, targetRoot }) {
  const source = realpathSync(resolve(sourceRoot));
  const target = realpathSync(resolve(targetRoot));
  if (!lstatSync(source).isDirectory() || !lstatSync(target).isDirectory()) {
    throw new Error('Escolha a pasta do projeto, não um arquivo ou o ZIP.');
  }
  if (rootsOverlap(source, target)) {
    throw new Error('As pastas nova e instalada precisam ser separadas, sem uma dentro da outra.');
  }
  const incoming = readJson(source, 'package.json');
  const installed = readJson(target, 'package.json');
  if (incoming.name !== PROJECT_NAME || installed.name !== PROJECT_NAME) {
    throw new Error('A pasta escolhida não é uma instalação do memorial Para Sempre, Cris.');
  }
  if (incoming.version !== RELEASE || !ACCEPTED_VERSIONS.includes(installed.version)) {
    throw new Error(`Este atualizador aceita as versões ${ACCEPTED_VERSIONS.join(', ')} e aplica somente ${RELEASE}.`);
  }
  for (const name of REQUIRED_SOURCE) fileState(source, name, true);
  for (const name of ['src/server/worker.js', 'scripts/dev.mjs', 'wrangler.jsonc', 'INICIAR.bat']) {
    fileState(target, name, true);
  }
  const newLock = readJson(source, 'package-lock.json');
  const oldLock = readJson(target, 'package-lock.json');
  checkLock(newLock, incoming);
  checkLock(oldLock, installed);
  if (canonical(lockWithoutRelease(newLock)) !== canonical(lockWithoutRelease(oldLock))) {
    throw new Error('As dependências deste projeto diferem do pacote. A atualização foi interrompida para preservar a instalação.');
  }
  const names = [...ROOT_FILES];
  for (const directory of TREES) walk(source, directory, names);
  // Rejeita também colisões que seriam o mesmo arquivo no Windows.
  const folded = new Set();
  const changes = [];
  const warnings = [];
  const preservedOriginals = [];
  for (const name of names.sort()) {
    const key = name.toLowerCase();
    if (folded.has(key)) throw new Error(`Nomes de arquivo duplicados no pacote: ${name}`);
    folded.add(key);
    const after = fileState(source, name, true);
    const before = fileState(target, name);
    if (before?.sha256 === after.sha256) continue;
    if (name.startsWith('migrations/') && before) {
      throw new Error(`A migração ${name} é diferente da instalação. Ela não será sobrescrita; preserve o banco e peça orientação.`);
    }
    if (name.startsWith('relatos-originais/') && before) {
      // These files may contain the family's own annotations. New originals
      // are copied normally, but a differing existing original stays intact.
      preservedOriginals.push(name);
      warnings.push(`Original preservado: ${name} difere do pacote e não foi substituído. A versão recebida nesta atualização continua disponível na pasta nova extraída.`);
      continue;
    }
    changes.push({ name, before, after });
  }
  const oldLockFile = fileState(target, 'package-lock.json', true);
  const newLockFile = fileState(source, 'package-lock.json', true);
  const marker = fileState(target, LOCK_MARKER);
  let markerUpdated = false;
  let dependencyValidationRequired = false;
  if (oldLockFile.sha256 !== newLockFile.sha256) {
    let matching = false;
    if (ACCEPTED_VERSIONS.includes(installed.version) && incoming.version === RELEASE
      && marker?.bytes.toString('utf8').trim() === oldLockFile.sha256) {
      try { matching = installedDependenciesMatch(target, oldLock); }
      catch { matching = false; }
    }
    if (matching) {
      const bytes = Buffer.from(newLockFile.sha256);
      changes.push({ name: LOCK_MARKER, before: marker,
        after: { bytes, sha256: sha256(bytes), size: bytes.length, mode: marker.mode } });
      markerUpdated = true;
    } else {
      dependencyValidationRequired = true;
      warnings.push('As dependências não foram validadas para atualizar o marcador do iniciador. Use npm run dev para reiniciar sem instalação; INICIAR.bat poderá executar npm ci.');
    }
  }
  return { source, target, fromVersion: installed.version, toVersion: incoming.version,
    changes, markerUpdated, dependencyValidationRequired, preservedOriginals, warnings };
}

function assertUnchanged(root, name, expected) {
  const now = fileState(root, name);
  if ((now?.sha256 ?? null) !== (expected?.sha256 ?? null)) {
    throw new Error(`O arquivo ${name} mudou durante a atualização. Feche o servidor e os editores e tente novamente.`);
  }
}

function ensureParents(root, name) {
  const parts = validRelative(name);
  for (let index = 1; index < parts.length; index += 1) {
    const directory = parts.slice(0, index).join('/');
    const info = inspect(root, directory);
    if (!info) mkdirSync(join(root, directory), { mode: 0o700 });
    else if (!info.isDirectory()) throw new Error(`Pasta inválida: ${directory}`);
  }
}

function atomicWrite(root, name, bytes, mode = 0o600, beforeRename) {
  ensureParents(root, name);
  inspect(root, name);
  const temporary = `${name}.cris-update-${randomUUID()}.tmp`;
  const tempPath = join(root, temporary);
  try {
    writeFileSync(tempPath, bytes, { flag: 'wx', mode });
    if (sha256(readFileSync(tempPath)) !== sha256(bytes)) throw new Error(`A cópia de ${name} não conferiu.`);
    if (beforeRename) beforeRename();
    inspect(root, name);
    renameSync(tempPath, join(root, name));
  } finally {
    if (existsSync(tempPath)) unlinkSync(tempPath);
  }
}

export function applyUpdate(plan, { onProgress = () => {} } = {}) {
  const { changes, source, target } = plan;
  // Validação completa antes de criar o backup ou substituir qualquer arquivo.
  for (const item of changes) {
    assertUnchanged(target, item.name, item.before);
    if (item.name !== LOCK_MARKER) assertUnchanged(source, item.name, item.after);
  }
  if (!changes.length) return { ...plan, backup: null, updated: 0 };
  const parent = inspect(target, BACKUPS);
  if (parent && !parent.isDirectory()) throw new Error('A pasta de backup está ocupada por um arquivo.');
  if (!parent) mkdirSync(join(target, BACKUPS), { mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupName = `${BACKUPS}/${stamp}-${randomUUID().slice(0, 8)}`;
  const backup = join(target, backupName);
  mkdirSync(backup, { mode: 0o700 });
  const manifest = {
    format: 1, project: PROJECT_NAME, fromVersion: plan.fromVersion, toVersion: plan.toVersion,
    createdAt: new Date().toISOString(), status: 'preparing',
    preservedOriginals: plan.preservedOriginals,
    files: changes.map(({ name, before, after }) => ({
      name, existed: Boolean(before), beforeSha256: before?.sha256 ?? null,
      afterSha256: after.sha256, previousMode: before?.mode ?? null,
    })),
  };
  const saveManifest = () => atomicWrite(backup, 'manifest.json', Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`));
  saveManifest();
  // Todas as cópias anteriores ficam prontas e verificadas antes da primeira troca.
  for (const item of changes) {
    if (!item.before) continue;
    assertUnchanged(target, item.name, item.before);
    atomicWrite(backup, `files/${item.name}`, item.before.bytes, item.before.mode);
  }
  manifest.status = 'ready';
  saveManifest();
  const applied = [];
  try {
    for (const item of changes) {
      atomicWrite(target, item.name, item.after.bytes, item.before?.mode ?? item.after.mode,
        () => assertUnchanged(target, item.name, item.before));
      applied.push(item);
      assertUnchanged(target, item.name, item.after);
      onProgress({ name: item.name, completed: applied.length, total: changes.length });
    }
    manifest.status = 'completed';
    manifest.completedAt = new Date().toISOString();
    saveManifest();
    return { ...plan, backup, updated: changes.length };
  } catch (error) {
    const conflicts = [];
    for (const item of applied.reverse()) {
      try {
        assertUnchanged(target, item.name, item.after);
        if (item.before) {
          const saved = fileState(backup, `files/${item.name}`, true);
          if (saved.sha256 !== item.before.sha256) throw new Error('O backup não conferiu.');
          atomicWrite(target, item.name, saved.bytes, item.before.mode,
            () => assertUnchanged(target, item.name, item.after));
        } else {
          // Somente o arquivo novo criado por esta tentativa, com hash conferido.
          unlinkSync(join(target, item.name));
        }
      } catch { conflicts.push(item.name); }
    }
    manifest.status = conflicts.length ? 'rollback-incomplete' : 'rolled-back';
    manifest.conflicts = conflicts;
    try { saveManifest(); } catch { /* O backup anterior continua disponível. */ }
    const explanation = conflicts.length
      ? `Alguns arquivos mudaram ou ficaram bloqueados: ${conflicts.join(', ')}. Consulte o backup antes de reiniciar.`
      : 'As substituições feitas por esta tentativa foram desfeitas.';
    throw new Error(`${error.message}\n${explanation}\nBackup: ${backup}`, { cause: error });
  }
}

function cleanFolderInput(value) {
  const input = value.trim();
  if ((input.startsWith('"') && input.endsWith('"')) || (input.startsWith("'") && input.endsWith("'"))) {
    return input.slice(1, -1);
  }
  return input;
}

async function main() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 13)) throw new Error('Use Node.js 22.13 ou mais recente.');
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('Uso: node scripts/update-project.mjs [--target "pasta instalada"]\nExecute a partir do pacote novo, com o servidor anterior encerrado.');
    return;
  }
  let targetRoot;
  if (args.length) {
    if (args.length !== 2 || args[0] !== '--target') throw new Error('Opção inválida. Use --help.');
    targetRoot = cleanFolderInput(args[1]);
  }
  console.log('\nPARA SEMPRE, CRIS — ATUALIZAÇÃO 2.2\n');
  console.log('Encerre o memorial na janela antiga com Ctrl+C antes de continuar.');
  console.log('O acesso, os relatos, a música salva e a configuração Cloudflare serão preservados.');
  if (!targetRoot) {
    const input = createInterface({ input: process.stdin, output: process.stdout });
    try {
      targetRoot = cleanFolderInput(await input.question('\nCole o caminho completo da pasta JÁ INSTALADA (a que contém INICIAR.bat):\n> '));
    } finally { input.close(); }
  }
  if (!targetRoot || !isAbsolute(targetRoot)) throw new Error('Informe o caminho completo da pasta instalada.');
  const sourceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const plan = planUpdate({ sourceRoot, targetRoot });
  console.log(`\nPasta instalada: ${plan.target}`);
  console.log(`Versão: ${plan.fromVersion} → ${plan.toVersion}`);
  console.log(`Arquivos a atualizar: ${plan.changes.length}`);
  const result = applyUpdate(plan);
  if (!result.updated) {
    console.log('\nEsta instalação já contém os arquivos deste pacote.');
  } else {
    console.log(`\nAtualização concluída: ${result.updated} arquivos.`);
    console.log(`Cópia dos arquivos anteriores: ${result.backup}`);
  }
  for (const warning of result.warnings) console.log(`\nAtenção: ${warning}`);
  if (!result.dependencyValidationRequired) console.log('\nAbra INICIAR.bat na PASTA INSTALADA e depois http://localhost:3000.');
  console.log('A chave de acesso continua a mesma. Não execute a configuração de acesso novamente.');
  console.log('Os três novos relatos serão adicionados ao banco local no próximo início do memorial, preservando seus envios e decisões anteriores.');
  console.log('Se já havia música salva, escolha a playlist TUT na seção de músicas do painel.');
  console.log('Esta atualização é local; o site publicado, se houver, só muda após uma nova implantação.');
  console.log('Se já publicou na Cloudflare, execute npm run db:prod antes de npm run deploy para aplicar a migração 0003.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`\nNão foi possível concluir a atualização.\n${error.message}`);
    process.exitCode = 1;
  });
}
