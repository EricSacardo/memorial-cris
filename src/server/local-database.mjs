import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';

export function openLocalDatabase(filename, migrationDirectory) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
  const sqlite = new DatabaseSync(filename);
  sqlite.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  sqlite.exec('CREATE TABLE IF NOT EXISTS _local_migrations (name TEXT PRIMARY KEY, sha256 TEXT NOT NULL, applied_at TEXT NOT NULL);');
  if (existsSync(migrationDirectory)) {
    for (const name of readdirSync(migrationDirectory).filter((n) => /^\d+.*\.sql$/.test(n)).sort()) {
      const sql = readFileSync(join(migrationDirectory, name), 'utf8');
      const digest = createHash('sha256').update(sql).digest('hex');
      const previous = sqlite.prepare('SELECT sha256 FROM _local_migrations WHERE name=?').get(name);
      if (previous) {
        if (previous.sha256 !== digest) throw new Error(`A migração ${name} foi alterada depois de aplicada. Preserve o banco e crie uma nova migração.`);
        continue;
      }
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        sqlite.exec(sql);
        sqlite.prepare('INSERT INTO _local_migrations (name,sha256,applied_at) VALUES (?,?,?)').run(name, digest, new Date().toISOString());
        sqlite.exec('COMMIT');
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    }
  }
  const prepare = (sql, values = []) => ({
    bind(...args) { return prepare(sql, args); },
    async all() { return { success: true, results: sqlite.prepare(sql).all(...values) }; },
    async first(column) { const row = sqlite.prepare(sql).get(...values); return column ? row?.[column] ?? null : row ?? null; },
    async run() {
      const result = sqlite.prepare(sql).run(...values);
      return { success: true, meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid) } };
    },
  });
  return { DB: { prepare }, sqlite, close: () => sqlite.close() };
}

export function loadLocalSecrets(path) {
  const values = {};
  if (!existsSync(path)) return values;
  const allowed = new Set(['ADMIN_PASSWORD_HASH', 'SESSION_SECRET', 'TURNSTILE_SITE_KEY', 'TURNSTILE_SECRET']);
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (!match || !allowed.has(match[1])) continue;
    const raw = match[2];
    if (raw.startsWith('"')) { try { values[match[1]] = JSON.parse(raw); } catch { throw new Error(`Valor inválido em ${match[1]} de .dev.vars.`); } }
    else values[match[1]] = raw.replace(/^'(.*)'$/, '$1');
  }
  return values;
}
