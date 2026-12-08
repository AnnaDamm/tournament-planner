import { describe, expect, it } from 'vitest'
import { de } from '../../../i18n/de'
import { en } from '../../../i18n/en'
import { getSport } from '../../../domain/sports/registry'
import type { SportId, TermKey } from '../../../domain/sports/types'
import { getTieBreakerDescription, getTieBreakerLabel } from './tieBreakerText'

const keys: TermKey[] = ['gamesWonLabel', 'gamesLostLabel', 'gameDifferenceLabel']
const labels = (messages: typeof de | typeof en, sport: SportId) =>
  keys.map((key) => messages[getSport(sport).terms[key]])

describe('tie-breaker texts', () => {
  it.each<[SportId, string[], string[]]>([
    [
      'badminton',
      ['Sets won', 'Sets lost', 'Set difference'],
      ['Gewonnene Sätze', 'Verlorene Sätze', 'Satzdifferenz'],
    ],
    [
      'football',
      ['Goals scored', 'Goals conceded', 'Goal difference'],
      ['Erzielte Tore', 'Kassierte Tore', 'Tordifferenz'],
    ],
    [
      'esports',
      ['Maps won', 'Maps lost', 'Map difference'],
      ['Gewonnene Maps', 'Verlorene Maps', 'Mapdifferenz'],
    ],
    [
      'snooker',
      ['Frames won', 'Frames lost', 'Frame difference'],
      ['Gewonnene Frames', 'Verlorene Frames', 'Framedifferenz'],
    ],
    [
      'darts',
      ['Legs won', 'Legs lost', 'Leg difference'],
      ['Gewonnene Legs', 'Verlorene Legs', 'Legdifferenz'],
    ],
  ])('names the game criteria in the terms of %s', (sport, english, german) => {
    expect(labels(en, sport)).toEqual(english)
    expect(labels(de, sport)).toEqual(german)
  })

  it('uses the given sport, independent of the open tournament', () => {
    expect(getTieBreakerLabel('gameDifference', 'football')).not.toBe(
      getTieBreakerLabel('gameDifference', 'darts'),
    )
    expect(getTieBreakerDescription('pointDifference', 'football')).not.toBe(
      getTieBreakerDescription('pointDifference', 'darts'),
    )
  })

  it('keeps one name for criteria without sport-specific wording', () => {
    expect(getTieBreakerLabel('buchholz', 'football')).toBe(getTieBreakerLabel('buchholz', 'darts'))
  })
})
