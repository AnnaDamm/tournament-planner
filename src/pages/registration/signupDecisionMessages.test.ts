import { describe, expect, it } from 'vitest'
import { describeDelivery } from './signupDecisionMessages'

describe('what the organiser reads after accepting', () => {
  it('says plainly that the person was added when the phone was told', () => {
    expect(describeDelivery('Anna', 'applied')).toBe('Anna was added.')
  })

  it('says that the phone gave up early but may still connect', () => {
    expect(describeDelivery('Anna', 'late')).toContain('had already run out')
  })

  it('does not claim the phone was told when the sign-up was answered before', () => {
    const text = describeDelivery('Anna', 'ignored')

    expect(text).toContain('had already answered')
    expect(text).toContain('in the table')
  })

  it('says that the phone is no longer waiting when the host forgot the sign-up', () => {
    expect(describeDelivery('Anna', 'unknown')).toContain('no longer waiting')
    expect(describeDelivery('Anna', 'failed')).toContain('no longer waiting')
  })
})
