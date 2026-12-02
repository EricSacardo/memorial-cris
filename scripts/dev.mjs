import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startLocalServer } from './local-server.mjs';

const project = resolve(fileURLToPath(new URL('..', import.meta.url)));
// Preview runners may append Vite-style flags to npm run dev. Honor the
// requested public port instead of silently continuing on localhost:3000.
const args = process.argv.slice(2);
let selectedPort = process.env.PORT || '3000', selectedHost = '127.0.0.1';
for (let index = 0; index < args.length; index++) {
  const argument = args[index];
  if (argument === '--port') selectedPort = args[++index];
  else if (argument.startsWith('--port=')) selectedPort = argument.slice(7);
  else if (argument === '--host' || argument === '--hostname') selectedHost = args[++index];
  else if (argument.startsWith('--host=')) selectedHost = argument.slice(7);
  else if (argument === '--strictPort') { /* Ports never fall back silently. */ }
  else throw new Error(`Opção desconhecida: ${argument}`);
}
if (!['localhost', '127.0.0.1'].includes(selectedHost)) throw new Error('O servidor local aceita apenas localhost ou 127.0.0.1.');
const publicPort = Number(selectedPort), nextPort = publicPort + 1;
if (!Number.isInteger(publicPort) || publicPort < 1 || publicPort > 65534) throw new Error('Use uma porta entre 1 e 65534.');
const next = spawn(process.execPath, [resolve(project, 'node_modules/next/dist/bin/next'), 'dev', '--hostname', '127.0.0.1', '--port', String(nextPort)], {
  cwd: project, stdio: 'inherit', env: { ...process.env, PORT: String(nextPort) },
});
let active;
let closing = false;
async function shutdown(code = 0) {
  if (closing) return; closing = true;
  next.kill();
  if (active) await active.close();
  process.exit(code);
}
next.on('error', (error) => { console.error('Não foi possível iniciar o Next.js:', error.message); shutdown(1); });
next.on('exit', (code) => { if (!closing) shutdown(code || 0); });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => shutdown());
try { active = await startLocalServer({ port: publicPort, upstream: `http://127.0.0.1:${nextPort}` }); }
catch (error) { console.error(error.message); await shutdown(1); }
