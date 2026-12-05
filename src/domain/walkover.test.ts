import { describe, expect, it } from 'vitest'
import { createEvaluationContext } from './evaluation'
import { getScoringRules } from './scoring/registry'
import { createEmptyTournamentSnapshot } from './snapshot'
import { calculateStandings } from './standings/standings'
import type { Match, MatchFormat, Participant, Round, ScoringSettings } from './types'
import {
  applyAutoWalkovers,
  clearWalkover,
  canAwardWalkover,
  revertWithdrawalWalkovers,
  setWalkover,
} from './walkover'

const open = (extra: Partial<Match> = {}): Match => ({
  id: 'm',
  a: 'A',
  b: 'B',
  scoreA: '',
  scoreB: '',
  ...extra,
})

describe('walkover result per scoring rules', () => {
  it('sets: the winner gets all winning games with the game points, the loser 0', () => {
    const format: MatchFormat = { winningGames: 2, gamePoints: 21 }
    const result = getScoringRules('sets').getResult(open({ walkover: 'a' }), format)
    expect(result).toMatchObject({
      outcome: 'a',
      winner: 'A',
      loser: 'B',
      gamesA: 2,
      gamesB: 0,
      pointsA: 42,
      pointsB: 0,
      walkover: true,
    })
    expect(result?.games).toEqual([
      { a: '21', b: '0' },
      { a: '21', b: '0' },
    ])
  })

  it('sets: the other side can win and a fixed game count is honoured', () => {
    const format: MatchFormat = { winningGames: 1, fixedGames: 4, gamePoints: 25 }
    const result = getScoringRules('sets').getResult(open({ walkover: 'b' }), format)
    expect(result).toMatchObject({ outcome: 'b', winner: 'B', gamesA: 0, gamesB: 4, pointsB: 100 })
  })

  it('sets without game points: 1:0 per game', () => {
    const result = getScoringRules('sets').getResult(open({ walkover: 'a' }), { winningGames: 3 })
    expect(result).toMatchObject({ gamesA: 3, gamesB: 0, pointsA: 3, pointsB: 0 })
  })

  it('gamesOnly: games without points', () => {
    const result = getScoringRules('gamesOnly').getResult(open({ walkover: 'b' }), {
      winningGames: 2,
    })
    expect(result).toMatchObject({ outcome: 'b', gamesA: 0, gamesB: 2, pointsA: 0, pointsB: 0 })
  })

  it('countdown: legs are won from the start score', () => {
    const result = getScoringRules('countdown').getResult(open({ walkover: 'a' }), {
      winningGames: 2,
      gamePoints: 301,
    })
    expect(result).toMatchObject({ gamesA: 2, gamesB: 0, pointsA: 602, pointsB: 0 })
  })

  it('singleScore: 3:0', () => {
    const result = getScoringRules('singleScore').getResult(open({ walkover: 'b' }), {
      winningGames: 1,
    })
    expect(result).toMatchObject({ outcome: 'b', gamesA: 0, gamesB: 3, pointsA: 0, pointsB: 3 })
  })

  it('outcomeOnly: a plain win', () => {
    const result = getScoringRules('outcomeOnly').getResult(open({ walkover: 'a' }), {
      winningGames: 1,
    })
    expect(result).toMatchObject({
      outcome: 'a',
      winner: 'A',
      gamesA: 0,
      pointsA: 0,
      walkover: true,
    })
  })

  it('does not change results of matches without walkover', () => {
    expect(getScoringRules('sets').getResult(open(), { winningGames: 1 })).toBeNull()
  })

  it('counts as entered score and clearing removes both flags', () => {
    const cleared = setWalkover(setWalkover(open(), 'a', true), undefined)
    expect(cleared).toEqual(open())
    expect(canAwardWalkover(open({ walkover: 'a' }))).toBe(false)
    expect(canAwardWalkover(open())).toBe(true)
    expect(canAwardWalkover(open({ a: '__unknown__:1:0' }))).toBe(false)
  })
})

describe('walkover in the standings', () => {
  it('counts as a win with the generated points for the winner and a loss for the loser', () => {
    const base = createEmptyTournamentSnapshot()
    const scoring: ScoringSettings = {
      ...base.scoring,
      format: { winningGames: 2, gamePoints: 21 },
    }
    const players: Participant[] = [
      { id: 'A', name: 'A' },
      { id: 'B', name: 'B' },
    ]
    const round: Round = {
      number: 1,
      phaseId: base.phases[0].id,
      format: scoring.format,
      matches: [open({ walkover: 'b' })],
    }
    const ctx = createEvaluationContext({ ...base, scoring })
    const [standingA, standingB] = calculateStandings(players, [round], ctx)
    expect(standingB).toMatchObject({ wins: 1, losses: 0, setsWon: 2, scored: 42, conceded: 0 })
    expect(standingA).toMatchObject({ wins: 0, losses: 1, setsLost: 2, scored: 0, conceded: 42 })
  })
})

describe('withdrawal walkovers', () => {
  const round = (matches: Match[], startedAt?: string): Round => ({
    number: 1,
    phaseId: 'p',
    format: { winningGames: 1 },
    matches,
    ...(startedAt ? { startedAt } : {}),
  })
  const players: Participant[] = [
    { id: 'A', name: 'A', withdrawn: true },
    { id: 'B', name: 'B' },
  ]

  it('awards open matches of every round, started or not, flagged as automatic', () => {
    const [started, planned] = applyAutoWalkovers(
      [round([open()], 'now'), round([open({ id: 'n' })])],
      players,
    )
    expect(started.matches[0]).toMatchObject({ walkover: 'b', walkoverAuto: true })
    expect(planned.matches[0]).toMatchObject({ walkover: 'b', walkoverAuto: true })
  })

  it('leaves played, drawn-lineup, dismissed, unknown-side and both-withdrawn matches alone', () => {
    const matches = [
      open({ outcome: 'a' }),
      open({ id: 'n', lineupA: ['A', 'C'], lineupB: ['B', 'D'] }),
      open({ id: 'd', walkoverDismissed: true }),
      open({ id: 'u', a: '__unknown__:1:0' }),
    ]
    const rounds = [round(matches, 'now')]
    expect(applyAutoWalkovers(rounds, players)).toBe(rounds)
    const bothGone = [{ ...players[0] }, { ...players[1], withdrawn: true }]
    const open2 = [round([open()], 'now')]
    expect(applyAutoWalkovers(open2, bothGone)).toBe(open2)
  })

  it('remembers a cleared walkover, automatic or manual', () => {
    const cleared = clearWalkover(open({ walkover: 'b', walkoverAuto: true }))
    expect(cleared).toEqual(open({ walkoverDismissed: true }))
    expect(clearWalkover(open({ walkover: 'b' }))).toEqual(open({ walkoverDismissed: true }))
    const rounds = [round([cleared], 'now')]
    expect(applyAutoWalkovers(rounds, players)).toBe(rounds)
  })

  it('takes back only automatic walkovers for the returning participant', () => {
    const automatic = open({ id: 'x', walkover: 'b', walkoverAuto: true })
    const manual = open({ id: 'y', walkover: 'b' })
    const [reverted] = revertWithdrawalWalkovers([round([automatic, manual], 'now')], 'A')
    expect(reverted.matches).toEqual([open({ id: 'x' }), manual])
  })
})
