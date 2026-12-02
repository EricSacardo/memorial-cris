import { passwordConfigured, verifyPassword } from './password.js';

// The local Node server alone sets this symbol. It cannot be enabled by a
// request, a JSON environment variable, or a mistakenly deployed string flag.
export const LOCAL_RUNTIME = Symbol('cris-local-runtime');
const encoder = new TextEncoder();
const SESSION_SECONDS = 12 * 60 * 60;
const MAX_TEXT_BYTES = 96 * 1024;
const MAX_UPLOAD_BYTES = 21 * 1024 * 1024;
const MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']);
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: {
    'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
    'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'", ...extra,
  } });
}
const fail = (message, status = 400, extra = {}) => json({ error: message }, status, extra);
const now = () => Math.floor(Date.now() / 1000);
const localMode = (req, env) => env[LOCAL_RUNTIME] === true && LOOPBACK_HOSTS.has(new URL(req.url).hostname);
const configured = (env) => passwordConfigured(env.ADMIN_PASSWORD_HASH) && typeof env.SESSION_SECRET === 'string' && env.SESSION_SECRET.length >= 32;
const cookieName = (req, env) => localMode(req, env) ? 'cris_local_session' : '__Host-cris_session';
const readCookie = (req, name) => req.headers.get('cookie')?.split(';').map((s) => s.trim()).find((s) => s.startsWith(name + '='))?.slice(name.length + 1) || '';
const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function digest(value) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))), (n) => n.toString(16).padStart(2, '0')).join('');
}
function sessionCookie(req, env, value, age = SESSION_SECONDS) {
  return `${cookieName(req, env)}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Strict${localMode(req, env) ? '' : '; Secure'}`;
}
async function sessionHash(req, env) {
  const token = readCookie(req, cookieName(req, env));
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? digest(`${env.SESSION_SECRET}|session|${token}`) : null;
}
async function signedIn(req, env) {
  if (!configured(env) || !env.DB) return false;
  const hash = await sessionHash(req, env);
  if (!hash) return false;
  return !!(await env.DB.prepare('SELECT token_hash FROM sessions WHERE token_hash=? AND expires_at>?').bind(hash, now()).first());
}

class InputError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
async function boundedBody(req, maximum) {
  if (Number(req.headers.get('content-length') || 0) > maximum) throw new InputError('O envio ultrapassa o tamanho permitido.', 413);
  const reader = req.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maximum) { await reader.cancel(); throw new InputError('O envio ultrapassa o tamanho permitido.', 413); }
    chunks.push(value);
  }
  const buffer = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.byteLength; }
  return buffer;
}
async function readJson(req, maximum = MAX_TEXT_BYTES) {
  if (!(req.headers.get('content-type') || '').toLowerCase().includes('application/json')) throw new InputError('Formato de envio inválido.', 415);
  try {
    const value = JSON.parse(new TextDecoder().decode(await boundedBody(req, maximum)));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new InputError('Informe um objeto de dados válido.');
    return value;
  }
  catch (error) { if (error instanceof InputError) throw error; throw new InputError('Não foi possível ler os dados enviados.'); }
}
function text(value, maximum, label, minimum = 0) {
  if (typeof value !== 'string') throw new InputError(`Informe ${label}.`);
  const clean = value.trim();
  if (clean.length < minimum || clean.length > maximum) throw new InputError(`${label} deve ter entre ${minimum} e ${maximum} caracteres.`);
  return clean;
}
function fields(source) {
  const read = (key) => source instanceof FormData ? source.get(key) : source?.[key];
  return {
    author: text(read('author'), 120, 'o nome', 2),
    relationship: text(read('relationship') ?? '', 100, 'a relação com o Cris'),
    title: text(read('title') ?? '', 140, 'o título'),
    body: text(read('body'), 10000, 'a lembrança', 15),
  };
}
function orderValue(value) {
  if (value === undefined || value === null || value === '') return 1000;
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d+$/.test(String(value))) throw new InputError('A ordem deve ser um número inteiro de 0 a 100000.');
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100000) throw new InputError('A ordem deve ser um número inteiro de 0 a 100000.');
  return n;
}
function spotifyUrl(input) {
  const value = text(input, 400, 'o link do Spotify');
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== 'open.spotify.com' || url.username || url.password || url.port) throw new Error();
    const path = url.pathname.replace(/^\/intl-[a-z]{2}(?=\/)/, '');
    if (!/^\/(playlist|album|artist|track)\/[A-Za-z0-9]{22}\/?$/.test(path)) throw new Error();
    return `https://open.spotify.com${path.replace(/\/$/, '')}`;
  } catch { throw new InputError('Cole um link HTTPS de música, playlist, álbum ou artista do Spotify.'); }
}

async function limited(req, env, scope, maximum, seconds) {
  const ip = localMode(req, env) ? 'local' : (req.headers.get('cf-connecting-ip') || 'unknown');
  const fingerprint = await digest(`${env.SESSION_SECRET}|${scope}|${ip}`);
  const timestamp = now();
  const row = await env.DB.prepare(`INSERT INTO rate_limits (fingerprint,hits,expires_at) VALUES (?,1,?)
    ON CONFLICT(fingerprint) DO UPDATE SET
      hits=CASE WHEN expires_at<=? THEN 1 ELSE hits+1 END,
      expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END
    WHERE expires_at<=? OR hits<?
    RETURNING hits,expires_at`).bind(fingerprint, timestamp + seconds, timestamp, timestamp, timestamp, maximum).first();
  // Once blocked, do not keep spending the account's D1 write allowance.
  if (!row) {
    const blocked = await env.DB.prepare('SELECT expires_at FROM rate_limits WHERE fingerprint=?').bind(fingerprint).first();
    return { blocked: true, retry: Math.max(1, (blocked?.expires_at ?? timestamp + seconds) - timestamp), fingerprint };
  }
  return { blocked: false, retry: Math.max(1, row.expires_at - timestamp), fingerprint };
}
async function verifyChallenge(req, env, token) {
  if (localMode(req, env)) return true;
  if (!env.TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET) throw new InputError('O envio de lembranças ainda está sendo preparado.', 503);
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) return false;
  const input = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
  const ip = req.headers.get('cf-connecting-ip'); if (ip) input.set('remoteip', ip);
  let result;
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body: input, signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error();
    result = await response.json();
  } catch { throw new InputError('A verificação de segurança está indisponível. Tente novamente em instantes.', 503); }
  return result.success === true && result.hostname === new URL(req.url).hostname && result.action === 'tribute';
}

async function withMedia(env, posts, admin = false) {
  if (!posts.length) return [];
  const ids = posts.map((p) => p.id), allMedia = [];
  // D1 limits the number of bound parameters; read at most 80 IDs per batch.
  for (let i = 0; i < ids.length; i += 80) {
    const batch = ids.slice(i, i + 80);
    const { results } = await env.DB.prepare(`SELECT id,post_id,mime,filename,size FROM media WHERE post_id IN (${batch.map(() => '?').join(',')}) ORDER BY id`).bind(...batch).all();
    allMedia.push(...results);
  }
  return posts.map((p) => {
    const result = { ...p, media: allMedia.filter((m) => m.post_id === p.id).map((m) => ({ id: m.id, url: `/media/${m.id}`, type: m.mime.startsWith('video/') ? 'video' : 'image', filename: m.filename, size: m.size })) };
    if (!admin) { delete result.email; delete result.status; delete result.is_original; }
    return result;
  });
}
function pageParams(url) {
  const offset = Number(url.searchParams.get('offset') || 0), limit = Number(url.searchParams.get('limit') || 100);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000 || !Number.isInteger(limit) || limit < 1 || limit > 250) throw new InputError('Página inválida.');
  return { offset, limit };
}
async function listPosts(env, url, admin) {
  const { offset, limit } = pageParams(url);
  let status = 'approved';
  if (admin) { status = url.searchParams.get('status') || 'pending'; if (!['pending', 'approved', 'rejected'].includes(status)) throw new InputError('Situação inválida.'); }
  const columns = admin ? '*' : 'id,source_key,author,relationship,title,body,video_url,display_order,created_at,published_at';
  const order = admin ? 'id DESC' : 'display_order ASC, CASE WHEN display_order>=1000 THEN id END DESC, id ASC';
  const rows = (await env.DB.prepare(`SELECT ${columns} FROM posts WHERE status=? ORDER BY ${order} LIMIT ? OFFSET ?`).bind(status, limit + 1, offset).all()).results;
  const hasMore = rows.length > limit;
  return json({ posts: await withMedia(env, rows.slice(0, limit), admin), hasMore, nextOffset: hasMore ? offset + limit : null });
}
function validMagic(bytes, mime) {
  const starts = (...values) => values.every((value, index) => bytes[index] === value);
  if (mime === 'image/jpeg') return starts(0xff, 0xd8, 0xff);
  if (mime === 'image/png') return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  if (mime === 'image/webp') return new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP';
  if (mime === 'video/mp4') return new TextDecoder().decode(bytes.slice(4, 8)) === 'ftyp';
  if (mime === 'video/webm') return starts(0x1a, 0x45, 0xdf, 0xa3);
  return false;
}
async function createTribute(req, env, admin) {
  if (!admin && !configured(env)) return fail('O envio de lembranças ainda está sendo preparado.', 503);
  const bytes = await boundedBody(req, env.MEDIA ? MAX_UPLOAD_BYTES : MAX_TEXT_BYTES);
  let form;
  try { form = await new Response(bytes, { headers: { 'content-type': req.headers.get('content-type') || '' } }).formData(); }
  catch { throw new InputError('Não foi possível ler o formulário.'); }
  if (form.get('website')) return json({ message: 'Sua lembrança foi recebida para análise.' }, 202);
  const data = fields(form);
  if (!admin && form.get('consent') !== 'yes') throw new InputError('Confirme a autorização para publicar esta lembrança.');
  const files = form.getAll('media').filter((value) => value instanceof File && value.size > 0);
  if (files.length && !env.MEDIA) throw new InputError('Este memorial recebe lembranças em texto. Os anexos ainda não estão habilitados.');
  if (files.length > 4) throw new InputError('Envie no máximo quatro arquivos.');
  let total = 0;
  for (const file of files) {
    total += file.size;
    if (file.size > 10 * 1024 * 1024 || !MIME_TYPES.has(file.type) || !validMagic(new Uint8Array(await file.slice(0, 16).arrayBuffer()), file.type)) throw new InputError('Use JPG, PNG, WebP, MP4 ou WebM de até 10 MB por arquivo.');
  }
  if (total > 20 * 1024 * 1024) throw new InputError('O total de anexos deve ter até 20 MB.');
  if (!admin) {
    const rate = await limited(req, env, 'tribute', 5, 3600);
    if (rate.blocked) return fail('Você já enviou várias lembranças. Tente novamente mais tarde.', 429, { 'retry-after': String(rate.retry) });
    if (!await verifyChallenge(req, env, form.get('cf-turnstile-response'))) return fail('Refaça a verificação de segurança e envie novamente.', 403);
  }
  const displayOrder = admin ? (form.get('pin_as_third') === 'yes' ? 30 : orderValue(form.get('display_order'))) : 1000;
  // Keep media-associated posts pending until all bytes have been stored.
  const inserted = await env.DB.prepare('INSERT INTO posts (author,relationship,title,body,status,display_order) VALUES (?,?,?,?,?,?)')
    .bind(data.author, data.relationship, data.title, data.body, 'pending', displayOrder).run();
  const id = Number(inserted.meta.last_row_id), saved = [];
  try {
    for (const file of files) {
      const key = `${id}/${crypto.randomUUID()}`;
      await env.MEDIA.put(key, file, { httpMetadata: { contentType: file.type } }); saved.push(key);
      await env.DB.prepare('INSERT INTO media (post_id,r2_key,mime,filename,size) VALUES (?,?,?,?,?)')
        .bind(id, key, file.type, file.name.slice(0, 150), file.size).run();
    }
    if (admin) await env.DB.prepare("UPDATE posts SET status='approved',published_at=? WHERE id=?").bind(new Date().toISOString(), id).run();
  } catch {
    for (const key of saved) { try { await env.MEDIA.delete(key); } catch { /* A failed delete is retried by owner storage cleanup. */ } }
    await env.DB.prepare('DELETE FROM posts WHERE id=?').bind(id).run();
    return fail('Não foi possível guardar os anexos. Tente novamente.', 503);
  }
  return json({ id, message: admin ? 'Sua lembrança foi publicada.' : 'Sua lembrança foi recebida. Ela aparecerá no memorial após a aprovação da família.' }, admin ? 201 : 202);
}
async function serveMedia(req, env, id) {
  if (!env.MEDIA || !Number.isSafeInteger(id) || id < 1) return fail('Arquivo não encontrado.', 404);
  const media = await env.DB.prepare('SELECT media.r2_key,media.mime,posts.status FROM media JOIN posts ON media.post_id=posts.id WHERE media.id=?').bind(id).first();
  if (!media || (media.status !== 'approved' && !await signedIn(req, env))) return fail('Arquivo não encontrado.', 404);
  const object = await env.MEDIA.get(media.r2_key, { range: req.headers });
  if (!object?.body) return fail('Arquivo não encontrado.', 404);
  const headers = new Headers({ 'content-type': media.mime, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'content-disposition': 'inline', 'accept-ranges': 'bytes', etag: object.httpEtag });
  let status = 200;
  if (req.headers.get('range') && object.range) {
    const start = object.range.offset ?? Math.max(0, object.size - object.range.suffix), length = object.range.length ?? object.size - start;
    headers.set('content-range', `bytes ${start}-${start + length - 1}/${object.size}`); headers.set('content-length', String(length)); status = 206;
  } else headers.set('content-length', String(object.size));
  return new Response(req.method === 'HEAD' ? null : object.body, { status, headers });
}

async function handle(req, env) {
  const url = new URL(req.url), path = url.pathname.replace(/\/$/, '') || '/';
  if (!path.startsWith('/api/') && !path.startsWith('/media/')) return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Não encontrado', { status: 404 });
  if (!['GET', 'HEAD', 'POST', 'PATCH'].includes(req.method)) return fail('Método não permitido.', 405);
  if (!['GET', 'HEAD'].includes(req.method) && req.headers.get('origin') !== url.origin) return fail('Origem de envio não permitida.', 403);
  if (path === '/api/config' && req.method === 'GET') {
    const playlist = env.DB ? await env.DB.prepare("SELECT value FROM settings WHERE key='spotify_playlist'").first() : null;
    return json({ playlistUrl: playlist?.value || '', turnstileSiteKey: localMode(req, env) ? '' : (env.TURNSTILE_SITE_KEY || ''),
      submissionsEnabled: !!env.DB && configured(env) && (localMode(req, env) || !!(env.TURNSTILE_SECRET && env.TURNSTILE_SITE_KEY)),
      mediaEnabled: !!env.MEDIA, localMode: localMode(req, env), adminConfigured: configured(env) });
  }
  if (!env.DB) return fail('O memorial está disponível, mas as lembranças estão temporariamente indisponíveis.', 503);
  if (path.startsWith('/media/') && ['GET', 'HEAD'].includes(req.method)) return serveMedia(req, env, Number(path.slice('/media/'.length)));
  if (path === '/api/posts' && req.method === 'GET') return listPosts(env, url, false);
  if (path === '/api/tributes' && req.method === 'POST') return createTribute(req, env, false);
  if (path === '/api/auth/me' && req.method === 'GET') return json({ authenticated: await signedIn(req, env), configured: configured(env) });
  if (path === '/api/auth/login' && req.method === 'POST') {
    if (!configured(env)) return fail('O acesso administrativo ainda não foi configurado.', 503);
    const payload = await readJson(req, 4096);
    const password = payload?.password;
    if (typeof password !== 'string' || password.length > 256 || password.length < 1) return fail('Chave de acesso incorreta.', 401);
    const rate = await limited(req, env, 'login', 5, 900);
    if (rate.blocked) return fail('Muitas tentativas. Aguarde 15 minutos.', 429, { 'retry-after': String(rate.retry) });
    if (!await verifyPassword(password, env.ADMIN_PASSWORD_HASH)) return fail('Chave de acesso incorreta.', 401);
    const token = base64url(crypto.getRandomValues(new Uint8Array(32))), timestamp = now();
    await env.DB.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(timestamp).run();
    await env.DB.prepare('DELETE FROM rate_limits WHERE expires_at<=? OR fingerprint=?').bind(timestamp, rate.fingerprint).run();
    await env.DB.prepare('INSERT INTO sessions (token_hash,expires_at,created_at) VALUES (?,?,?)')
      .bind(await digest(`${env.SESSION_SECRET}|session|${token}`), timestamp + SESSION_SECONDS, timestamp).run();
    return json({ authenticated: true }, 200, { 'set-cookie': sessionCookie(req, env, token) });
  }
  if (path === '/api/auth/logout' && req.method === 'POST') {
    const hash = await sessionHash(req, env);
    if (hash) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(hash).run();
    return json({ authenticated: false }, 200, { 'set-cookie': sessionCookie(req, env, '', 0) });
  }
  if (!path.startsWith('/api/admin/')) return fail('Página não encontrada.', 404);
  if (!await signedIn(req, env)) return fail('Sua sessão terminou. Entre novamente.', 401);
  if (path === '/api/admin/posts' && req.method === 'GET') return listPosts(env, url, true);
  if (path === '/api/admin/tributes' && req.method === 'POST') return createTribute(req, env, true);
  if (path === '/api/admin/spotify' && req.method === 'POST') {
    const input = await readJson(req, 4096), playlist = spotifyUrl(input?.playlist);
    await env.DB.prepare("INSERT INTO settings (key,value) VALUES ('spotify_playlist',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(playlist).run();
    return json({ ok: true, playlistUrl: playlist });
  }
  if (path === '/api/admin/export' && req.method === 'GET') {
    const posts = (await env.DB.prepare('SELECT * FROM posts ORDER BY id').all()).results;
    const media = (await env.DB.prepare('SELECT * FROM media ORDER BY post_id,id').all()).results;
    const settings = (await env.DB.prepare('SELECT * FROM settings ORDER BY key').all()).results;
    return json({ schema_version: 1, exported_at: new Date().toISOString(), notice: 'Backup dos relatos e configurações. Não contém senhas nem sessões. Anexos R2, se habilitados, precisam de cópia separada.', posts, media, settings }, 200,
      { 'content-disposition': `attachment; filename="memorial-cris-${new Date().toISOString().slice(0, 10)}.json"` });
  }
  const route = path.match(/^\/api\/admin\/posts\/(\d+)(?:\/(approve|reject|delete))?$/);
  if (route) {
    const id = Number(route[1]), action = route[2];
    if (!Number.isSafeInteger(id) || id < 1) return fail('Lembrança não encontrada.', 404);
    const post = await env.DB.prepare('SELECT * FROM posts WHERE id=?').bind(id).first();
    if (!post) return fail('Lembrança não encontrada.', 404);
    if (req.method === 'PATCH' && !action) {
      const input = await readJson(req), values = fields({ ...post, ...input });
      const order = orderValue(input.display_order ?? post.display_order);
      await env.DB.prepare('UPDATE posts SET author=?,relationship=?,title=?,body=?,display_order=?,updated_at=? WHERE id=?')
        .bind(values.author, values.relationship, values.title, values.body, order, new Date().toISOString(), id).run();
      return json({ ok: true });
    }
    if (req.method === 'POST' && action) {
      if (action === 'delete') {
        if (post.is_original) return fail('Os relatos originais estão protegidos contra exclusão. Use “Retirar do memorial”.');
        const media = (await env.DB.prepare('SELECT r2_key FROM media WHERE post_id=?').bind(id).all()).results;
        if (media.length && !env.MEDIA) return fail('Ative o armazenamento para excluir os anexos desta lembrança.', 503);
        // Withdraw first, so files cannot stay public during a partial deletion.
        await env.DB.prepare("UPDATE posts SET status='rejected',published_at=NULL WHERE id=?").bind(id).run();
        for (const item of media) await env.MEDIA.delete(item.r2_key);
        await env.DB.prepare('DELETE FROM posts WHERE id=?').bind(id).run();
      } else {
        const approved = action === 'approve';
        await env.DB.prepare('UPDATE posts SET status=?,published_at=?,updated_at=? WHERE id=?')
          .bind(approved ? 'approved' : 'rejected', approved ? new Date().toISOString() : null, new Date().toISOString(), id).run();
      }
      return json({ ok: true });
    }
  }
  return fail('Página não encontrada.', 404);
}

export default {
  async fetch(req, env) {
    try { return await handle(req, env); }
    catch (error) {
      if (error instanceof InputError) return fail(error.message, error.status);
      // Do not log request bodies, cookies, passwords, or the supplied secret values.
      console.error('Memorial API: operação indisponível.', error instanceof Error ? error.name : 'UnknownError');
      return fail('Não foi possível concluir agora. Seu texto não foi apagado; tente novamente.', 503);
    }
  },
};
