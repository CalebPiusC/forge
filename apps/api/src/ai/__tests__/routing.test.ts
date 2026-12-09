import { describe, expect, it } from 'vitest'
import { ProviderError } from '../errors.js'
import { canResolve, resolveRoute, type RouteSelection } from '../routing.js'
import { MENTOR_TASKS, ROUTE_SOURCES } from '../types.js'

/**
 * Route resolution: two tiers and a refusal (ADR-0030).
 *
 * The tests that matter most are the negative ones. It is easy to write a
 * resolver that picks something; the requirement is that it picks *nothing*
 * when the developer has not chosen a model.
 */

const configured: RouteSelection = {
  tasks: {
    'requirements.draft': { providerId: 'ollama', modelId: 'qwen3:8b' },
    'review.code': { providerId: 'openai', modelId: 'gpt-unverified-placeholder' },
  },
}

describe('resolveRoute — the two tiers', () => {
  it('uses an explicit override ahead of any configuration', () => {
    const route = resolveRoute('requirements.draft', configured, {
      providerId: 'ollama',
      modelId: 'some-other-model',
    })
    expect(route).toEqual({
      providerId: 'ollama',
      modelId: 'some-other-model',
      source: 'explicit',
    })
  })

  it('uses an explicit override when nothing is configured at all', () => {
    const route = resolveRoute(
      'requirements.draft',
      {},
      {
        providerId: 'ollama',
        modelId: 'qwen3:8b',
      },
    )
    expect(route.source).toBe('explicit')
  })

  it('falls back to the task default when there is no override', () => {
    const route = resolveRoute('requirements.draft', configured)
    expect(route).toEqual({
      providerId: 'ollama',
      modelId: 'qwen3:8b',
      source: 'task-default',
    })
  })

  it('prefers the override even when a task default exists', () => {
    const route = resolveRoute('requirements.draft', configured, {
      providerId: 'ollama',
      modelId: 'explicit-wins',
    })
    expect(route.modelId).toBe('explicit-wins')
    expect(route.source).toBe('explicit')
  })
})

describe('resolveRoute — there is no third tier', () => {
  /**
   * This is the assertion the whole change exists for. A developer choosing a
   * provider has not chosen a model, so `defaults` must not satisfy a task with
   * no configured route (ADR-0028 §1).
   */
  it('refuses rather than selecting the configured default provider', () => {
    const withDefaults: RouteSelection = {
      defaults: { providerId: 'ollama', modelId: 'qwen3:8b' },
    }
    expect(() => resolveRoute('discovery.problem-statement', withDefaults)).toThrow(
      ProviderError,
    )
  })

  it('does not use defaults even when the provider has a default model', () => {
    // `ollama` has `defaultModelId: 'qwen3:8b'` in the registry. That is a
    // settings preselection, not a routing fallback.
    const withDefaultsOnly: RouteSelection = {
      defaults: { providerId: 'ollama' },
    }
    expect(() => resolveRoute('roadmap.tasks', withDefaultsOnly)).toThrow(ProviderError)
  })

  it('reports an unrouted task as unresolvable even with a full default', () => {
    // A second, independent guard on the same rule: `canResolve` must not
    // answer "yes, by default" for a task nobody routed.
    const withDefaults: RouteSelection = {
      defaults: { providerId: 'ollama', modelId: 'qwen3:8b' },
    }
    expect(canResolve('discovery.problem-statement', withDefaults)).toBe(false)
  })

  it('leaves other tasks routed when one task is configured', () => {
    expect(() => resolveRoute('requirements.draft', configured)).not.toThrow()
    expect(() => resolveRoute('roadmap.tasks', configured)).toThrow(ProviderError)
  })

  it('reports the failure as not-configured, not as a generic error', () => {
    const error = catchError(() => resolveRoute('explain.term', {}))
    expect(error).toBeInstanceOf(ProviderError)
    expect((error as ProviderError).kind).toBe('not-configured')
    expect((error as ProviderError).code).toBe('PROVIDER_NOT_CONFIGURED')
  })

  it('does not throw a plain Error for an unconfigured task', () => {
    const error = catchError(() => resolveRoute('explain.term', {}))
    expect(error instanceof ProviderError).toBe(true)
  })
})

describe('resolveRoute — unregistered providers are refused', () => {
  it('refuses a task default naming a provider with no adapter', () => {
    const selection: RouteSelection = {
      tasks: { 'requirements.draft': { providerId: 'anthropic', modelId: 'claude-x' } },
    }
    const error = catchError(() => resolveRoute('requirements.draft', selection))
    expect((error as ProviderError).kind).toBe('not-configured')
  })

  it('refuses an explicit override naming a provider with no adapter', () => {
    const error = catchError(() =>
      resolveRoute(
        'requirements.draft',
        {},
        {
          providerId: 'gemini',
          modelId: 'gemini-x',
        },
      ),
    )
    expect((error as ProviderError).kind).toBe('not-configured')
  })

  it('does not echo the model id of a refused provider into the error', () => {
    const selection: RouteSelection = {
      tasks: {
        'requirements.draft': { providerId: 'anthropic', modelId: 'claude-secret-name' },
      },
    }
    const error = catchError(() =>
      resolveRoute('requirements.draft', selection),
    ) as ProviderError
    expect(error.message).not.toContain('claude-secret-name')
  })
})

describe('route source values', () => {
  it('offers exactly two sources', () => {
    // ADR-0030: `provider-default` was removed, not left unreachable.
    expect(ROUTE_SOURCES).toEqual(['explicit', 'task-default'])
  })

  it('never produces a source outside that set', () => {
    const produced = new Set<string>()
    produced.add(resolveRoute('requirements.draft', configured).source)
    produced.add(
      resolveRoute('requirements.draft', configured, {
        providerId: 'ollama',
        modelId: 'm',
      }).source,
    )
    for (const source of produced) {
      expect(ROUTE_SOURCES).toContain(source)
    }
  })
})

describe('canResolve', () => {
  it('answers true for a configured task', () => {
    expect(canResolve('requirements.draft', configured)).toBe(true)
  })

  it('answers false for an unconfigured task', () => {
    expect(canResolve('roadmap.tasks', configured)).toBe(false)
  })

  it('answers true when an override is supplied', () => {
    expect(canResolve('roadmap.tasks', {}, { providerId: 'ollama', modelId: 'm' })).toBe(
      true,
    )
  })

  it('answers false when the override names an unregistered provider', () => {
    expect(canResolve('roadmap.tasks', {}, { providerId: 'groq', modelId: 'm' })).toBe(
      false,
    )
  })
})

describe('resolveRoute is pure and total', () => {
  it('does not mutate the selection it was given', () => {
    const before = JSON.parse(JSON.stringify(configured))
    resolveRoute('requirements.draft', configured)
    expect(JSON.parse(JSON.stringify(configured))).toEqual(before)
  })

  it('gives the same answer for the same input', () => {
    const a = resolveRoute('requirements.draft', configured)
    const b = resolveRoute('requirements.draft', configured)
    expect(a).toEqual(b)
  })

  it('resolves every mentor task the same way when configured', () => {
    const all: RouteSelection = {
      tasks: Object.fromEntries(
        MENTOR_TASKS.map((task) => [task, { providerId: 'ollama', modelId: 'qwen3:8b' }]),
      ),
    }
    for (const task of MENTOR_TASKS) {
      expect(resolveRoute(task, all)).toEqual({
        providerId: 'ollama',
        modelId: 'qwen3:8b',
        source: 'task-default',
      })
    }
  })
})

/** Read the thrown error without a `try` block in every test. */
function catchError(fn: () => unknown): unknown {
  try {
    fn()
  } catch (error) {
    return error
  }
  throw new Error('expected the call to throw')
}
