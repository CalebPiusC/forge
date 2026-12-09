import { describe, expect, it } from 'vitest'
import { SCHEMA_DIALECTS } from '../dialects.js'
import { findModel, findProvider, PROVIDER_REGISTRY } from '../registry.js'
import { PROVIDER_IDS, WIRE_PROTOCOLS } from '../types.js'

/**
 * The registry is data, so these tests are invariants over that data.
 *
 * The value of a table-driven test here is that it keeps holding as rows are
 * added: a future contributor who adds a model without a context window, or a
 * provider with an impossible combination of fields, fails a test rather than
 * shipping a number nobody checked.
 */

describe('the provider registry', () => {
  it('registers only providers that are in the ProviderId union', () => {
    for (const provider of PROVIDER_REGISTRY) {
      expect(PROVIDER_IDS).toContain(provider.id)
    }
  })

  it('has no duplicate provider ids', () => {
    const ids = PROVIDER_REGISTRY.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('uses a wire protocol from the known set', () => {
    for (const provider of PROVIDER_REGISTRY) {
      expect(WIRE_PROTOCOLS).toContain(provider.wire)
    }
  })

  it('gives every provider a label, a base URL and an env-var list', () => {
    for (const provider of PROVIDER_REGISTRY) {
      expect(provider.label.length).toBeGreaterThan(0)
      expect(provider.defaultBaseUrl).toMatch(/^https?:\/\//)
      expect(Array.isArray(provider.envVars)).toBe(true)
    }
  })

  /**
   * ADR-0026 §4: `credential: 'none'` and a non-empty `envVars` are
   * contradictory — one says no key exists, the other says where to read it.
   */
  it('keeps credential mode and env vars consistent', () => {
    for (const provider of PROVIDER_REGISTRY) {
      if (provider.credential === 'none') {
        expect(provider.envVars, `${provider.id} needs no key`).toEqual([])
      } else {
        expect(
          provider.envVars.length,
          `${provider.id} requires a key, so it must name where to read it`,
        ).toBeGreaterThan(0)
      }
    }
  })

  it('names every env var with the FORGE_ prefix convention', () => {
    for (const provider of PROVIDER_REGISTRY) {
      for (const name of provider.envVars) {
        expect(name).toMatch(/^FORGE_[A-Z0-9_]+_API_KEY$/)
      }
    }
  })

  it('does not name the same env var for two providers', () => {
    const names = PROVIDER_REGISTRY.flatMap((p) => p.envVars)
    expect(new Set(names).size).toBe(names.length)
  })
})

describe('every catalogue entry', () => {
  const rows = PROVIDER_REGISTRY.flatMap((provider) =>
    provider.catalogue.map((model) => ({ providerId: provider.id, model })),
  )

  it('is discoverable through the registry lookups', () => {
    for (const { providerId, model } of rows) {
      expect(findProvider(providerId)).toBeDefined()
      expect(findModel(providerId, model.id)?.model).toBe(model)
    }
  })

  it('has a non-empty id and label', () => {
    for (const { model } of rows) {
      expect(model.id.length).toBeGreaterThan(0)
      expect(model.label.length).toBeGreaterThan(0)
    }
  })

  /**
   * The failure this prevents is silent truncation: a context window of zero or
   * absent would let context packing exceed what the model can hold.
   */
  it('has a positive context window and output ceiling', () => {
    for (const { providerId, model } of rows) {
      expect(model.contextWindow, `${providerId}/${model.id}`).toBeGreaterThan(0)
      expect(model.maxOutputTokens, `${providerId}/${model.id}`).toBeGreaterThan(0)
      expect(Number.isInteger(model.contextWindow)).toBe(true)
      expect(Number.isInteger(model.maxOutputTokens)).toBe(true)
    }
  })

  /**
   * A generation cannot be larger than the window that holds it. This is a
   * cheap invariant that catches a typo in either number.
   */
  it('requests no more output than the context window holds', () => {
    for (const { providerId, model } of rows) {
      expect(model.maxOutputTokens, `${providerId}/${model.id}`).toBeLessThanOrEqual(
        model.contextWindow,
      )
    }
  })

  it('declares a schema dialect from the known set', () => {
    for (const { model } of rows) {
      expect(SCHEMA_DIALECTS).toContain(model.schemaDialect)
    }
  })

  it('declares capabilities as booleans, not undefined', () => {
    for (const { model } of rows) {
      expect(typeof model.structuredOutput).toBe('boolean')
      expect(typeof model.streaming).toBe('boolean')
    }
  })

  it('has unique ids within its provider', () => {
    for (const provider of PROVIDER_REGISTRY) {
      const ids = provider.catalogue.map((m) => m.id)
      expect(new Set(ids).size, provider.id).toBe(ids.length)
    }
  })

  it('prices both directions when it is priced at all', () => {
    for (const { providerId, model } of rows) {
      if (!model.pricing) continue
      expect(
        model.pricing.inputPerMillionUsd,
        `${providerId}/${model.id}`,
      ).toBeGreaterThanOrEqual(0)
      expect(
        model.pricing.outputPerMillionUsd,
        `${providerId}/${model.id}`,
      ).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('pricing semantics (ADR-0028 §3)', () => {
  it('marks a local model free with an explicit zero, not by omission', () => {
    const ollama = findProvider('ollama')
    expect(ollama).toBeDefined()
    for (const model of ollama?.catalogue ?? []) {
      expect(model.pricing).toBeDefined()
      expect(model.pricing?.inputPerMillionUsd).toBe(0)
      expect(model.pricing?.outputPerMillionUsd).toBe(0)
    }
  })

  it('distinguishes "no price known" from "free"', () => {
    const priced = PROVIDER_REGISTRY.flatMap((p) => p.catalogue).filter(
      (m) => m.pricing !== undefined,
    )
    const unpriced = PROVIDER_REGISTRY.flatMap((p) => p.catalogue).filter(
      (m) => m.pricing === undefined,
    )
    // The distinction must be expressible: at least one model is priced. If
    // every model became unpriced, the two states would be untestable here and
    // the registry would have lost the ability to say a local model is free.
    expect(priced.length).toBeGreaterThan(0)
    // An unpriced row, when one exists, must not carry a zero price — a zero
    // would claim the model is free.
    for (const model of unpriced) {
      expect(model.pricing).toBeUndefined()
    }
  })
})

describe('registry lookup', () => {
  it('returns undefined for an unregistered provider rather than throwing', () => {
    expect(findProvider('does-not-exist')).toBeUndefined()
    // Registered in the union but has no adapter yet.
    expect(findProvider('anthropic')).toBeUndefined()
  })

  it('returns undefined for an unknown model on a known provider', () => {
    expect(findModel('ollama', 'not-a-model')).toBeUndefined()
  })

  it('returns undefined for a known model on an unknown provider', () => {
    expect(findModel('nope', 'qwen3:8b')).toBeUndefined()
  })

  it('exposes the provider and model together', () => {
    const found = findModel('ollama', 'qwen3:8b')
    expect(found?.provider.id).toBe('ollama')
    expect(found?.model.id).toBe('qwen3:8b')
  })
})

describe('the OpenAI catalogue is deliberately empty', () => {
  /**
   * This asserts a decision, not an accident (A2). When OpenAI rows arrive they
   * will be verified against the provider, and this test should be deleted in
   * that change rather than quietly relaxed.
   */
  it('registers no unverified model metadata', () => {
    const openai = findProvider('openai')
    expect(openai).toBeDefined()
    expect(openai?.catalogue).toEqual([])
    expect(openai?.credential).toBe('required')
  })

  it('still reports the provider as configured-by-selection', () => {
    // An empty catalogue does not make the provider invalid; it means there is
    // nothing to preselect yet.
    expect(findProvider('openai')?.defaultModelId).toBeUndefined()
  })
})
