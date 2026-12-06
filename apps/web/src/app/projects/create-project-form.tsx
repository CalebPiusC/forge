'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

/**
 * Create a project. Client-side so the form works without a full page reload,
 * but every rule that matters is enforced by the API — this validation is for
 * feedback speed only.
 */
export function CreateProjectForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [seedIdea, setSeedIdea] = useState('')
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
        body: JSON.stringify({ name, seedIdea }),
      })

      if (!response.ok) {
        const body = await response.json().catch(() => null)
        setError(body?.error?.message ?? 'Could not create the project.')
        return
      }

      setName('')
      setSeedIdea('')
      router.refresh()
    } catch {
      setError('Could not reach the FORGE API. Is it running?')
    } finally {
      setPending(false)
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      style={{
        display: 'grid',
        gap: 'var(--forge-space-4)',
        padding: 'var(--forge-space-6)',
        border: '1px solid var(--forge-border)',
        borderRadius: 'var(--forge-radius-lg)',
        background: 'var(--forge-surface-raised)',
      }}
    >
      <div style={{ display: 'grid', gap: 'var(--forge-space-2)' }}>
        <label
          htmlFor="project-name"
          style={{ fontSize: 'var(--forge-text-sm)', fontWeight: 500 }}
        >
          Project name
        </label>
        <input
          id="project-name"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={120}
          placeholder="Kitchen planner"
          style={inputStyle}
        />
      </div>

      <div style={{ display: 'grid', gap: 'var(--forge-space-2)' }}>
        <label
          htmlFor="seed-idea"
          style={{ fontSize: 'var(--forge-text-sm)', fontWeight: 500 }}
        >
          The idea
        </label>
        <textarea
          id="seed-idea"
          name="seedIdea"
          value={seedIdea}
          onChange={(event) => setSeedIdea(event.target.value)}
          required
          rows={4}
          placeholder="A tool that helps me plan meals from what is already in the fridge."
          style={{
            ...inputStyle,
            height: 'auto',
            padding: 'var(--forge-space-3)',
            resize: 'vertical',
          }}
        />
        <p
          style={{ fontSize: 'var(--forge-text-xs)', color: 'var(--forge-text-subtle)' }}
        >
          This is stored exactly as you write it and is never changed.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          style={{
            color: 'var(--forge-text)',
            fontSize: 'var(--forge-text-sm)',
            fontWeight: 500,
          }}
        >
          {error}
        </p>
      ) : null}

      <div>
        <button type="submit" disabled={pending} style={buttonStyle}>
          {pending ? 'Creating…' : 'Create project'}
        </button>
      </div>
    </form>
  )
}

const inputStyle: React.CSSProperties = {
  height: '2.5rem',
  padding: '0 var(--forge-space-3)',
  borderRadius: 'var(--forge-radius-md)',
  border: '1px solid var(--forge-border-strong)',
  background: 'var(--forge-surface)',
  color: 'var(--forge-text)',
  fontFamily: 'inherit',
  fontSize: 'var(--forge-text-base)',
}

const buttonStyle: React.CSSProperties = {
  height: '2.5rem',
  padding: '0 var(--forge-space-4)',
  borderRadius: 'var(--forge-radius-md)',
  border: 'none',
  background: 'var(--forge-text)',
  color: 'var(--forge-text-inverted)',
  fontFamily: 'inherit',
  fontWeight: 500,
  cursor: 'pointer',
}
