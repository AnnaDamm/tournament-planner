import { describe, expect, it } from 'vitest'
import { formatTableDifference, formatTableNumber } from './formatTableNumber'

describe('formatTableNumber', () => {
  it('uses a decimal comma in German and a point in English', () => {
    expect(formatTableNumber(0.5, 'de')).toBe('0,5')
    expect(formatTableNumber(0.5, 'en')).toBe('0.5')
  })

  it('keeps whole numbers short, rounds to two decimals and never groups thousands', () => {
    expect(formatTableNumber(3, 'de')).toBe('3')
    expect(formatTableNumber(0.1 + 0.2, 'de')).toBe('0,3')
    expect(formatTableNumber(1503, 'de')).toBe('1503')
  })
})

describe('formatTableDifference', () => {
  it('signs positive differences and keeps negative ones and zero as they are', () => {
    expect(formatTableDifference(1.5, 'de')).toBe('+1,5')
    expect(formatTableDifference(-6, 'de')).toBe('-6')
    expect(formatTableDifference(0, 'de')).toBe('0')
  })

  it('shows zero without a sign, also for negative zero and values that round to zero', () => {
    expect(formatTableDifference(-0, 'de')).toBe('0')
    expect(formatTableDifference(-0.001, 'de')).toBe('0')
    expect(formatTableDifference(0.001, 'en')).toBe('0')
    expect(formatTableDifference(-0.5, 'en')).toBe('-0.5')
  })
})
