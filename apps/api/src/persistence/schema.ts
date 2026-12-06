/**
 * Schema definition, applied idempotently at startup.
 *
 * Deliberately hand-written SQL rather than a migration framework: there is
 * one deployment, one user, and one database file. `schema_migrations` records
 * what has been applied so a later increment can move to numbered migrations
 * without ambiguity (ADR-0004, ADR-0021).
 */
export interface Migration {
  readonly id: number
  readonly name: string
  readonly sql: string
}

export const MIGRATIONS: readonly Migration[] = [
  {
    id: 1,
    name: 'projects',
    sql: `
      CREATE TABLE IF NOT EXISTS projects (
        id                TEXT PRIMARY KEY,
        name              TEXT NOT NULL,
        seed_idea         TEXT NOT NULL,
        experience_level  TEXT CHECK (experience_level IN ('beginner','intermediate','experienced') OR experience_level IS NULL),
        current_stage     TEXT NOT NULL DEFAULT 'idea'
                          CHECK (current_stage IN ('idea','discovery','requirements','architecture','roadmap','build','review')),
        created_at        TEXT NOT NULL,
        updated_at        TEXT NOT NULL,
        deleted_at        TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_projects_deleted_at ON projects (deleted_at);
      CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON projects (updated_at DESC);
    `,
  },
]
