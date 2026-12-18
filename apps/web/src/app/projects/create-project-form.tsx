'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import type { CreateProjectInput } from '@forge/types'
import {
  describedBy,
  firstInvalidField,
  parseFormFailure,
  type FieldErrors,
} from '@/lib/form-errors'
import { EXPERIENCE_UNSET_LABEL } from '@/lib/stages'

type ExperienceLevel = NonNullable<CreateProjectInput['experienceLevel']>

/** The API's field names, in the order the form presents them. */
const FIELDS = ['name', 'seedIdea', 'experienceLevel'] as const
type Field = (typeof FIELDS)[number]

/**
 * Create a project. Client-side so the form works without a full page reload,
 * but every rule that matters is enforced by the API — this validation is for
 * feedback speed only. On success the developer lands in the new project
 * rather than being returned to a list they have to search.
 *
 * When the API refuses the input it says which fields it refused. Each message
 * is shown beside its field and tied to it with `aria-describedby`, and focus
 * moves to the first one, so the rejection is actionable without sight of the
 * summary.
 */
export function CreateProjectForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [seedIdea, setSeedIdea] = useState('')
  const [experienceLevel, setExperienceLevel] = useState<'' | ExperienceLevel>('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<Field>>({})
  const [pending, setPending] = useState(false)

  const nameRef = useRef<HTMLInputElement>(null)
  const seedIdeaRef = useRef<HTMLTextAreaElement>(null)
  const experienceLevelRef = useRef<HTMLSelectElement>(null)

  /** An edit answers the message beside that field, so the message goes. */
  function clearFieldError(field: Field) {
    setFieldErrors((current) => {
      if (current[field] === undefined) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  function focusField(field: Field | undefined) {
    if (field === 'name') nameRef.current?.focus()
    else if (field === 'seedIdea') seedIdeaRef.current?.focus()
    else if (field === 'experienceLevel') experienceLevelRef.current?.focus()
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)
    setFieldErrors({})

    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name,
          seedIdea,
          ...(experienceLevel ? { experienceLevel } : {}),
        }),
      })

      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null)
        const failure = parseFormFailure(body, FIELDS, 'Could not create the project.')
        setError(failure.message)
        setFieldErrors(failure.fields)
        focusField(firstInvalidField(failure.fields, FIELDS))
        return
      }

      const project = (await response.json()) as { id: string }
      setName('')
      setSeedIdea('')
      setExperienceLevel('')
      router.push(`/projects/${project.id}`)
      router.refresh()
    } catch {
      setError('Could not reach the FORGE API. Is it running?')
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="project-name">Project name</label>
        <input
          ref={nameRef}
          id="project-name"
          name="name"
          className="input"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            clearFieldError('name')
          }}
          required
          maxLength={120}
          placeholder="Kitchen planner"
          autoComplete="off"
          aria-invalid={fieldErrors.name ? true : undefined}
          aria-describedby={describedBy(fieldErrors.name && 'project-name-error')}
        />
        {fieldErrors.name ? (
          <p id="project-name-error" className="field__error">
            {fieldErrors.name}
          </p>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor="seed-idea">The idea</label>
        <textarea
          ref={seedIdeaRef}
          id="seed-idea"
          name="seedIdea"
          className="textarea"
          value={seedIdea}
          onChange={(event) => {
            setSeedIdea(event.target.value)
            clearFieldError('seedIdea')
          }}
          required
          minLength={10}
          rows={6}
          placeholder="A tool that helps me plan meals from what is already in the fridge."
          aria-invalid={fieldErrors.seedIdea ? true : undefined}
          aria-describedby={describedBy(
            'seed-idea-hint',
            fieldErrors.seedIdea && 'seed-idea-error',
          )}
        />
        <p id="seed-idea-hint" className="field__hint">
          Stored exactly as you write it. The idea is never edited.
        </p>
        {fieldErrors.seedIdea ? (
          <p id="seed-idea-error" className="field__error">
            {fieldErrors.seedIdea}
          </p>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor="experience-level">Experience with this kind of project</label>
        <select
          ref={experienceLevelRef}
          id="experience-level"
          name="experienceLevel"
          className="input"
          value={experienceLevel}
          onChange={(event) => {
            setExperienceLevel(event.target.value as '' | ExperienceLevel)
            clearFieldError('experienceLevel')
          }}
          aria-invalid={fieldErrors.experienceLevel ? true : undefined}
          aria-describedby={describedBy(
            'experience-level-hint',
            fieldErrors.experienceLevel && 'experience-level-error',
          )}
        >
          <option value="">{EXPERIENCE_UNSET_LABEL}</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="experienced">Experienced</option>
        </select>
        <p id="experience-level-hint" className="field__hint">
          Optional. Asked, not inferred — it shapes how the mentor explains things. The
          mentor is not connected in this build.
        </p>
        {fieldErrors.experienceLevel ? (
          <p id="experience-level-error" className="field__error">
            {fieldErrors.experienceLevel}
          </p>
        ) : null}
      </div>

      {error ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}

      <div className="form__actions">
        <button type="submit" className="button button--primary" disabled={pending}>
          {pending ? 'Creating…' : 'Create project'}
        </button>
        {pending ? (
          // A link cannot be disabled. While the request is in flight, leaving
          // would abandon a project that may still be created, so the way out
          // is withdrawn until the answer is known.
          <button type="button" className="button button--secondary" disabled>
            Cancel
          </button>
        ) : (
          <Link href="/projects" className="button button--secondary">
            Cancel
          </Link>
        )}
      </div>
    </form>
  )
}
