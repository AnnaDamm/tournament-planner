import { describe, expect, it } from 'vitest'
import { getSeedHandleMode, getSeedPosition, resolvePickedId } from './seedMove'

describe('seed move', () => {
  it('is idle for every handle while nothing is picked', () => {
    expect(getSeedHandleMode(null, 'a')).toBe('idle')
  })

  it('marks the picked handle and turns all others into targets', () => {
    expect(getSeedHandleMode('a', 'a')).toBe('picked')
    expect(getSeedHandleMode('a', 'b')).toBe('target')
  })

  it('drops a stale selection when seeding is off or the participant is gone', () => {
    expect(resolvePickedId('a', ['a', 'b'], true)).toBe('a')
    expect(resolvePickedId('a', ['a', 'b'], false)).toBeNull()
    expect(resolvePickedId('a', ['b'], true)).toBeNull()
    expect(resolvePickedId(null, ['a'], true)).toBeNull()
  })

  it('returns the 1-based seeding position', () => {
    expect(getSeedPosition(['a', 'b', 'c'], 'c')).toBe(3)
    expect(getSeedPosition(['a', 'b', 'c'], 'a')).toBe(1)
    expect(getSeedPosition(['a'], 'x')).toBeNull()
  })
})
