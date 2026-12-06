import { describe, expect, it } from 'vitest'
import {
  assertBoundToLoopback,
  requireLoopbackAddress,
  UnsafeBindError,
} from '../loopback.js'

describe('requireLoopbackAddress', () => {
  it('defaults to 127.0.0.1 when unset', () => {
    expect(requireLoopbackAddress(undefined)).toBe('127.0.0.1')
    expect(requireLoopbackAddress('')).toBe('127.0.0.1')
  })

  it('accepts explicit loopback addresses', () => {
    expect(requireLoopbackAddress('127.0.0.1')).toBe('127.0.0.1')
    expect(requireLoopbackAddress('::1')).toBe('::1')
  })

  it('refuses 0.0.0.0, which is every interface', () => {
    expect(() => requireLoopbackAddress('0.0.0.0')).toThrow(UnsafeBindError)
  })

  it('refuses specific non-loopback addresses', () => {
    for (const host of ['192.168.1.20', '10.0.0.5', '169.254.0.21', '::']) {
      expect(() => requireLoopbackAddress(host)).toThrow(UnsafeBindError)
    }
  })

  it('refuses "localhost", because the resolver decides where it points', () => {
    expect(() => requireLoopbackAddress('localhost')).toThrow(
      /resolves through the system resolver/,
    )
  })

  it('names the variable and the reason in the error', () => {
    expect(() => requireLoopbackAddress('0.0.0.0', 'WEB_HOST')).toThrow(/WEB_HOST/)
    expect(() => requireLoopbackAddress('0.0.0.0')).toThrow(/no authentication/)
  })
})

describe('assertBoundToLoopback', () => {
  it('accepts loopback addresses as reported by the OS', () => {
    expect(() => assertBoundToLoopback('127.0.0.1', 3000, 'web')).not.toThrow()
    expect(() => assertBoundToLoopback('::1', 3000, 'web')).not.toThrow()
  })

  it('accepts an IPv4-mapped loopback address', () => {
    // A dual-stack socket reports ::ffff:127.0.0.1 rather than 127.0.0.1.
    expect(() => assertBoundToLoopback('::ffff:127.0.0.1', 3000, 'web')).not.toThrow()
  })

  it('refuses any other bound address', () => {
    expect(() => assertBoundToLoopback('0.0.0.0', 3000, 'web')).toThrow(UnsafeBindError)
    expect(() => assertBoundToLoopback('::', 3000, 'web')).toThrow(UnsafeBindError)
    expect(() => assertBoundToLoopback('192.168.1.20', 3000, 'web')).toThrow(
      UnsafeBindError,
    )
  })

  it('explains what would have been exposed', () => {
    expect(() => assertBoundToLoopback('0.0.0.0', 3000, 'web')).toThrow(
      /reachable from the network/,
    )
  })
})
