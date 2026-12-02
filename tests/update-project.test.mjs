import test from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { spawnSync } from 'node:child_process';
import { planUpdate, applyUpdate } from '../scripts/update-project.mjs';
import { openLocalDatabase } from '../src/server/local-database.mjs';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RELEASE = '2.2.0';
const NEW_MIGRATION = 'migrations/0003_more_family_stories.sql';
const NEW_ORIGINALS = [
  'Relato Denice.txt', 'Relato Anacarla.txt',
  'relato catia(irmã mais velha).docx', 'relato catia(irmã mais velha).extraido.txt',
];
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sourceFiles = [
  'package.json', 'package-lock.json', 'next.config.ts', 'tsconfig.json',
  'next-env.d.ts', 'README.md', 'INICIAR.bat', 'ATUALIZAR.bat',
  'src/server/worker.js', 'src/app/page.tsx', 'scripts/update-project.mjs',
  'scripts/dev.mjs', 'scripts/local-server.mjs',
  'migrations/0001_init.sql', 'migrations/0002_seed.sql',
];

function put(root, name, bytes) {
  mkdirSync(dirname(join(root, name)), { recursive: true });
  writeFileSync(join(root, name), bytes);
}

function setRelease(root, release) {
  const manifest = JSON.parse(readFileSync(join(root, 'package.json')));
  manifest.version = release;
  put(root, 'package.json', JSON.stringify(manifest, null, 2));
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json')));
  lock.version = release;
  lock.packages[''].version = release;
  put(root, 'package-lock.json', JSON.stringify(lock, null, 2));
  return lock;
}

function fixture(t, fromVersion = '2.0.0') {
  const root = mkdtempSync(join(tmpdir(), 'cris-update-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const source = join(root, 'pacote novo');
  const target = join(root, 'instalação antiga & Cris');
  mkdirSync(source);
  mkdirSync(target);
  for (const name of sourceFiles) {
    const bytes = readFileSync(join(project, name));
    put(source, name, bytes);
    put(target, name, bytes);
  }
  put(source, NEW_MIGRATION, readFileSync(join(project, NEW_MIGRATION)));
  if (fromVersion === RELEASE) put(target, NEW_MIGRATION, readFileSync(join(project, NEW_MIGRATION)));
  for (const item of readdirSync(join(project, 'relatos-originais'), { withFileTypes: true })) {
    if (!item.isFile()) continue;
    const bytes = readFileSync(join(project, 'relatos-originais', item.name));
    put(source, `relatos-originais/${item.name}`, bytes);
    if (fromVersion === RELEASE || !NEW_ORIGINALS.includes(item.name)) put(target, `relatos-originais/${item.name}`, bytes);
  }
  const lock = setRelease(target, fromVersion);
  setRelease(source, RELEASE);
  for (const [name, item] of Object.entries(lock.packages)) {
    if (!name || item.optional) continue;
    put(target, `${name}/package.json`, JSON.stringify({ name: name.split('node_modules/').at(-1), version: item.version }));
  }
  const marker = hash(readFileSync(join(target, 'package-lock.json')));
  put(target, 'node_modules/.cris-lock.sha256', marker);
  put(target, 'node_modules/sentinel.bin', Buffer.from([0, 17, 255, 0, 18]));
  put(source, 'node_modules/sentinel.bin', 'não copiar');
  put(target, '.dev.vars', 'ADMIN_PASSWORD_HASH="token-sha256$private-test-hash"\r\nSESSION_SECRET="keep-private"\r\n');
  put(source, '.dev.vars', 'não copiar credenciais do pacote');
  put(target, 'wrangler.jsonc', '{ "d1_databases": [{"database_id": "real-personal-id"}], "vars": {"TURNSTILE_SITE_KEY":"real-site-key"}, "routes": [{"pattern":"cristiandopi.com.br","custom_domain":true}]}');
  put(source, 'wrangler.jsonc', 'configuração vazia do pacote');
  put(target, '.local/extra.bin', Buffer.from([253, 254, 255]));
  put(source, '.local/memorial.sqlite', 'não copiar banco do pacote');
  put(target, '.env.local', 'PRESERVE_ME=yes');
  put(target, 'public/minha-foto-extra.jpg', 'foto pessoal extra');
  put(target, 'out/index.html', '<html>visual anterior</html>');
  put(source, 'out/index.html', '<html>visual atualizado</html>');
  put(source, 'out/admin/index.html', '<html>admin atualizado</html>');
  put(source, 'public/stars/sky-birth.svg', '<svg>mapa 11h</svg>');
  put(source, 'scripts/stars/__pycache__/discard.pyc', 'não copiar cache');
  put(source, 'relatos-originais/.rascunho-privado.txt', 'não copiar rascunho oculto');
  put(source, 'relatos-originais/.cris-update-backups/antigo.txt', 'não copiar backup oculto');
  const { sqlite, close } = openLocalDatabase(join(target, '.local/memorial.sqlite'), join(target, 'migrations'));
  sqlite.prepare('UPDATE posts SET status=? WHERE id=1').run('rejected');
  sqlite.prepare('INSERT INTO posts (author,body,status) VALUES(?,?,?)').run('Visitante de teste', 'Relato local já aprovado', 'approved');
  sqlite.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('spotify_playlist', 'https://open.spotify.com/playlist/playlistAnterior');
  close();
  return { root, source, target, marker };
}

test('atualiza arquivos reais, guarda backup e preserva banco, moderação, credenciais e domínio', (t) => {
  const { source, target, marker } = fixture(t);
  const preservedNames = [
    '.local/memorial.sqlite', '.local/extra.bin', '.dev.vars', '.env.local', 'wrangler.jsonc',
    'node_modules/sentinel.bin', 'node_modules/next/package.json', 'public/minha-foto-extra.jpg',
    'migrations/0001_init.sql', 'migrations/0002_seed.sql',
  ];
  const before = new Map(preservedNames.map((name) => [name, readFileSync(join(target, name))]));
  const oldPackage = readFileSync(join(target, 'package.json'));
  const result = applyUpdate(planUpdate({ sourceRoot: source, targetRoot: target }));
  assert.ok(result.updated > 0);
  assert.equal(result.markerUpdated, true);
  assert.deepEqual(result.warnings, []);
  for (const [name, bytes] of before) assert.deepEqual(readFileSync(join(target, name)), bytes, name);
  assert.equal(readFileSync(join(target, 'out/index.html'), 'utf8'), '<html>visual atualizado</html>');
  assert.equal(JSON.parse(readFileSync(join(target, 'package.json'))).version, RELEASE);
  assert.deepEqual(readFileSync(join(result.backup, 'files/package.json')), oldPackage);
  assert.equal(readFileSync(join(result.backup, 'files/out/index.html'), 'utf8'), '<html>visual anterior</html>');
  assert.equal(readFileSync(join(result.backup, 'files/node_modules/.cris-lock.sha256'), 'utf8'), marker);
  assert.equal(readFileSync(join(target, 'node_modules/.cris-lock.sha256'), 'utf8'), hash(readFileSync(join(target, 'package-lock.json'))));
  assert.equal(existsSync(join(target, 'scripts/stars/__pycache__')), false);
  assert.equal(existsSync(join(target, 'relatos-originais/.rascunho-privado.txt')), false);
  assert.equal(existsSync(join(target, 'relatos-originais/.cris-update-backups')), false);
  for (const name of NEW_ORIGINALS) {
    assert.deepEqual(readFileSync(join(target, 'relatos-originais', name)), readFileSync(join(source, 'relatos-originais', name)));
  }
  const manifest = JSON.parse(readFileSync(join(result.backup, 'manifest.json')));
  assert.equal(manifest.status, 'completed');
  assert.deepEqual(manifest.preservedOriginals, []);
  assert.equal(manifest.files.some((file) => file.name === '.dev.vars' || file.name.startsWith('.local/') || file.name === 'wrangler.jsonc'), false);
  const db = new DatabaseSync(join(target, '.local/memorial.sqlite'), { readOnly: true });
  try {
    assert.equal(db.prepare('SELECT count(*) AS count FROM posts').get().count, 7);
    assert.equal(db.prepare('PRAGMA table_info(posts)').all().some((column) => column.name === 'source_key'), false, 'O atualizador não executa a migração 0003.');
    assert.equal(db.prepare('SELECT status FROM posts WHERE id=1').get().status, 'rejected');
    assert.equal(db.prepare('SELECT value FROM settings WHERE key=?').get('spotify_playlist').value, 'https://open.spotify.com/playlist/playlistAnterior');
  } finally { db.close(); }
  // Rodar novamente não cria novo backup nem ressuscita relatos rejeitados.
  const again = applyUpdate(planUpdate({ sourceRoot: source, targetRoot: target }));
  assert.equal(again.updated, 0);
  assert.equal(again.backup, null);
});

test('terminal recebe caminho com aspas, espaços, acentos e & sem interpretar comandos', (t) => {
  const { source, target } = fixture(t);
  const result = spawnSync(process.execPath, [join(source, 'scripts/update-project.mjs')], {
    input: `"${target}"\n`, encoding: 'utf8', timeout: 10_000, cwd: source,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Atualização concluída/);
  assert.match(result.stdout, /A chave de acesso continua a mesma/);
  assert.doesNotMatch(result.stdout, /keep-private|private-test-hash/);
  assert.equal(JSON.parse(readFileSync(join(target, 'package.json'))).version, RELEASE);
});

for (const fromVersion of ['2.0.0', '2.1.0', '2.2.0']) {
  test(`aceita ${fromVersion} → 2.2.0 sem instalar nem migrar o banco existente`, (t) => {
    const { source, target, marker } = fixture(t, fromVersion);
    const database = readFileSync(join(target, '.local/memorial.sqlite'));
    const secret = readFileSync(join(target, '.dev.vars'));
    const nodeSentinel = readFileSync(join(target, 'node_modules/sentinel.bin'));
    const result = applyUpdate(planUpdate({ sourceRoot: source, targetRoot: target }));
    assert.equal(result.fromVersion, fromVersion);
    assert.equal(result.toVersion, RELEASE);
    assert.equal(JSON.parse(readFileSync(join(target, 'package.json'))).version, RELEASE);
    assert.equal(result.markerUpdated, fromVersion !== RELEASE);
    assert.equal(result.dependencyValidationRequired, false);
    assert.deepEqual(result.warnings, []);
    assert.deepEqual(readFileSync(join(target, '.local/memorial.sqlite')), database);
    assert.deepEqual(readFileSync(join(target, '.dev.vars')), secret);
    assert.deepEqual(readFileSync(join(target, 'node_modules/sentinel.bin')), nodeSentinel);
    assert.deepEqual(readFileSync(join(target, NEW_MIGRATION)), readFileSync(join(source, NEW_MIGRATION)));
    assert.equal(readFileSync(join(target, 'node_modules/.cris-lock.sha256'), 'utf8'), hash(readFileSync(join(target, 'package-lock.json'))));
    if (fromVersion !== RELEASE) assert.equal(readFileSync(join(result.backup, 'files/node_modules/.cris-lock.sha256'), 'utf8'), marker);
    const again = applyUpdate(planUpdate({ sourceRoot: source, targetRoot: target }));
    assert.equal(again.updated, 0);
    assert.equal(again.backup, null);
  });
}

test('originais com anotações locais são preservados; novos TXT e DOCX são copiados', (t) => {
  const { source, target } = fixture(t, '2.1.0');
  const modifiedName = 'relatos-originais/Relato Anna (esposa).txt';
  const conflictingDocx = 'relatos-originais/relato catia(irmã mais velha).docx';
  const annotation = Buffer.from('Anotação local da família que não pode desaparecer.\r\n');
  const docxAnnotation = Buffer.from([80, 75, 3, 4, 0, 2, 255, 3, 12]);
  put(target, modifiedName, annotation);
  put(target, conflictingDocx, docxAnnotation);
  const incomingDocx = readFileSync(join(source, conflictingDocx));
  const result = applyUpdate(planUpdate({ sourceRoot: source, targetRoot: target }));
  assert.deepEqual(readFileSync(join(target, modifiedName)), annotation);
  assert.deepEqual(readFileSync(join(target, conflictingDocx)), docxAnnotation);
  assert.deepEqual(readFileSync(join(source, conflictingDocx)), incomingDocx);
  assert.deepEqual(new Set(result.preservedOriginals), new Set([modifiedName, conflictingDocx]));
  assert.equal(result.warnings.length, 2);
  assert.ok(result.warnings.every((message) => message.includes('Original preservado:') && message.includes('não foi substituído')));
  assert.equal(result.dependencyValidationRequired, false);
  for (const name of NEW_ORIGINALS.filter((name) => !name.endsWith('.docx'))) {
    assert.deepEqual(readFileSync(join(target, 'relatos-originais', name)), readFileSync(join(source, 'relatos-originais', name)));
  }
  const manifest = JSON.parse(readFileSync(join(result.backup, 'manifest.json')));
  assert.deepEqual(new Set(manifest.preservedOriginals), new Set([modifiedName, conflictingDocx]));
  assert.equal(manifest.files.some((file) => file.name === modifiedName || file.name === conflictingDocx), false);
  const again = applyUpdate(planUpdate({ sourceRoot: source, targetRoot: target }));
  assert.equal(again.updated, 0);
  assert.equal(again.backup, null);
  assert.equal(again.preservedOriginals.length, 2);
});

test('recusa pacote 2.2 sem migração 0003 ou um dos novos originais antes de qualquer escrita', (t) => {
  for (const name of [NEW_MIGRATION, ...NEW_ORIGINALS.map((name) => `relatos-originais/${name}`)]) {
    const { source, target } = fixture(t, '2.1.0');
    const previous = readFileSync(join(target, 'package.json'));
    const database = readFileSync(join(target, '.local/memorial.sqlite'));
    rmSync(join(source, name));
    assert.throws(() => planUpdate({ sourceRoot: source, targetRoot: target }), /Arquivo necessário não encontrado/);
    assert.deepEqual(readFileSync(join(target, 'package.json')), previous);
    assert.deepEqual(readFileSync(join(target, '.local/memorial.sqlite')), database);
    assert.equal(existsSync(join(target, '.cris-update-backups')), false);
  }
});

test('recusa outro projeto e downgrade antes de escrever', (t) => {
  const { source, target } = fixture(t);
  const original = readFileSync(join(target, 'package.json'));
  const manifest = JSON.parse(original);
  manifest.name = 'outro-projeto';
  put(target, 'package.json', JSON.stringify(manifest));
  assert.throws(() => planUpdate({ sourceRoot: source, targetRoot: target }), /não é uma instalação/);
  manifest.name = 'para-sempre-cris';
  manifest.version = '3.0.0';
  put(target, 'package.json', JSON.stringify(manifest));
  assert.throws(() => planUpdate({ sourceRoot: source, targetRoot: target }), /aceita as versões/);
  assert.equal(existsSync(join(target, '.cris-update-backups')), false);
});

test('recusa origem igual ou aninhada com a instalação', (t) => {
  const { source, target } = fixture(t);
  assert.throws(() => planUpdate({ sourceRoot: source, targetRoot: source }), /pastas nova e instalada/);
  const nested = join(target, 'pacote extraído dentro da instalação');
  mkdirSync(nested);
  assert.throws(() => planUpdate({ sourceRoot: nested, targetRoot: target }), /pastas nova e instalada/);
  assert.throws(() => planUpdate({ sourceRoot: target, targetRoot: nested }), /pastas nova e instalada/);
});

test('recusa migração alterada sem tocar no banco ou fazer substituições', (t) => {
  const { source, target } = fixture(t);
  const database = readFileSync(join(target, '.local/memorial.sqlite'));
  const pkg = readFileSync(join(target, 'package.json'));
  put(source, 'migrations/0002_seed.sql', `${readFileSync(join(source, 'migrations/0002_seed.sql'), 'utf8')}\n-- alterado`);
  assert.throws(() => planUpdate({ sourceRoot: source, targetRoot: target }), /migração .* diferente/);
  assert.deepEqual(readFileSync(join(target, '.local/memorial.sqlite')), database);
  assert.deepEqual(readFileSync(join(target, 'package.json')), pkg);
  assert.equal(existsSync(join(target, '.cris-update-backups')), false);
});

test('diferença nas dependências interrompe atualização; não mascara instalação diferente', (t) => {
  const { source, target, marker } = fixture(t);
  const lock = JSON.parse(readFileSync(join(source, 'package-lock.json')));
  lock.packages['node_modules/next'].version = '99.0.0';
  put(source, 'package-lock.json', JSON.stringify(lock));
  assert.throws(() => planUpdate({ sourceRoot: source, targetRoot: target }), /dependências .* diferem/);
  assert.equal(readFileSync(join(target, 'node_modules/.cris-lock.sha256'), 'utf8'), marker);
  assert.equal(existsSync(join(target, '.cris-update-backups')), false);
});

test('não atualiza marcador se uma dependência instalada divergir', (t) => {
  const { source, target, marker } = fixture(t);
  put(target, 'node_modules/next/package.json', JSON.stringify({ name: 'next', version: '0.0.0' }));
  const result = applyUpdate(planUpdate({ sourceRoot: source, targetRoot: target }));
  assert.equal(result.markerUpdated, false);
  assert.match(result.warnings.join('\n'), /npm run dev/);
  assert.equal(readFileSync(join(target, 'node_modules/.cris-lock.sha256'), 'utf8'), marker);
  assert.equal(JSON.parse(readFileSync(join(target, 'node_modules/next/package.json'))).version, '0.0.0');
});

test('não atualiza marcador se faltar dependência obrigatória ou comprovante da instalação', (t) => {
  const { source, target } = fixture(t);
  rmSync(join(target, 'node_modules/react/package.json'));
  const missing = planUpdate({ sourceRoot: source, targetRoot: target });
  assert.equal(missing.markerUpdated, false);
  assert.equal(missing.warnings.length, 1);
  put(target, 'node_modules/.cris-lock.sha256', 'um hash que não corresponde');
  assert.equal(planUpdate({ sourceRoot: source, targetRoot: target }).markerUpdated, false);
});

test('detecta arquivo editado após o planejamento antes de qualquer substituição', (t) => {
  const { source, target } = fixture(t);
  const plan = planUpdate({ sourceRoot: source, targetRoot: target });
  put(target, 'out/index.html', 'edição simultânea');
  assert.throws(() => applyUpdate(plan), /mudou durante a atualização/);
  assert.equal(readFileSync(join(target, 'out/index.html'), 'utf8'), 'edição simultânea');
  assert.equal(JSON.parse(readFileSync(join(target, 'package.json'))).version, '2.0.0');
  assert.equal(existsSync(join(target, '.cris-update-backups')), false);
});

test('restaura substituições e remove só arquivos novos da tentativa quando a cópia falha', (t) => {
  const { source, target, marker } = fixture(t);
  const beforePackage = readFileSync(join(target, 'package.json'));
  const database = readFileSync(join(target, '.local/memorial.sqlite'));
  const plan = planUpdate({ sourceRoot: source, targetRoot: target });
  assert.throws(() => applyUpdate(plan, {
    onProgress({ completed, total }) {
      if (completed === total) throw new Error('Falha simulada de gravação depois da última troca');
    },
  }), /substituições .* desfeitas/);
  assert.deepEqual(readFileSync(join(target, 'package.json')), beforePackage);
  assert.equal(readFileSync(join(target, 'out/index.html'), 'utf8'), '<html>visual anterior</html>');
  assert.equal(existsSync(join(target, 'out/admin/index.html')), false);
  assert.equal(existsSync(join(target, NEW_MIGRATION)), false);
  for (const name of NEW_ORIGINALS) assert.equal(existsSync(join(target, 'relatos-originais', name)), false);
  assert.equal(readFileSync(join(target, 'node_modules/.cris-lock.sha256'), 'utf8'), marker);
  assert.deepEqual(readFileSync(join(target, '.local/memorial.sqlite')), database);
  assert.equal(readFileSync(join(target, 'public/minha-foto-extra.jpg'), 'utf8'), 'foto pessoal extra');
  const backup = join(target, '.cris-update-backups', readdirSync(join(target, '.cris-update-backups'))[0]);
  assert.equal(JSON.parse(readFileSync(join(backup, 'manifest.json'))).status, 'rolled-back');
});

test('rollback não sobrescreve uma edição concorrente e identifica o arquivo para recuperação', (t) => {
  const { source, target } = fixture(t);
  const plan = planUpdate({ sourceRoot: source, targetRoot: target });
  const first = plan.changes[0].name;
  assert.throws(() => applyUpdate(plan, {
    onProgress({ completed }) {
      if (completed !== 1) return;
      put(target, first, 'alteração externa depois da troca');
      throw new Error('interrupção simulada');
    },
  }), /Alguns arquivos mudaram ou ficaram bloqueados/);
  assert.equal(readFileSync(join(target, first), 'utf8'), 'alteração externa depois da troca');
  const backup = join(target, '.cris-update-backups', readdirSync(join(target, '.cris-update-backups'))[0]);
  const manifest = JSON.parse(readFileSync(join(backup, 'manifest.json')));
  assert.equal(manifest.status, 'rollback-incomplete');
  assert.deepEqual(manifest.conflicts, [first]);
});

test('recusa junção ou link que redirecione uma pasta a substituir', (t) => {
  const { source, target, root } = fixture(t);
  const outside = join(root, 'dados fora do projeto');
  mkdirSync(outside);
  put(outside, 'sky-birth.svg', 'arquivo externo intocado');
  try { symlinkSync(outside, join(target, 'public/stars'), process.platform === 'win32' ? 'junction' : 'dir'); }
  catch (error) {
    if (error.code === 'EPERM' || error.code === 'EACCES') { t.skip('Sem permissão para criar link nesta plataforma.'); return; }
    throw error;
  }
  assert.throws(() => planUpdate({ sourceRoot: source, targetRoot: target }), /Link ou junção/);
  assert.equal(readFileSync(join(outside, 'sky-birth.svg'), 'utf8'), 'arquivo externo intocado');
  assert.equal(existsSync(join(target, '.cris-update-backups')), false);
});

test('recusa pacote incompleto e link introduzido na origem', (t) => {
  const { source, target, root } = fixture(t);
  const page = readFileSync(join(source, 'out/index.html'));
  rmSync(join(source, 'out/index.html'));
  assert.throws(() => planUpdate({ sourceRoot: source, targetRoot: target }), /Arquivo necessário não encontrado/);
  put(source, 'out/index.html', page);
  const outside = join(root, 'pasta externa');
  mkdirSync(outside);
  try { symlinkSync(outside, join(source, 'public/external'), process.platform === 'win32' ? 'junction' : 'dir'); }
  catch (error) {
    if (error.code === 'EPERM' || error.code === 'EACCES') { t.skip('Sem permissão para criar link nesta plataforma.'); return; }
    throw error;
  }
  assert.throws(() => planUpdate({ sourceRoot: source, targetRoot: target }), /Link ou junção/);
});
