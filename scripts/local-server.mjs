import http from 'node:http';
import net from 'node:net';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, join, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker, { LOCAL_RUNTIME } from '../src/server/worker.js';
import { openLocalDatabase, loadLocalSecrets } from '../src/server/local-database.mjs';

const project = resolve(fileURLToPath(new URL('..', import.meta.url)));
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8' };

async function assets(req) {
  if (!['GET', 'HEAD'].includes(req.method)) return new Response('Método não permitido', { status: 405 });
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url).pathname); } catch { return new Response('Endereço inválido', { status: 400 }); }
  if (pathname.includes('\0') || pathname.includes('\\') || pathname.split('/').some((segment) => segment.startsWith('.'))) return new Response('Não encontrado', { status: 404 });
  const roots = [join(project, 'out'), join(project, 'public')];
  for (const root of roots) {
    const target = resolve(root, '.' + pathname);
    if (target !== root && !target.startsWith(root + sep)) continue;
    const paths = pathname.endsWith('/') ? [join(target, 'index.html')] : [target, target + '.html', join(target, 'index.html')];
    for (const path of paths) {
      try {
        const metadata = await stat(path); if (!metadata.isFile()) continue;
        const data = await readFile(path);
        return new Response(req.method === 'HEAD' ? null : data, { headers: { 'content-type': mime[extname(path)] || 'application/octet-stream', 'content-length': String(data.byteLength), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' } });
      } catch { /* Try the next static route. */ }
    }
  }
  let data = 'Página não encontrada.';
  try { data = await readFile(join(project, 'out', '404.html')); } catch { /* The frontend may not have been built. */ }
  return new Response(req.method === 'HEAD' ? null : data, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

export async function startLocalServer(options = {}) {
  const port = Number(options.port ?? process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT inválida.');
  const upstream = options.upstream ?? process.env.NEXT_LOCAL_UPSTREAM;
  const database = openLocalDatabase(options.databasePath ?? process.env.CRIS_DATABASE_PATH ?? join(project, '.local', 'memorial.sqlite'), join(project, 'migrations'));
  const secrets = { ...loadLocalSecrets(join(project, '.dev.vars')), ...options.secrets };
  const env = { ...secrets, DB: database.DB, ASSETS: { fetch: assets }, [LOCAL_RUNTIME]: true };
  const hostnames = new Set(['localhost', '127.0.0.1', '[::1]']);

  const server = http.createServer(async (incoming, outgoing) => {
    let url;
    try {
      url = new URL(incoming.url || '/', `http://${incoming.headers.host || `127.0.0.1:${port}`}`);
      // Binding is loopback-only, and the Host check blocks DNS rebinding.
      if (!hostnames.has(url.hostname) || Number(url.port || 80) !== port) { outgoing.writeHead(403); outgoing.end('Host não permitido.'); return; }
      const isApi = url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/');
      if (upstream && !isApi) {
        const destination = new URL(url.pathname + url.search, upstream);
        const proxy = http.request(destination, { method: incoming.method, headers: { ...incoming.headers, host: destination.host } }, (response) => {
          outgoing.writeHead(response.statusCode || 502, response.headers); response.pipe(outgoing);
        });
        proxy.on('error', () => { if (!outgoing.headersSent) outgoing.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' }); outgoing.end('O memorial está iniciando. Atualize a página em alguns segundos.'); });
        incoming.pipe(proxy); return;
      }
      const headers = new Headers();
      for (const [key, value] of Object.entries(incoming.headers)) if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
      headers.delete('cf-connecting-ip'); // Never trust a locally supplied Cloudflare header.
      const method = incoming.method || 'GET';
      const request = new Request(url, { method, headers, ...(!['GET', 'HEAD'].includes(method) ? { body: Readable.toWeb(incoming), duplex: 'half' } : {}) });
      const response = await worker.fetch(request, env, { waitUntil: (promise) => promise.catch(() => {}) });
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      if (response.body && method !== 'HEAD') await pipeline(Readable.fromWeb(response.body), outgoing);
      else outgoing.end();
    } catch (error) {
      if (!outgoing.headersSent) outgoing.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' });
      outgoing.end('Não foi possível atender agora.');
      console.error('Servidor local:', error instanceof Error ? error.name : 'UnknownError');
    }
  });
  if (upstream) {
    server.on('upgrade', (request, socket, head) => {
      const requestUrl = new URL(request.url || '/', `http://${request.headers.host}`);
      if (!hostnames.has(requestUrl.hostname) || Number(requestUrl.port || 80) !== port || !requestUrl.pathname.startsWith('/_next/')) { socket.destroy(); return; }
      const target = new URL(upstream), remote = net.connect(Number(target.port), target.hostname);
      remote.on('connect', () => {
        const headers = { ...request.headers, host: target.host };
        remote.write(`${request.method} ${request.url} HTTP/1.1\r\n${Object.entries(headers).map(([key, value]) => `${key}: ${value}`).join('\r\n')}\r\n\r\n`);
        if (head.length) remote.write(head);
        remote.pipe(socket); socket.pipe(remote);
      });
      remote.on('error', () => socket.destroy()); socket.on('error', () => remote.destroy());
    });
  }
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  console.log(`Memorial do Cris: http://localhost:${port}`);
  console.log(secrets.ADMIN_PASSWORD_HASH ? 'Painel: /admin — use sua chave de acesso.' : 'Para ativar o painel e os envios, execute: npm run setup');
  if (!upstream && !existsSync(join(project, 'out', 'index.html'))) console.log('O site precisa ser compilado: npm run build');
  const close = () => new Promise((resolve) => server.close(() => { database.close(); resolve(); }));
  return { server, close };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const active = await startLocalServer();
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => active.close().then(() => process.exit(0)));
}
