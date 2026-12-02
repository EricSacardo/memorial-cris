import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import worker, { LOCAL_RUNTIME } from '../src/server/worker.js';
import { createAccessKey, createPasswordHash, verifyPassword } from '../src/server/password.js';
import { openLocalDatabase } from '../src/server/local-database.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const migrations = resolve(root, 'migrations');
const password = createAccessKey();
const hash = await createPasswordHash(password);
const secret = 'test-session-secret-with-more-than-32-characters';
const prodOrigin = 'https://cristiandopi.com.br';
const localOrigin = 'http://localhost:3000';

function fixture(local = true) {
  const database = openLocalDatabase(':memory:', migrations);
  const env = { DB: database.DB, ADMIN_PASSWORD_HASH: hash, SESSION_SECRET: secret, ...(local ? { [LOCAL_RUNTIME]: true } : {}) };
  const origin = local ? localOrigin : prodOrigin;
  async function send(path, { method = 'GET', data, body, cookie, headers = {}, requestOrigin = origin, omitOrigin = false } = {}) {
    const requestHeaders = { ...headers };
    if (!['GET', 'HEAD'].includes(method) && !omitOrigin) requestHeaders.origin = requestOrigin;
    if (cookie) requestHeaders.cookie = cookie;
    if (data !== undefined) { body = JSON.stringify(data); requestHeaders['content-type'] = 'application/json'; }
    return worker.fetch(new Request(origin + path, { method, headers: requestHeaders, body }), env, { waitUntil() {} });
  }
  async function login() {
    const result = await send('/api/auth/login', { method: 'POST', data: { password } });
    assert.equal(result.status, 200, await result.clone().text());
    return result.headers.get('set-cookie').split(';')[0];
  }
  return { ...database, env, origin, send, login };
}
function tribute(overrides = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries({ author: 'Visitante', relationship: 'Amigo', title: 'Uma lembrança', body: 'Lembro com muito carinho das nossas conversas e das boas histórias.', consent: 'yes', ...overrides })) if (value !== undefined) form.set(key, value);
  return form;
}

test('chave tem 256 bits aleatórios e o verificador recusa senha simples', async () => {
  assert.match(hash, /^token-sha256\$[a-f0-9]{64}$/);
  assert.match(password, /^cris_[A-Za-z0-9_-]{43}$/);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword(password + 'x', hash), false);
  assert.notEqual(createAccessKey(), password);
  await assert.rejects(createPasswordHash('senha-humana-de-baixa-entropia'));
});

test('nove relatos originais na ordem pedida, com origem estável e sem contato privado público', async () => {
  const fx = fixture();
  try {
    const result = await fx.send('/api/posts'); assert.equal(result.status, 200);
    const payload = await result.json(); assert.equal(payload.posts.length, 9);
    assert.equal(payload.posts[0].author, 'Cleudes'); assert.equal(payload.posts[1].author, 'Anna');
    assert.equal(payload.posts[2].author, 'Cátia Juliana Piovesan Calegaro');
    assert.equal(payload.posts[3].author, 'Anacarla');
    assert.deepEqual(payload.posts.map((p) => p.source_key), ['cleudes', 'anna', 'catia', 'anacarla', 'izabelly', 'albair', 'alan', 'ana-paula', 'denice']);
    assert.deepEqual(payload.posts.map((p) => p.display_order), [10, 20, 35, 36, 40, 50, 60, 70, 80]);
    assert.equal(payload.posts.some((p) => 'email' in p || 'status' in p || 'is_original' in p), false);
    assert.equal(result.headers.get('cache-control'), 'no-store');
  } finally { fx.close(); }
});

test('configuração padrão funciona sem R2 e não expõe os segredos', async () => {
  const fx = fixture();
  try {
    const response = await fx.send('/api/config'), raw = await response.text(), config = JSON.parse(raw);
    assert.equal(config.mediaEnabled, false); assert.equal(config.submissionsEnabled, true); assert.equal(config.localMode, true);
    assert.equal(raw.includes(secret), false); assert.equal(raw.includes(hash), false);
  } finally { fx.close(); }
});

test('novo envio fica pendente, privado até aprovação e desaparece após retirada', async () => {
  const fx = fixture();
  try {
    const sent = await fx.send('/api/tributes', { method: 'POST', body: tribute({ status: 'approved', display_order: '0', source_key: 'anna', is_original: '1' }) });
    assert.equal(sent.status, 202); const { id } = await sent.json();
    assert.equal((await (await fx.send('/api/posts')).json()).posts.length, 9);
    assert.equal((await fx.send('/api/admin/posts?status=pending')).status, 401);
    const cookie = await fx.login();
    const pending = await (await fx.send('/api/admin/posts?status=pending', { cookie })).json();
    assert.equal(pending.posts.length, 1); assert.equal(pending.posts[0].display_order, 1000);
    assert.equal(pending.posts[0].source_key, null); assert.equal(pending.posts[0].is_original, 0);
    assert.equal((await fx.send(`/api/admin/posts/${id}/approve`, { method: 'POST', data: {}, cookie })).status, 200);
    const approved = (await (await fx.send('/api/posts')).json()).posts;
    assert.equal(approved.length, 10); assert.equal(approved.find((post) => post.id === id).source_key, null);
    assert.equal((await fx.send(`/api/admin/posts/${id}/reject`, { method: 'POST', data: {}, cookie })).status, 200);
    assert.equal((await (await fx.send('/api/posts')).json()).posts.length, 9);
  } finally { fx.close(); }
});

test('publicação própria ocupa terceiro lugar e pode ser editada sem reaprovação', async () => {
  const fx = fixture();
  try {
    const cookie = await fx.login();
    const created = await fx.send('/api/admin/tributes', { method: 'POST', body: tribute({ author: 'Eric', relationship: 'Irmão', pin_as_third: 'yes' }), cookie });
    assert.equal(created.status, 201); const { id } = await created.json();
    let publicPosts = (await (await fx.send('/api/posts')).json()).posts;
    assert.equal(publicPosts[2].author, 'Eric'); assert.equal(publicPosts[2].display_order, 30);
    const changed = await fx.send(`/api/admin/posts/${id}`, { method: 'PATCH', data: { title: 'Título revisado', body: 'Uma lembrança revista por quem escreveu, preservada para sempre.', display_order: 30 }, cookie });
    assert.equal(changed.status, 200);
    publicPosts = (await (await fx.send('/api/posts')).json()).posts; assert.equal(publicPosts[2].title, 'Título revisado');
  } finally { fx.close(); }
});

test('proteção de originais permite retirada e impede exclusão acidental', async () => {
  const fx = fixture();
  try {
    const cookie = await fx.login();
    assert.equal((await fx.send('/api/admin/posts/1/delete', { method: 'POST', data: {}, cookie })).status, 400);
    assert.equal((await fx.send('/api/admin/posts/1/reject', { method: 'POST', data: {}, cookie })).status, 200);
    const posts = (await (await fx.send('/api/posts')).json()).posts;
    assert.equal(posts.some((p) => p.id === 1), false);
  } finally { fx.close(); }
});

test('três novos originais permitem edição e retirada sem perder origem nem proteção', async () => {
  const fx = fixture();
  try {
    const cookie = await fx.login();
    const originals = (await (await fx.send('/api/admin/posts?status=approved', { cookie })).json()).posts;
    for (const sourceKey of ['anacarla', 'catia', 'denice']) {
      const post = originals.find((item) => item.source_key === sourceKey);
      assert.ok(post); assert.equal(post.is_original, 1);
      assert.equal((await fx.send(`/api/admin/posts/${post.id}/delete`, { method: 'POST', data: {}, cookie })).status, 400);
      const body = `Relato de ${post.author} revisado pela família com a lembrança preservada.`;
      assert.equal((await fx.send(`/api/admin/posts/${post.id}`, {
        method: 'PATCH', data: { body, title: 'Título revisado', source_key: 'outra-origem', is_original: 0 }, cookie,
      })).status, 200);
      const edited = (await (await fx.send('/api/posts')).json()).posts.find((item) => item.id === post.id);
      assert.equal(edited.source_key, sourceKey); assert.equal(edited.body, body);
      assert.equal((await fx.send(`/api/admin/posts/${post.id}/reject`, { method: 'POST', data: {}, cookie })).status, 200);
      assert.equal((await (await fx.send('/api/posts')).json()).posts.some((item) => item.source_key === sourceKey), false);
      const rejected = (await (await fx.send('/api/admin/posts?status=rejected', { cookie })).json()).posts.find((item) => item.id === post.id);
      assert.equal(rejected.source_key, sourceKey); assert.equal(rejected.body, body); assert.equal(rejected.is_original, 1);
      assert.equal((await fx.send(`/api/admin/posts/${post.id}/delete`, { method: 'POST', data: {}, cookie })).status, 400);
      assert.equal((await fx.send(`/api/admin/posts/${post.id}/approve`, { method: 'POST', data: {}, cookie })).status, 200);
    }
  } finally { fx.close(); }
});

test('sessão é HttpOnly, Strict e Secure em produção; logout revoga token', async () => {
  const fx = fixture(false);
  try {
    const login = await fx.send('/api/auth/login', { method: 'POST', data: { password } });
    const header = login.headers.get('set-cookie'); assert.match(header, /^__Host-cris_session=/);
    assert.match(header, /HttpOnly/); assert.match(header, /Secure/); assert.match(header, /SameSite=Strict/);
    const cookie = header.split(';')[0];
    assert.equal((await (await fx.send('/api/auth/me', { cookie })).json()).authenticated, true);
    assert.equal((await fx.send('/api/auth/logout', { method: 'POST', data: {}, cookie })).status, 200);
    assert.equal((await (await fx.send('/api/auth/me', { cookie })).json()).authenticated, false);
    assert.equal((await fx.send('/api/admin/export', { cookie })).status, 401);
  } finally { fx.close(); }
});

test('sessões expiradas ou forjadas são rejeitadas', async () => {
  const fx = fixture();
  try {
    const cookie = await fx.login(); fx.sqlite.exec('UPDATE sessions SET expires_at=0');
    assert.equal((await fx.send('/api/admin/export', { cookie })).status, 401);
    assert.equal((await fx.send('/api/admin/export', { cookie: 'cris_local_session=' + 'a'.repeat(43) })).status, 401);
  } finally { fx.close(); }
});

test('CSRF bloqueia origens diferentes e requests sem Origin', async () => {
  const fx = fixture();
  try {
    const cookie = await fx.login();
    assert.equal((await fx.send('/api/admin/posts/1/reject', { method: 'POST', data: {}, cookie, requestOrigin: 'https://malicioso.example' })).status, 403);
    assert.equal((await fx.send('/api/auth/login', { method: 'POST', data: { password }, omitOrigin: true })).status, 403);
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute(), requestOrigin: 'null' })).status, 403);
  } finally { fx.close(); }
});

test('falhas de acesso são limitadas a cinco por quinze minutos', async () => {
  const fx = fixture();
  try {
    for (let i = 0; i < 5; i++) assert.equal((await fx.send('/api/auth/login', { method: 'POST', data: { password: 'errada' } })).status, 401);
    const blocked = await fx.send('/api/auth/login', { method: 'POST', data: { password } });
    assert.equal(blocked.status, 429); assert.ok(Number(blocked.headers.get('retry-after')) > 0);
    for (let i = 0; i < 20; i++) assert.equal((await fx.send('/api/auth/login', { method: 'POST', data: { password: 'errada' } })).status, 429);
    assert.equal(fx.sqlite.prepare('SELECT hits FROM rate_limits').get().hits, 5);
    fx.sqlite.exec('UPDATE rate_limits SET expires_at=0');
    assert.equal((await fx.send('/api/auth/login', { method: 'POST', data: { password } })).status, 200);
  } finally { fx.close(); }
});

test('envio exige consentimento, nome válido e limites reais de corpo', async () => {
  const fx = fixture();
  try {
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute({ consent: undefined }) })).status, 400);
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute({ author: 'x' }) })).status, 400);
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute({ author: 'x'.repeat(121) }) })).status, 400);
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute({ body: 'x'.repeat(10001) }) })).status, 400);
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute({ body: 'x'.repeat(100000) }) })).status, 413);
    assert.equal((await (await fx.send('/api/posts')).json()).posts.length, 9);
  } finally { fx.close(); }
});

test('envios ficam limitados a cinco por hora; honeypot não grava', async () => {
  const fx = fixture();
  try {
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute({ website: 'https://spam.example' }) })).status, 202);
    assert.equal(fx.sqlite.prepare("SELECT COUNT(*) AS n FROM posts WHERE status='pending'").get().n, 0);
    for (let i = 0; i < 5; i++) assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute() })).status, 202);
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute() })).status, 429);
  } finally { fx.close(); }
});

test('produção não aceita bypass de Turnstile e confere hostname/action', async () => {
  const fx = fixture(false), originalFetch = globalThis.fetch;
  try {
    assert.equal((await (await fx.send('/api/config')).json()).submissionsEnabled, false);
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute() })).status, 503);
    fx.env.LOCAL_MODE = 'true';
    assert.equal((await (await fx.send('/api/config')).json()).localMode, false);
    fx.env.TURNSTILE_SITE_KEY = 'valid-site-key'; fx.env.TURNSTILE_SECRET = 'valid-secret';
    let challenge = { success: true, hostname: 'wrong.example', action: 'tribute' };
    globalThis.fetch = async () => Response.json(challenge);
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute({ 'cf-turnstile-response': 'token' }) })).status, 403);
    challenge = { success: true, hostname: 'cristiandopi.com.br', action: 'login' };
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute({ 'cf-turnstile-response': 'token' }) })).status, 403);
    challenge.action = 'tribute';
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: tribute({ 'cf-turnstile-response': 'token' }) })).status, 202);
  } finally { globalThis.fetch = originalFetch; fx.close(); }
});

test('Spotify rejeita redirecionamentos e esquemas perigosos, aceita URL internacional', async () => {
  const fx = fixture();
  try {
    const cookie = await fx.login();
    for (const playlist of ['javascript:alert(1)', 'https://open.spotify.com.evil.example/playlist/6QAsrXPnMSXIbV0yEJHlEX', 'https://evil@open.spotify.com/track/6QAsrXPnMSXIbV0yEJHlEX', 'https://open.spotify.com/redirect?url=https://evil.example']) {
      assert.equal((await fx.send('/api/admin/spotify', { method: 'POST', data: { playlist }, cookie })).status, 400);
    }
    const set = await fx.send('/api/admin/spotify', { method: 'POST', data: { playlist: 'https://open.spotify.com/intl-pt/track/6QAsrXPnMSXIbV0yEJHlEX?si=abc' }, cookie });
    assert.equal(set.status, 200);
    assert.equal((await (await fx.send('/api/config')).json()).playlistUrl, 'https://open.spotify.com/track/6QAsrXPnMSXIbV0yEJHlEX');
    assert.equal((await fx.send('/api/admin/spotify', { method: 'POST', data: { playlist: '' }, cookie })).status, 200);
  } finally { fx.close(); }
});

test('exportação contém dados completos e não inclui senhas/sessões', async () => {
  const fx = fixture();
  try {
    const cookie = await fx.login();
    const response = await fx.send('/api/admin/export', { cookie }); assert.equal(response.status, 200);
    const raw = await response.text(), payload = JSON.parse(raw);
    assert.equal(payload.posts.length, 9); assert.ok(Array.isArray(payload.settings));
    assert.equal(payload.posts.find((post) => post.source_key === 'denice').is_original, 1);
    assert.equal(raw.includes(secret), false); assert.equal(raw.includes(hash), false);
    assert.equal('sessions' in payload, false); assert.match(response.headers.get('content-disposition'), /attachment/);
  } finally { fx.close(); }
});

test('R2 opcional: anexos recusados quando desativado, privados até aprovação', async () => {
  const fx = fixture();
  try {
    const form = tribute();
    form.set('media', new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0])], 'foto.png', { type: 'image/png' }));
    assert.equal((await fx.send('/api/tributes', { method: 'POST', body: form })).status, 400);
    const objects = new Map();
    fx.env.MEDIA = { async put(key, file) { objects.set(key, file); }, async delete(key) { objects.delete(key); }, async get(key) { const file = objects.get(key); return file ? { body: file.stream(), size: file.size, httpEtag: '"test"' } : null; } };
    const submitted = await fx.send('/api/tributes', { method: 'POST', body: form }); assert.equal(submitted.status, 202);
    const { id } = await submitted.json(); const mediaId = fx.sqlite.prepare('SELECT id FROM media WHERE post_id=?').get(id).id;
    assert.equal((await fx.send(`/media/${mediaId}`)).status, 404);
    const cookie = await fx.login(); assert.equal((await fx.send(`/media/${mediaId}`, { cookie })).status, 200);
    await fx.send(`/api/admin/posts/${id}/approve`, { method: 'POST', data: {}, cookie });
    const visible = await fx.send(`/media/${mediaId}`); assert.equal(visible.status, 200); assert.equal(visible.headers.get('cache-control'), 'no-store');
    await fx.send(`/api/admin/posts/${id}/reject`, { method: 'POST', data: {}, cookie }); assert.equal((await fx.send(`/media/${mediaId}`)).status, 404);
    await fx.send(`/api/admin/posts/${id}/delete`, { method: 'POST', data: {}, cookie }); assert.equal(objects.size, 0);
    assert.equal(fx.sqlite.prepare('SELECT COUNT(*) AS n FROM media').get().n, 0);
  } finally { fx.close(); }
});

test('reiniciar o banco persistente não republica relato rejeitado nem duplica seed', async () => {
  const folder = mkdtempSync(resolve(tmpdir(), 'cris-test-')), path = resolve(folder, 'memorial.sqlite');
  let database;
  try {
    database = openLocalDatabase(path, migrations); database.sqlite.exec("UPDATE posts SET status='rejected' WHERE id=1"); database.close();
    database = openLocalDatabase(path, migrations);
    assert.equal(database.sqlite.prepare('SELECT COUNT(*) AS n FROM posts').get().n, 9);
    assert.equal(database.sqlite.prepare('SELECT status FROM posts WHERE id=1').get().status, 'rejected');
    const originals = JSON.parse(readFileSync(resolve(root, 'src/data/initial-stories.json'), 'utf8'));
    const originalRows = Array.isArray(originals) ? originals : originals.posts;
    for (const item of originalRows) assert.equal(database.sqlite.prepare('SELECT body FROM posts WHERE source_key=?').get(item.source_key).body, item.body);
  } finally { database?.close(); rmSync(folder, { recursive: true, force: true }); }
});

test('rotas inválidas e paginação inválida retornam erros e assets independem de DB', async () => {
  const fx = fixture();
  try {
    assert.equal((await fx.send('/api/posts?limit=1000000')).status, 400);
    assert.equal((await fx.send('/api/posts?offset=-1')).status, 400);
    assert.equal((await fx.send('/api/admin/posts/99999/reject', { method: 'POST', data: {}, cookie: await fx.login() })).status, 404);
    const response = await worker.fetch(new Request(prodOrigin + '/'), { ASSETS: { fetch: () => new Response('memorial') } });
    assert.equal(await response.text(), 'memorial');
  } finally { fx.close(); }
});
