import { describe, expect, it } from 'vitest'
import {
  MAX_RATING,
  getRatingDirection,
  getStrength,
  normalizeRating,
  parseRatingText,
  sortByRating,
} from './rating'

const ids = (list: Array<{ id: string }>) => list.map((item) => item.id)

describe('normalizeRating', () => {
  it('keeps finite numbers and rounds to two decimals', () => {
    expect(normalizeRating(1850)).toBe(1850)
    expect(normalizeRating(12.3456)).toBe(12.35)
  })

  it('clamps to the sane range', () => {
    expect(normalizeRating(-50)).toBe(0)
    expect(normalizeRating(1e9)).toBe(MAX_RATING)
  })

  it('drops everything that is no finite number', () => {
    expect(normalizeRating(Number.NaN)).toBeUndefined()
    expect(normalizeRating(Infinity)).toBeUndefined()
    expect(normalizeRating('1800')).toBeUndefined()
    expect(normalizeRating(undefined)).toBeUndefined()
    expect(normalizeRating(null)).toBeUndefined()
  })
})

describe('parseRatingText', () => {
  it('reads dot and comma decimals', () => {
    expect(parseRatingText(' 1850 ')).toBe(1850)
    expect(parseRatingText('12,5')).toBe(12.5)
    expect(parseRatingText('12.5')).toBe(12.5)
  })

  it('treats empty and non-numeric text as no rating', () => {
    expect(parseRatingText('')).toBeUndefined()
    expect(parseRatingText('abc')).toBeUndefined()
    expect(parseRatingText('12abc')).toBeUndefined()
    expect(parseRatingText('1e3')).toBeUndefined()
    expect(parseRatingText('Infinity')).toBeUndefined()
  })

  it('clamps large values', () => {
    expect(parseRatingText('99999')).toBe(MAX_RATING)
  })
})

describe('getRatingDirection and getStrength', () => {
  it('defaults to higher is better', () => {
    expect(getRatingDirection({})).toBe('higherBetter')
    expect(getRatingDirection({ ratingDirection: 'lowerBetter' })).toBe('lowerBetter')
  })

  it('makes the strength higher for better ratings and unrated the weakest', () => {
    expect(getStrength(1800, 'higherBetter')).toBeGreaterThan(getStrength(1500, 'higherBetter'))
    expect(getStrength(5, 'lowerBetter')).toBeGreaterThan(getStrength(15, 'lowerBetter'))
    expect(getStrength(undefined, 'lowerBetter')).toBe(-Infinity)
  })
})

describe('sortByRating', () => {
  const players = [
    { id: 'a', name: 'A', rating: 1500 },
    { id: 'b', name: 'B' },
    { id: 'c', name: 'C', rating: 1900 },
    { id: 'd', name: 'D' },
    { id: 'e', name: 'E', rating: 1500 },
  ]

  it('puts the highest rating first, with unrated last in their old order', () => {
    expect(ids(sortByRating(players, 'higherBetter'))).toEqual(['c', 'a', 'e', 'b', 'd'])
  })

  it('puts the lowest rating first when lower is better', () => {
    expect(ids(sortByRating(players, 'lowerBetter'))).toEqual(['a', 'e', 'c', 'b', 'd'])
  })

  it('keeps equal ratings in their old order', () => {
    expect(ids(sortByRating([players[4], players[0]], 'higherBetter'))).toEqual(['e', 'a'])
  })
})
