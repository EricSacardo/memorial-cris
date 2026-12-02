import { existsSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAccessKey, createPasswordHash } from '../src/server/password.js';

const project = resolve(fileURLToPath(new URL('..', import.meta.url)));
const destination = resolve(project, '.dev.vars');

try {
  const key = createAccessKey();
  const hash = await createPasswordHash(key);
  const sessionSecret = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, '0')).join('');
  const replacing = existsSync(destination);
  const existing = replacing ? readFileSync(destination, 'utf8').split(/\r?\n/).filter((line) => !/^\s*(ADMIN_PASSWORD_HASH|ADMIN_PASSWORD_SHA256|SESSION_SECRET)\s*=/.test(line)) : ['# Segredos locais. Nunca envie este arquivo para repositórios nem para a pasta public.'];
  const content = existing.filter((line, index) => line.trim() || index < existing.length - 1).join('\n') + `\nADMIN_PASSWORD_HASH=${JSON.stringify(hash)}\nSESSION_SECRET=${JSON.stringify(sessionSecret)}\n`;
  writeFileSync(destination, content, { mode: 0o600 });
  if (process.platform !== 'win32') chmodSync(destination, 0o600);
  console.log(replacing ? 'Uma nova chave foi criada. A chave anterior e as sessões antigas deixam de funcionar após reiniciar o servidor.' : 'Seu acesso ao painel está configurado.');
  console.log('Guarde a chave abaixo no seu gerenciador de senhas. Ela é mostrada somente nesta execução; apenas o hash foi salvo.');
  console.log(`\nChave de acesso: ${key}\n`);
  console.log('Abra http://localhost:3000/admin e cole a chave no campo de acesso.');
  console.log('Se perder a chave, execute npm run setup novamente. Reinicie o servidor depois de configurar.');
} catch (error) { console.error(error.message); process.exitCode = 1; }
