import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { MIGRATIONS } from './schema.js'

export interface OpenDatabaseOptions {
  /** Directory for the SQLite file, or ':memory:' for an ephemeral database. */
  dataDir: string
}

export interface OpenedDatabase {
  readonly db: DatabaseSync
  readonly close: () => void
}

/**
 * Open the local database and bring the schema up to date.
 *
 * Uses Node's built-in `node:sqlite` rather than a native addon. The approved
 * decision is "SQLite in WAL mode" (ADR-0004); this is only which driver
 * reaches it. The built-in driver means `pnpm install` needs no C++ toolchain,
 * no prebuilt binary download, and no build-script approval — which matters
 * most for the first person setting FORGE up on their own machine.
 *
 * PRAGMAs are chosen for a single-user local application:
 * - WAL: concurrent readers never block the single writer.
 * - foreign_keys: relationships are enforced by the database, not convention.
 * - busy_timeout: a brief wait instead of an immediate SQLITE_BUSY error.
 *
 * There is no tenant column. Multi-tenancy is out of scope (ADR-0021), so the
 * column ADR-0009 introduced for a future migration is not carried forward.
 */
export function openDatabase(options: OpenDatabaseOptions): OpenedDatabase {
  const inMemory = options.dataDir === ':memory:'
  const file = inMemory ? ':memory:' : resolve(options.dataDir, 'forge.db')

  if (!inMemory) {
    mkdirSync(dirname(file), { recursive: true })
  }

  const db = new DatabaseSync(file)

  if (!inMemory) {
    db.exec('PRAGMA journal_mode = WAL')
  }
  db.exec('PRAGMA foreign_keys = ON')
  db.exec('PRAGMA busy_timeout = 5000')

  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id          INTEGER PRIMARY KEY,
      name        TEXT NOT NULL,
      applied_at  TEXT NOT NULL
    );
  `)

  const applied = new Set(
    db
      .prepare('SELECT id FROM schema_migrations')
      .all()
      .map((row) => (row as { id: number }).id),
  )

  const record = db.prepare(
    'INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)',
  )

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) continue

    db.exec('BEGIN')
    try {
      db.exec(migration.sql)
      record.run(migration.id, migration.name, new Date().toISOString())
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  return { db, close: () => db.close() }
}
