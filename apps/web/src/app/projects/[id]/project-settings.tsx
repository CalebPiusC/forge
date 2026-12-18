'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import type { Project } from '@forge/types'
import { EXPERIENCE_LABEL } from '@/lib/stages'

type ExperienceLevel = NonNullable<Project['experienceLevel']>

type SettingsProps = {
  project: Pick<Project, 'id' | 'name' | 'experienceLevel'>
}

/**
 * The write operations the API already supports for a project: rename, set the
 * experience level, and delete.
 *
 * Deleting is a soft delete: the record stays in the database and there is no
 * recovery screen yet, so the confirmation says exactly that rather than
 * promising permanence or undo.
 */
export function ProjectSettings({ project }: SettingsProps) {
  const router = useRouter()

  const [name, setName] = useState(project.name)
  const [experienceLevel, setExperienceLevel] = useState<'' | ExperienceLevel>(
    project.experienceLevel ?? '',
  )
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
  }, [confirming])

  const dirty =
    name.trim() !== project.name || (experienceLevel || null) !== project.experienceLevel

  async function onSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setSaveError(null)
    setSaved(false)

    try {
      const response = await fetch(`/api/projects/${project.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name,
          experienceLevel: experienceLevel === '' ? null : experienceLevel,
        }),
      })

      if (!response.ok) {
        const body = await response.json().catch(() => null)
        setSaveError(body?.error?.message ?? 'Could not save the project details.')
        return
      }

      setSaved(true)
      router.refresh()
    } catch {
      setSaveError('Could not reach the FORGE API. Is it running?')
    } finally {
      setSaving(false)
    }
  }

  async function onDelete() {
    setDeleting(true)
    setDeleteError(null)

    try {
      const response = await fetch(`/api/projects/${project.id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const body = await response.json().catch(() => null)
        setDeleteError(body?.error?.message ?? 'Could not delete the project.')
        return
      }

      router.push('/projects')
      router.refresh()
    } catch {
      setDeleteError('Could not reach the FORGE API. Is it running?')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="app-section settings" aria-labelledby="settings">
      <div className="section-head">
        <h2 id="settings" className="section-head__title">
          Project settings
        </h2>
        <p className="section-head__meta">Local record</p>
      </div>

      <div className="settings__grid">
        <div className="settings__block">
          <h3 className="settings__label">Details</h3>
          <p className="settings__body">
            The name is how the project appears in the workspace. The seed idea is never
            edited.
          </p>

          <form className="form" onSubmit={onSave}>
            <div className="field">
              <label htmlFor="rename-project">Project name</label>
              <input
                id="rename-project"
                className="input"
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  setSaved(false)
                }}
                required
                maxLength={120}
                autoComplete="off"
              />
            </div>

            <div className="field">
              <label htmlFor="experience-level-setting">Experience level</label>
              <select
                id="experience-level-setting"
                className="input"
                value={experienceLevel}
                onChange={(event) => {
                  setExperienceLevel(event.target.value as '' | ExperienceLevel)
                  setSaved(false)
                }}
                aria-describedby="experience-level-setting-hint"
              >
                <option value="">Not set</option>
                <option value="beginner">{EXPERIENCE_LABEL.beginner}</option>
                <option value="intermediate">{EXPERIENCE_LABEL.intermediate}</option>
                <option value="experienced">{EXPERIENCE_LABEL.experienced}</option>
              </select>
              <p id="experience-level-setting-hint" className="field__hint">
                Asked rather than inferred. It will shape how the mentor explains things;
                the mentor is not connected yet.
              </p>
            </div>

            {saveError ? (
              <p className="alert" role="alert">
                {saveError}
              </p>
            ) : null}

            <div className="form__actions">
              <button
                type="submit"
                className="button button--secondary"
                disabled={saving || !dirty}
              >
                {saving ? 'Saving…' : 'Save details'}
              </button>
              <p className="form__status" role="status">
                {saved ? 'Changes saved.' : ''}
              </p>
            </div>
          </form>
        </div>

        <div className="settings__block">
          <h3 className="settings__label">Delete</h3>
          <p className="settings__body">
            Removes the project from the workspace. The record is soft-deleted in the
            local database; there is no recovery screen yet.
          </p>

          {!confirming ? (
            <div className="form__actions">
              <button
                type="button"
                className="button button--danger"
                onClick={() => setConfirming(true)}
              >
                Delete project
              </button>
            </div>
          ) : (
            <div className="confirm" role="group" aria-labelledby="delete-confirm">
              <p id="delete-confirm" className="confirm__title">
                Delete “{project.name}”?
              </p>
              <p className="confirm__body">
                It disappears from the workspace. The database keeps a soft-deleted
                record.
              </p>
              <div className="form__actions">
                <button
                  ref={confirmRef}
                  type="button"
                  className="button button--danger"
                  onClick={onDelete}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting…' : 'Yes, delete it'}
                </button>
                <button
                  type="button"
                  className="button button--quiet"
                  onClick={() => setConfirming(false)}
                  disabled={deleting}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {deleteError ? (
            <p className="alert" role="alert">
              {deleteError}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
