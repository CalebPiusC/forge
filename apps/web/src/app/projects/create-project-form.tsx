'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { CreateProjectInput } from '@forge/types'

type ExperienceLevel = NonNullable<CreateProjectInput['experienceLevel']>

/**
 * Create a project. Client-side so the form works without a full page reload,
 * but every rule that matters is enforced by the API — this validation is for
 * feedback speed only. On success the developer lands in the new project
 * rather than being returned to a list they have to search.
 */
export function CreateProjectForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [seedIdea, setSeedIdea] = useState('')
  const [experienceLevel, setExperienceLevel] = useState<'' | ExperienceLevel>('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)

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
        const body = await response.json().catch(() => null)
        setError(body?.error?.message ?? 'Could not create the project.')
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
          id="project-name"
          name="name"
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={120}
          placeholder="Kitchen planner"
          autoComplete="off"
        />
      </div>

      <div className="field">
        <label htmlFor="seed-idea">The idea</label>
        <textarea
          id="seed-idea"
          name="seedIdea"
          className="textarea"
          value={seedIdea}
          onChange={(event) => setSeedIdea(event.target.value)}
          required
          minLength={10}
          rows={6}
          placeholder="A tool that helps me plan meals from what is already in the fridge."
          aria-describedby="seed-idea-hint"
        />
        <p id="seed-idea-hint" className="field__hint">
          Stored exactly as you write it. The idea is never edited.
        </p>
      </div>

      <div className="field">
        <label htmlFor="experience-level">Experience with this kind of project</label>
        <select
          id="experience-level"
          name="experienceLevel"
          className="input"
          value={experienceLevel}
          onChange={(event) =>
            setExperienceLevel(event.target.value as '' | ExperienceLevel)
          }
          aria-describedby="experience-level-hint"
        >
          <option value="">Prefer not to say</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="experienced">Experienced</option>
        </select>
        <p id="experience-level-hint" className="field__hint">
          Optional. Asked, not inferred — it shapes how the mentor explains things. The
          mentor is not connected in this build.
        </p>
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
        <Link href="/projects" className="button button--secondary">
          Cancel
        </Link>
      </div>
    </form>
  )
}
