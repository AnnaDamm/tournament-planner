import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../../domain/snapshot'
import { createEvaluationContext } from '../../domain/evaluation'
import type { SportId } from '../../domain/idTypes'
import { getSport } from '../../domain/sports/registry'
import type { Match, Round } from '../../domain/types'
import { getPrintRound } from './printSheetData'

const names: Record<string, string> = { a: 'Anna', b: 'Ben', c: 'Cleo', d: 'Dan', e: 'Eva' }
const labels = {
  name: (id: string) => names[id] ?? '?',
  matchLabel: (id: string) => id,
}

const getRules = (sport: SportId) => {
  const snapshot = createEmptyTournamentSnapshot()
  const scoring = { ...snapshot.scoring, sport, ...getSport(sport).defaults }
  return createEvaluationContext({ ...snapshot, scoring }).rules
}

const match = (extra: Partial<Match>): Match => ({
  id: 'm1',
  a: 'a',
  b: 'b',
  scoreA: '',
  scoreB: '',
  ...extra,
})

const round = (matches: Match[], extra: Partial<Round> = {}): Round => ({
  number: 3,
  phaseId: 'phase',
  format: { winningGames: 2, gamePoints: 21 },
  matches,
  ...extra,
})

describe('getPrintRound', () => {
  it('gives a best-of-three set sport three boxes per side', () => {
    const printed = getPrintRound(round([match({})]), getRules('badminton'), labels)
    expect(printed.matches[0]).toMatchObject({
      sideA: 'Anna',
      sideB: 'Ben',
      entry: 'games',
      gameCount: 3,
      format: { winningGames: 2, gamePoints: 21 },
    })
  })

  it('uses a single score box for goal sports', () => {
    const printed = getPrintRound(round([match({})]), getRules('football'), labels)
    expect(printed.matches[0]).toMatchObject({ entry: 'single', gameCount: 1, allowsDraw: true })
  })

  it('has no boxes when only the outcome is entered', () => {
    const snapshot = createEmptyTournamentSnapshot()
    const scoring = { ...snapshot.scoring, rules: 'outcomeOnly' as const }
    const rules = createEvaluationContext({ ...snapshot, scoring }).rules
    const printed = getPrintRound(round([match({})]), rules, labels)
    expect(printed.matches[0]).toMatchObject({ entry: 'outcome', gameCount: 0 })
  })

  it('uses a per-match format and a fixed number of games', () => {
    const fixed = match({ format: { fixedGames: 4 } })
    const printed = getPrintRound(round([fixed]), getRules('badminton'), labels)
    expect(printed.matches[0].gameCount).toBe(4)
    expect(printed.matches[0].allowsDraw).toBe(true)
  })

  it('orders by start time and court and keeps label, group and sides not yet known', () => {
    const late = match({ id: 'late', court: 1, predictedStart: '2026-12-06T11:00:00' })
    const secondCourt = match({ id: 'c2', court: 2, predictedStart: '2026-12-06T10:00:00' })
    const firstCourt = match({
      id: 'c1',
      court: 1,
      predictedStart: '2026-12-06T10:00:00',
      label: 'QF1',
      group: 'A',
      b: '__unknown__:3:0',
      sourceB: { kind: 'winner', matchId: 'm9' },
    })
    const unscheduled = match({ id: 'none' })
    const printed = getPrintRound(
      round([unscheduled, late, secondCourt, firstCourt]),
      getRules('badminton'),
      labels,
    )
    expect(printed.matches.map((item) => item.id)).toEqual(['c1', 'c2', 'late', 'none'])
    expect(printed.matches[0]).toMatchObject({ label: 'QF1', group: 'A', court: 1 })
    expect(printed.matches[0].sideB).toContain('m9')
  })

  it('prefers the actual start and names byes and resting participants', () => {
    const started = match({
      startedAt: '2026-12-06T09:55:00',
      predictedStart: '2026-12-06T10:00:00',
    })
    const printed = getPrintRound(
      round([started], { bye: 'c', rest: ['d', 'e'] }),
      getRules('badminton'),
      labels,
    )
    expect(printed.matches[0].startTime).toBe('2026-12-06T09:55:00')
    expect(printed.byeName).toBe('Cleo')
    expect(printed.restNames).toEqual(['Dan', 'Eva'])
    expect(printed.roundNumber).toBe(3)
  })

  it('marks matches that already have a result', () => {
    const played = match({ id: 'played', sets: [{ a: '21', b: '10' }] })
    const walkover = match({ id: 'wo', walkover: 'a' })
    const outcome = match({ id: 'out', outcome: 'draw' })
    const open = match({ id: 'open' })
    const printed = getPrintRound(
      round([played, walkover, outcome, open]),
      getRules('badminton'),
      labels,
    )
    const resultById = Object.fromEntries(printed.matches.map((item) => [item.id, item.hasResult]))
    expect(resultById).toEqual({ played: true, wo: true, out: true, open: false })
  })
})
