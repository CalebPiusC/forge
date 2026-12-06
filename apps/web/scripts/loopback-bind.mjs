/**
 * Binding guard for the browser-facing application.
 *
 * Kept separate from the launcher so the behaviour can be tested directly —
 * including the negative case, which is the one that protects users.
 */
import { createServer } from 'node:net'
import { assertBoundToLoopback } from '@forge/security'

/**
 * Bind a probe server, then assert the operating system gave us a loopback
 * address, and release the port.
 *
 * `host` is a parameter rather than a constant so a test can prove that
 * requesting `0.0.0.0` is caught, rather than only proving that the happy path
 * works.
 *
 * @param {number} port
 * @param {string} host
 */
export async function assertPortIsLoopbackOnly(port, host = '127.0.0.1') {
  const probe = createServer()
  let boundAddress

  await new Promise((resolve, reject) => {
    probe.once('error', reject)
    probe.listen({ host, port, exclusive: true }, () => {
      boundAddress = probe.address()
      resolve()
    })
  })

  await new Promise((resolve) => probe.close(resolve))

  if (!boundAddress || typeof boundAddress === 'string') {
    throw new Error('Could not determine the bound address.')
  }

  assertBoundToLoopback(boundAddress.address, boundAddress.port, 'The web application')

  return boundAddress
}
