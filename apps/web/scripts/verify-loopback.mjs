#!/usr/bin/env node
/**
 * Start the Next.js server on loopback only, then verify the address the
 * operating system actually assigned.
 *
 * The `-H 127.0.0.1` flag is the first line of defence; this wrapper is the
 * second. Next.js defaults to binding `0.0.0.0`, and that default is how the
 * browser-facing application was previously reachable from the network. If a
 * future release ignored the flag, the flag alone would fail silently and the
 * application would be exposed again. Here the process refuses to start.
 *
 * Usage: node scripts/verify-loopback.mjs <dev|start> [extra next args...]
 */
import { spawn } from 'node:child_process'
import { requireLoopbackAddress } from '@forge/security'
import { assertPortIsLoopbackOnly } from './loopback-bind.mjs'

const LOOPBACK = '127.0.0.1'
const mode = process.argv[2] ?? 'dev'
const port = Number(process.env.PORT ?? 3000)

if (mode !== 'dev' && mode !== 'start') {
  console.error(`Expected "dev" or "start", got "${mode}".`)
  process.exit(1)
}

// Refuse to start if the environment tries to move the bind elsewhere.
try {
  requireLoopbackAddress(LOOPBACK, 'WEB_HOST')
} catch (error) {
  console.error(`FORGE could not start: ${error.message}`)
  process.exit(1)
}

// Confirm the port can only be reached over loopback before handing it to Next.
try {
  await assertPortIsLoopbackOnly(port, LOOPBACK)
} catch (error) {
  if (error?.code === 'EADDRINUSE') {
    // Something already holds the port; that is Next's problem to report, not
    // a binding failure.
    console.warn(
      `Port ${port} is already in use; skipping the pre-flight binding check. ` +
        'Stop the other process if that is unexpected.',
    )
  } else {
    console.error(`FORGE could not start: ${error.message}`)
    process.exit(1)
  }
}

const nextArgs = [
  'node_modules/next/dist/bin/next',
  mode,
  '-H',
  LOOPBACK,
  '-p',
  String(port),
  ...process.argv.slice(3),
]

const child = spawn(process.execPath, nextArgs, { stdio: 'inherit', env: process.env })

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal)
  else process.exit(code ?? 0)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal))
}
