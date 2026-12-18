'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import type { Project } from '@forge/types'
import {
  describedBy,
  firstInvalidField,
  parseFormFailure,
  type FieldErrors,
} from '@/lib/form-errors'
import { EXPERIENCE_LABEL, EXPERIENCE_UNSET_LABEL } from '@/lib/stages'

type ExperienceLevel = NonNullable<Project['experienceLevel']>

/** The API's field names, in the order the form presents them. */
const FIELDS = ['name', 'experienceLevel'] as const
type Field = (typeof FIELDS)[number]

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
 *
 * The confirmation opens with focus on Cancel, not on the destructive button:
 * a second press of Enter must never be what deletes a project. Escape and
 * Cancel both close it and return focus to the button that opened it.
 */
export function ProjectSettings({ project }: SettingsProps) {
  const router = useRouter()

  const [name, setName] = useState(project.name)
  const [experienceLevel, setExperienceLevel] = useState<'' | ExperienceLevel>(
    project.experienceLevel ?? '',
  )
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<Field>>({})
  const [saved, setSaved] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const experienceLevelRef = useRef<HTMLSelectElement>(null)

  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const wasConfirming = useRef(false)

  useEffect(() => {
    if (confirming) {
      cancelRef.current?.focus()
    } else if (wasConfirming.current) {
      // The trigger was unmounted while the confirmation was open. It exists
      // again now, and focus goes back to where the developer left it.
      triggerRef.current?.focus()
    }
    wasConfirming.current = confirming
  }, [confirming])

  /** An edit answers the failure it follows, so the failure is withdrawn. */
  function onEdit(field: Field) {
    setSaved(false)
    setSaveError(null)
    setFieldErrors((current) => {
      if (current[field] === undefined) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  function openConfirmation() {
    setDeleteError(null)
    setConfirming(true)
  }

  function cancelConfirmation() {
    if (deleting) return
    setDeleteError(null)
    setConfirming(false)
  }

  const dirty =
    name.trim() !== project.name || (experienceLevel || null) !== project.experienceLevel

  async function onSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setSaveError(null)
    setFieldErrors({})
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
        const body: unknown = await response.json().catch(() => null)
        const failure = parseFormFailure(
          body,
          FIELDS,
          'Could not save the project details.',
        )
        setSaveError(failure.message)
        setFieldErrors(failure.fields)

        const invalid = firstInvalidField(failure.fields, FIELDS)
        if (invalid === 'name') nameRef.current?.focus()
        else if (invalid === 'experienceLevel') experienceLevelRef.current?.focus()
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
        const body: unknown = await response.json().catch(() => null)
        setDeleteError(
          parseFormFailure(body, [], 'Could not delete the project.').message,
        )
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
                ref={nameRef}
                id="rename-project"
                className="input"
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  onEdit('name')
                }}
                required
                maxLength={120}
                autoComplete="off"
                aria-invalid={fieldErrors.name ? true : undefined}
                aria-describedby={describedBy(fieldErrors.name && 'rename-project-error')}
              />
              {fieldErrors.name ? (
                <p id="rename-project-error" className="field__error">
                  {fieldErrors.name}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor="experience-level-setting">Experience level</label>
              <select
                ref={experienceLevelRef}
                id="experience-level-setting"
                className="input"
                value={experienceLevel}
                onChange={(event) => {
                  setExperienceLevel(event.target.value as '' | ExperienceLevel)
                  onEdit('experienceLevel')
                }}
                aria-invalid={fieldErrors.experienceLevel ? true : undefined}
                aria-describedby={describedBy(
                  'experience-level-setting-hint',
                  fieldErrors.experienceLevel && 'experience-level-setting-error',
                )}
              >
                <option value="">{EXPERIENCE_UNSET_LABEL}</option>
                <option value="beginner">{EXPERIENCE_LABEL.beginner}</option>
                <option value="intermediate">{EXPERIENCE_LABEL.intermediate}</option>
                <option value="experienced">{EXPERIENCE_LABEL.experienced}</option>
              </select>
              <p id="experience-level-setting-hint" className="field__hint">
                Asked rather than inferred. It will shape how the mentor explains things;
                the mentor is not connected yet.
              </p>
              {fieldErrors.experienceLevel ? (
                <p id="experience-level-setting-error" className="field__error">
                  {fieldErrors.experienceLevel}
                </p>
              ) : null}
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
                ref={triggerRef}
                type="button"
                className="button button--danger"
                onClick={openConfirmation}
              >
                Delete project
              </button>
            </div>
          ) : (
            <div
              className="confirm"
              role="group"
              aria-labelledby="delete-confirm"
              aria-describedby="delete-confirm-body"
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.stopPropagation()
                  cancelConfirmation()
                }
              }}
            >
              <p id="delete-confirm" className="confirm__title">
                Delete “{project.name}”?
              </p>
              <p id="delete-confirm-body" className="confirm__body">
                It disappears from the workspace. The database keeps a soft-deleted
                record.
              </p>
              <div className="form__actions">
                <button
                  type="button"
                  className="button button--danger"
                  onClick={onDelete}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting…' : 'Yes, delete it'}
                </button>
                <button
                  ref={cancelRef}
                  type="button"
                  className="button button--quiet"
                  onClick={cancelConfirmation}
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
