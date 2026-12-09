import { ProviderError } from './errors.js'
import { findProvider } from './registry.js'
import type { MentorTask, RouteResolution } from './types.js'

/**
 * Route resolution: which (provider, model) serves a mentor task.
 *
 * **Pure.** No network, no clock, no disk, no randomness. That is what makes it
 * exhaustively testable and what keeps a routing bug out of the request path.
 *
 * **Two tiers, and no third.** A route resolves from exactly two sources:
 *
 * 1. the caller's explicit override, or
 * 2. the developer's configured default for that task.
 *
 * If neither exists, resolution **fails** with `not-configured`. It does not
 * fall back to "the provider's preferred model". Selecting a provider is not
 * selecting a model, and substituting one would spend the developer's money on
 * a model they never chose — the behaviour ADR-0028 §1 forbids. ADR-0030
 * removes the tier that ADR-0027 §6 had proposed for exactly this reason.
 *
 * **No capability, cost or latency based selection.** Choosing a model by
 * heuristic would be an implicit selection with extra steps. A strategy can be
 * added behind this function later without changing its callers.
 */

/**
 * The subset of the provider configuration that routing reads.
 *
 * Declared structurally rather than imported from `provider-config.ts` so
 * routing depends on the *shape* it needs and not on the loader. A test can
 * therefore resolve a route with a three-line object, and the loader can change
 * its internals without touching this file.
 */
export interface RouteSelection {
  readonly defaults?: {
    readonly providerId?: string
    readonly modelId?: string
  }
  readonly tasks?: Readonly<
    Record<string, { readonly providerId: string; readonly modelId: string }>
  >
}

/** A caller's request for a specific model, bypassing configuration. */
export interface RouteOverride {
  readonly providerId: string
  readonly modelId: string
}

/**
 * Resolve the model for a task.
 *
 * Order, first match wins:
 *
 * 1. `override`, recorded as `explicit`;
 * 2. the configured route for `task`, recorded as `task-default`;
 * 3. otherwise `ProviderError('not-configured')`.
 *
 * A route is only returned when its provider is **registered**. A config file
 * naming a provider with no adapter is refused rather than executed, because
 * the alternative is a route that fails later with a less useful message.
 */
export function resolveRoute(
  task: MentorTask,
  selection: RouteSelection,
  override?: RouteOverride,
): RouteResolution {
  if (override) {
    requireRegistered(override.providerId)
    return {
      providerId: override.providerId as RouteResolution['providerId'],
      modelId: override.modelId,
      source: 'explicit',
    }
  }

  const configured = selection.tasks?.[task]
  if (configured) {
    requireRegistered(configured.providerId)
    return {
      providerId: configured.providerId as RouteResolution['providerId'],
      modelId: configured.modelId,
      source: 'task-default',
    }
  }

  /**
   * `defaults` is deliberately not consulted here.
   *
   * It holds the developer's selected provider/model for the *settings UI* and
   * for a future "use my default" affordance — but treating it as a routing
   * tier is precisely the implicit selection this function exists to prevent.
   * A task with no configured route is unconfigured, even when a default
   * provider has been chosen.
   */
  throw new ProviderError('not-configured')
}

/**
 * Refuse a route to a provider that has no adapter.
 *
 * `not-configured` is the honest kind: from the caller's point of view the
 * provider they named is not available to them, regardless of whether the fault
 * is the name or the missing adapter.
 */
function requireRegistered(providerId: string): void {
  if (!findProvider(providerId)) {
    throw new ProviderError('not-configured', { providerId })
  }
}

/**
 * Whether a route can be resolved, without throwing.
 *
 * Provided because the settings UI needs to ask "is this task routable?" for
 * every task at once, and catching exceptions in a loop to answer a question is
 * a poor way to ask it.
 */
export function canResolve(
  task: MentorTask,
  selection: RouteSelection,
  override?: RouteOverride,
): boolean {
  try {
    resolveRoute(task, selection, override)
    return true
  } catch {
    return false
  }
}
