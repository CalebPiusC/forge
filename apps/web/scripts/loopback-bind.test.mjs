import { createServer } from 'node:net'
import { describe, expect, it } from 'vitest'
import { UnsafeBindError } from '@forge/security'
import { assertPortIsLoopbackOnly } from './loopback-bind.mjs'

/**
 * Tests for the binding guard itself.
 *
 * These exist because the guard's only job is to stop the application being
 * reachable from the network, and the failure mode is silent: without the
 * negative case below, a broken guard looks identical to a working one.
 */

/** Find a port the OS is willing to hand out right now. */
async function freePort() {
  const server = createServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  await new Promise((resolve) => server.close(resolve))
  return port
}

describe('assertPortIsLoopbackOnly', () => {
  it('accepts a loopback binding', async () => {
    const port = await freePort()
    const address = await assertPortIsLoopbackOnly(port, '127.0.0.1')
    expect(address.address).toBe('127.0.0.1')
  })

  it('refuses a wildcard binding — the regression that caused the defect', async () => {
    const port = await freePort()
    // Binding 0.0.0.0 is what Next.js does by default, and what made the
    // application reachable from the network.
    await expect(assertPortIsLoopbackOnly(port, '0.0.0.0')).rejects.toThrow(
      UnsafeBindError,
    )
  })

  it('does not leave the wildcard listener running after rejecting it', async () => {
    const port = await freePort()
    await expect(assertPortIsLoopbackOnly(port, '0.0.0.0')).rejects.toThrow()

    // If the probe leaked, the port would still be held on every interface and
    // the application would stay exposed even though startup "failed".
    const probe = createServer()
    const canRebind = await new Promise((resolve) => {
      probe.once('error', () => resolve(false))
      probe.listen(port, '127.0.0.1', () => resolve(true))
    })
    if (canRebind) await new Promise((resolve) => probe.close(resolve))

    expect(canRebind).toBe(true)
  })

  it('surfaces EADDRINUSE so the launcher can report it clearly', async () => {
    const port = await freePort()
    const blocker = createServer()
    await new Promise((resolve) => blocker.listen(port, '127.0.0.1', resolve))

    try {
      await expect(assertPortIsLoopbackOnly(port, '127.0.0.1')).rejects.toMatchObject({
        code: 'EADDRINUSE',
      })
    } finally {
      await new Promise((resolve) => blocker.close(resolve))
    }
  })
})
