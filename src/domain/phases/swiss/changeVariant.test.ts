import { describe, expect, it } from 'vitest'
import { changeSwissVariant } from './changeVariant'

describe('changeSwissVariant', () => {
  it('keeps planned rounds and side balance', () => {
    const config = { variant: 'standard', plannedRounds: 5, sideBalance: true } as const
    expect(changeSwissVariant(config, 'danish')).toEqual({
      variant: 'danish',
      plannedRounds: 5,
      sideBalance: true,
    })
  })

  it('adds the default accelerated rounds without replacing stored ones', () => {
    expect(changeSwissVariant({ variant: 'standard', plannedRounds: 4 }, 'accelerated')).toEqual({
      variant: 'accelerated',
      plannedRounds: 4,
      acceleratedRounds: 2,
    })
    expect(changeSwissVariant({ variant: 'danish', acceleratedRounds: 3 }, 'accelerated')).toEqual({
      variant: 'accelerated',
      acceleratedRounds: 3,
    })
  })

  it('keeps the accelerated rounds when leaving the accelerated variant', () => {
    expect(
      changeSwissVariant({ variant: 'accelerated', acceleratedRounds: 3 }, 'standard'),
    ).toEqual({ variant: 'standard', acceleratedRounds: 3 })
  })
})
