import type { CreateProjectInput, Project, UpdateProjectInput } from '@forge/types'
import { openDatabase, type OpenedDatabase } from './database.js'

/**
 * The project repository interface.
 *
 * The domain depends on this, never on SQL. That keeps business logic testable
 * without a database and confines every SQL statement to one file — the reason
 * ADR-0004 kept repositories even after the second dialect was dropped
 * (ADR-0021).
 */
export interface ProjectRepository {
  create(input: CreateProjectInput, now?: Date): Project
  findById(id: string): Project | null
  list(): Project[]
  update(id: string, input: UpdateProjectInput, now?: Date): Project | null
  softDelete(id: string, now?: Date): boolean
  close(): void
}

interface ProjectRow {
  id: string
  name: string
  seed_idea: string
  experience_level: Project['experienceLevel']
  current_stage: Project['currentStage']
  created_at: string
  updated_at: string
  deleted_at: string | null
}

function toProject(row: ProjectRow): Project {
  return {
    id: row.id,
    name: row.name,
    seedIdea: row.seed_idea,
    experienceLevel: row.experience_level,
    currentStage: row.current_stage,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  }
}

export function createProjectRepository(options: {
  dataDir: string
  /** Injectable for tests; omitted in production. */
  database?: OpenedDatabase
}): ProjectRepository {
  const opened = options.database ?? openDatabase({ dataDir: options.dataDir })
  const { db } = opened

  const insert = db.prepare(`
    INSERT INTO projects (id, name, seed_idea, experience_level, current_stage, created_at, updated_at, deleted_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, NULL)
  `)

  const selectById = db.prepare(
    'SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL',
  )

  const selectAll = db.prepare(
    'SELECT * FROM projects WHERE deleted_at IS NULL ORDER BY updated_at DESC, rowid DESC',
  )

  const softDeleteStmt = db.prepare(
    'UPDATE projects SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
  )

  const touch = db.prepare(
    'UPDATE projects SET name = ?, experience_level = ?, updated_at = ? WHERE id = ?',
  )

  return {
    create(input, now = new Date()) {
      const timestamp = now.toISOString()
      const project: Project = {
        id: crypto.randomUUID(),
        name: input.name,
        seedIdea: input.seedIdea,
        experienceLevel: input.experienceLevel ?? null,
        // Every project begins at the beginning (FR-001).
        currentStage: 'idea',
        createdAt: timestamp,
        updatedAt: timestamp,
        deletedAt: null,
      }

      insert.run(
        project.id,
        project.name,
        project.seedIdea,
        project.experienceLevel,
        project.currentStage,
        project.createdAt,
        project.updatedAt,
      )

      return project
    },

    findById(id) {
      const row = selectById.get(id) as ProjectRow | undefined
      return row ? toProject(row) : null
    },

    list() {
      return (selectAll.all() as unknown as ProjectRow[]).map(toProject)
    },

    update(id, input, now = new Date()) {
      const existing = selectById.get(id) as ProjectRow | undefined
      if (!existing) return null

      // The seed idea is immutable (FR-002): it is not part of any update.
      const nextName = input.name ?? existing.name
      const nextLevel =
        input.experienceLevel === undefined
          ? existing.experience_level
          : input.experienceLevel

      touch.run(nextName, nextLevel, now.toISOString(), id)

      const row = selectById.get(id) as ProjectRow | undefined
      return row ? toProject(row) : null
    },

    softDelete(id, now = new Date()) {
      // The recovery period is open as D8a (ADR-0019): deletion marks the row
      // and the purge policy is applied elsewhere, never hardcoded here.
      const timestamp = now.toISOString()
      return softDeleteStmt.run(timestamp, timestamp, id).changes > 0
    },

    close() {
      opened.close()
    },
  }
}
