import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openLocalDatabase, loadLocalSecrets } from '../src/server/local-database.mjs';
import { createAccessKey, createPasswordHash } from '../src/server/password.js';
import worker, { LOCAL_RUNTIME } from '../src/server/worker.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const migrations = join(root, 'migrations');
const migrationName = '0003_more_family_stories.sql';
const fullMigration = readFileSync(join(migrations, migrationName), 'utf8');
const familyInserts = fullMigration.split('-- BEGIN FAMILY STORY INSERTS')[1];
const originalStories = JSON.parse(readFileSync(join(root, 'src/data/initial-stories.json'), 'utf8'));
const oldKeys = ['cleudes', 'anna', 'izabelly', 'albair', 'alan', 'ana-paula'];
const newKeys = ['anacarla', 'catia', 'denice'];
const accessKey = createAccessKey();
const credentials = {
  ADMIN_PASSWORD_HASH: await createPasswordHash(accessKey),
  SESSION_SECRET: 'migration-test-secret-independent-with-more-than-32-characters',
};
const origin = 'http://localhost:3000';

function oldInstallation(t) {
  const folder = mkdtempSync(join(tmpdir(), 'cris-migration-'));
  const oldMigrations = join(folder, 'migrations-2.1');
  mkdirSync(oldMigrations);
  for (const name of ['0001_init.sql', '0002_seed.sql']) {
    writeFileSync(join(oldMigrations, name), readFileSync(join(migrations, name)));
  }
  const secretsPath = join(folder, '.dev.vars');
  writeFileSync(secretsPath, Object.entries(credentials).map(([key, value]) => `${key}=${JSON.stringify(value)}`).join('\r\n'));
  const databasePath = join(folder, '.local/memorial.sqlite');
  let database = openLocalDatabase(databasePath, oldMigrations);
  t.after(() => { database?.close(); rmSync(folder, { recursive: true, force: true }); });
  return {
    folder, databasePath, secretsPath,
    get database() { return database; },
    upgrade() { database.close(); database = undefined; database = openLocalDatabase(databasePath, migrations); return database; },
    restart() { database.close(); database = undefined; database = openLocalDatabase(databasePath, migrations); return database; },
  };
}

async function send(installation, path, { method = 'GET', data, cookie } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (method !== 'GET') headers.origin = origin;
  if (data) headers['content-type'] = 'application/json';
  const env = { DB: installation.database.DB, ...loadLocalSecrets(installation.secretsPath), [LOCAL_RUNTIME]: true };
  return worker.fetch(new Request(origin + path, { method, headers, body: data ? JSON.stringify(data) : undefined }), env);
}

test('2.1 para 2.2 com IDs 7–10 usados preserva visitantes, edições, retiradas, mídia, configuração e sessão', async (t) => {
  const installation = oldInstallation(t);
  const beforeDb = installation.database.sqlite;
  beforeDb.exec("UPDATE posts SET body='Texto da mãe já revisado pela família.',title='Título alterado',display_order=12,updated_at='2026-12-01T10:00:00Z' WHERE id=1");
  beforeDb.exec("UPDATE posts SET status='rejected',published_at=NULL,updated_at='2026-12-01T10:05:00Z' WHERE id=2");
  const insert = beforeDb.prepare('INSERT INTO posts (author,relationship,title,body,status,display_order) VALUES (?,?,?,?,?,?)');
  const visitorRows = [
    ['Visitante pendente', 'Amigo', 'Lembrança pendente', 'Texto privado de um visitante, aguardando aprovação.', 'pending', 1000],
    ['Visitante aprovado', 'Amigo', 'Lembrança aprovada', 'Texto já aprovado de um visitante que ocupou o ID oito.', 'approved', 1000],
    ['Visitante retirado', 'Amigo', 'Lembrança retirada', 'Texto retirado de um visitante que ocupou o ID nove.', 'rejected', 1000],
    ['Eric', 'Irmão', 'Minha lembrança', 'Relato próprio previamente publicado no terceiro lugar.', 'approved', 30],
  ];
  visitorRows.forEach((row, index) => assert.equal(Number(insert.run(...row).lastInsertRowid), index + 7));
  beforeDb.prepare('INSERT INTO media(post_id,r2_key,mime,filename,size) VALUES(?,?,?,?,?)')
    .run(8, '8/existing-photo', 'image/jpeg', 'foto-do-visitante.jpg', 12345);
  beforeDb.prepare('INSERT INTO settings(key,value) VALUES(?,?)')
    .run('spotify_playlist', 'https://open.spotify.com/playlist/7vcavs6zf0eYz9CjHrnKei');
  const login = await send(installation, '/api/auth/login', { method: 'POST', data: { password: accessKey } });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const oldPosts = beforeDb.prepare('SELECT * FROM posts ORDER BY id').all();
  const snapshots = Object.fromEntries(['media', 'settings', 'sessions', 'rate_limits', '_local_migrations']
    .map((table) => [table, beforeDb.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()]));
  const oldCredentials = readFileSync(installation.secretsPath);

  const upgraded = installation.upgrade().sqlite;
  for (const post of oldPosts) {
    const { source_key: sourceKey, ...after } = upgraded.prepare('SELECT * FROM posts WHERE id=?').get(post.id);
    assert.deepEqual(after, { ...post });
    assert.equal(sourceKey, post.id <= 6 ? oldKeys[post.id - 1] : null);
  }
  for (const table of ['media', 'settings', 'sessions', 'rate_limits']) {
    assert.deepEqual(upgraded.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all(), snapshots[table], table);
  }
  assert.deepEqual(upgraded.prepare('SELECT * FROM _local_migrations WHERE name<>? ORDER BY rowid').all(migrationName), snapshots._local_migrations);
  assert.deepEqual(readFileSync(installation.secretsPath), oldCredentials);
  assert.equal(upgraded.prepare('SELECT count(*) AS count FROM posts').get().count, 13);
  for (const key of newKeys) {
    const row = upgraded.prepare('SELECT * FROM posts WHERE source_key=?').get(key);
    const expected = originalStories.find((story) => story.source_key === key);
    assert.ok(row.id > 10, `${key} recebeu ID livre`);
    for (const field of ['author', 'relationship', 'title', 'body', 'display_order', 'status', 'is_original']) {
      assert.equal(row[field], expected[field], `${key}.${field}`);
    }
  }
  assert.equal((await (await send(installation, '/api/auth/me', { cookie })).json()).authenticated, true);
  const publicPosts = (await (await send(installation, '/api/posts')).json()).posts;
  assert.equal(publicPosts.find((post) => post.id === 8).source_key, null);
  assert.equal(publicPosts.find((post) => post.source_key === 'catia').id > 10, true);
  assert.equal(publicPosts.some((post) => [2, 7, 9].includes(post.id)), false);
  assert.equal(publicPosts.find((post) => post.id === 10).display_order, 30);
  assert.equal((await send(installation, '/api/admin/export', { cookie })).status, 200);
});

test('reinícios e repetição do material não duplicam os novos relatos nem restauram texto ou aprovação', async (t) => {
  const installation = oldInstallation(t);
  const database = installation.upgrade().sqlite;
  database.prepare("UPDATE posts SET body=?,status='rejected',published_at=NULL,display_order=321 WHERE source_key='anacarla'")
    .run('Texto já editado pela família e depois retirado da página pública.');
  database.prepare("UPDATE posts SET title=?,display_order=322 WHERE source_key='catia'")
    .run('Título alterado depois da atualização');
  const before = database.prepare('SELECT * FROM posts ORDER BY id').all();
  // O executor de migrações só aplica ALTER TABLE uma vez. Os INSERTs também
  // resistem à reaplicação do material, mesmo depois da edição/retirada.
  assert.ok(familyInserts?.includes('ON CONFLICT(source_key) DO NOTHING'));
  database.exec(familyInserts);
  database.exec(familyInserts);
  assert.deepEqual(database.prepare('SELECT * FROM posts ORDER BY id').all(), before);
  installation.restart();
  installation.restart();
  const restarted = installation.database.sqlite;
  assert.deepEqual(restarted.prepare('SELECT * FROM posts ORDER BY id').all(), before);
  assert.equal(restarted.prepare('SELECT count(*) AS count FROM _local_migrations WHERE name=?').get(migrationName).count, 1);
  const posts = (await (await send(installation, '/api/posts')).json()).posts;
  assert.equal(posts.some((post) => post.source_key === 'anacarla'), false);
  assert.equal(posts.find((post) => post.source_key === 'catia').title, 'Título alterado depois da atualização');
});

test('IDs históricos só recebem origem quando o registro continua marcado como original', (t) => {
  const installation = oldInstallation(t);
  installation.database.sqlite.exec("UPDATE posts SET is_original=0,author='Outro registro',body='Registro que não é mais o original.' WHERE id=3");
  const before = installation.database.sqlite.prepare('SELECT * FROM posts WHERE id=3').get();
  const database = installation.upgrade().sqlite;
  const { source_key: sourceKey, ...after } = database.prepare('SELECT * FROM posts WHERE id=3').get();
  assert.equal(sourceKey, null);
  assert.deepEqual(after, { ...before });
  assert.equal(database.prepare("SELECT count(*) AS count FROM posts WHERE source_key='izabelly'").get().count, 0);
});

test('origem é única, aceita vários visitantes sem origem e banco novo conserva os nove textos literais', () => {
  const database = openLocalDatabase(':memory:', migrations);
  try {
    for (const story of originalStories) {
      const row = database.sqlite.prepare('SELECT * FROM posts WHERE source_key=?').get(story.source_key);
      assert.equal(row.id, story.id, 'IDs do JSON são apenas referência do banco novo');
      assert.equal(row.body, story.body);
    }
    const visitor = database.sqlite.prepare('INSERT INTO posts(author,body) VALUES(?,?)');
    const first = Number(visitor.run('Primeiro visitante', 'Primeiro texto de visitante sem origem editorial.').lastInsertRowid);
    const second = Number(visitor.run('Segundo visitante', 'Segundo texto de visitante sem origem editorial.').lastInsertRowid);
    assert.equal(database.sqlite.prepare('SELECT source_key FROM posts WHERE id=?').get(first).source_key, null);
    assert.equal(database.sqlite.prepare('SELECT source_key FROM posts WHERE id=?').get(second).source_key, null);
    assert.throws(() => database.sqlite.prepare('UPDATE posts SET source_key=? WHERE id=?').run('catia', first), /UNIQUE constraint failed/);
  } finally { database.close(); }
});
