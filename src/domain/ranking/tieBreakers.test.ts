import { describe, expect, it } from 'vitest'
import { createEvaluationContext } from '../evaluation'
import { createRoundPlan } from '../phases/swiss/pairing'
import { createEmptyTournamentSnapshot } from '../snapshot'
import type { Match, Participant, Round } from '../types'
import { DEFAULT_TIE_BREAKERS } from './registry'
import { getRankingParticipants, rankParticipants } from './rank'
import type { TieBreakerId } from './types'
import { trimExtremes } from './medianBuchholz'

const names = ['A', 'B', 'C', 'D', 'E', 'F']
const players: Participant[] = names.map((name) => ({ id: name, name }))
const base = createEmptyTournamentSnapshot()
const phaseId = base.phases[0].id

const ctxFor = (tieBreakers: TieBreakerId[]) => createEvaluationContext({ ...base, tieBreakers })

/** The first side wins 2:0. */
const win = (id: string, a: string, b: string): Match => ({
  id,
  a,
  b,
  scoreA: '',
  scoreB: '',
  sets: [
    { a: '21', b: '10' },
    { a: '21', b: '12' },
  ],
})

const round = (
  number: number,
  pairs: Array<[string, string]>,
  extra: Partial<Round> = {},
): Round => ({
  number,
  phaseId,
  format: { winningGames: 2 },
  startedAt: '2026-01-01T10:00:00.000Z',
  matches: pairs.map(([a, b], index) => win(`r${number}-${index}`, a, b)),
  ...extra,
})

// Hand-computed: match points A3 B1 C2 D1 E2 F0.
const rounds = [
  round(1, [
    ['A', 'B'],
    ['C', 'D'],
    ['E', 'F'],
  ]),
  round(2, [
    ['A', 'C'],
    ['E', 'B'],
    ['D', 'F'],
  ]),
  round(3, [
    ['A', 'E'],
    ['C', 'F'],
    ['B', 'D'],
  ]),
]

const values = (id: TieBreakerId, list: Round[] = rounds, players_ = players) =>
  Object.fromEntries(
    getRankingParticipants(players_, list, ctxFor([id])).map((item) => [
      item.id,
      item.tieBreakValues[0],
    ]),
  )

describe('rating tie-breaker', () => {
  const rated = players.map((item, index) => ({
    ...item,
    rating: [1500, 1800, 1500, 1200, 1500, 2000][index],
  }))
  const orderWith = (direction: 'higherBetter' | 'lowerBetter', list: Participant[]) =>
    rankParticipants(list, [], {
      ...createEvaluationContext({ ...base, tieBreakers: ['rating'], ratingDirection: direction }),
    }).map((item) => item.id)

  it('ranks the higher rating first by default', () => {
    expect(orderWith('higherBetter', rated)).toEqual(['F', 'B', 'A', 'C', 'E', 'D'])
  })

  it('ranks the lower rating first when lower is better', () => {
    expect(orderWith('lowerBetter', rated)).toEqual(['D', 'A', 'C', 'E', 'B', 'F'])
  })

  it('ranks unrated participants last and then by name', () => {
    const partly = rated.map((item) =>
      ['B', 'D'].includes(item.id) ? players[names.indexOf(item.id)] : item,
    )
    expect(orderWith('higherBetter', partly)).toEqual(['F', 'A', 'C', 'E', 'B', 'D'])
    expect(orderWith('lowerBetter', partly)).toEqual(['A', 'C', 'E', 'F', 'B', 'D'])
  })

  it('only decides between equal match points', () => {
    const ranking = rankParticipants(rated, rounds, ctxFor(['rating'])).map((item) => item.id)
    // A has the most match points although F has the best rating.
    expect(ranking[0]).toBe('A')
  })
})

describe('tie-breakers', () => {
  it('computes the Buchholz as the sum of the opponents match points', () => {
    expect(values('buchholz')).toEqual({ A: 5, B: 6, C: 4, D: 3, E: 4, F: 5 })
  })

  it('computes the median Buchholz without the best and the worst opponent', () => {
    expect(values('medianBuchholz')).toEqual({ A: 2, B: 2, C: 1, D: 1, E: 1, F: 2 })
    expect(trimExtremes([1, 5])).toEqual([1, 5])
    expect(trimExtremes([4, 1, 3, 2])).toEqual([2, 3])
  })

  it("computes the opponents' performance with a 33 % floor", () => {
    const result = values('opponentPerformance')
    const expected = { A: 5 / 9, B: 2 / 3, C: 5 / 9, D: 4 / 9, E: 5 / 9, F: 5 / 9 }
    Object.entries(expected).forEach(([id, value]) => expect(result[id]).toBeCloseTo(value, 5))
  })

  it('counts a bye as an opponent with 0 points for Buchholz and ignores it for OMW%', () => {
    const three = players.slice(0, 3)
    const list = [
      round(1, [['A', 'B']], { bye: 'C' }),
      round(2, [['A', 'C']], { bye: 'B' }),
      round(3, []),
    ]
    // A has 2 points, C has the bye win (1 point) and lost to A.
    expect(values('buchholz', list, three)).toMatchObject({ A: 1 + 1, C: 0 + 2 })
    expect(values('opponentPerformance', list, three).C).toBeCloseTo(1, 5)
  })

  it('has no opponents before the first result', () => {
    expect(values('buchholz', [])).toEqual({ A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 })
    expect(values('opponentPerformance', [])).toEqual({ A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 })
  })

  it('ranks like before with the default list and re-sorts with a configured one', () => {
    const order = (list: TieBreakerId[]) =>
      rankParticipants(players, rounds, ctxFor(list)).map((item) => item.id)
    expect(order(DEFAULT_TIE_BREAKERS)).toEqual(['A', 'E', 'C', 'D', 'B', 'F'])
    expect(order(['buchholz', ...DEFAULT_TIE_BREAKERS])).toEqual(['A', 'E', 'C', 'B', 'D', 'F'])
    expect(order(['opponentPerformance', 'buchholz'])).toEqual(['A', 'C', 'E', 'B', 'D', 'F'])
  })

  it('lets the swiss pairing follow the configured tie-breakers', () => {
    const plan = (list: TieBreakerId[]) =>
      createRoundPlan(
        players,
        rounds,
        { roundNumber: 4, isFirstRound: false },
        undefined,
        ctxFor(list),
      )
    // The planned matches are listed in ranking order, which the tie-breakers decide.
    const order = (list: TieBreakerId[]) => plan(list).matches.map((item) => item.a)
    expect(order(DEFAULT_TIE_BREAKERS)).toEqual(['A', 'E', 'B'])
    expect(order(['buchholz'])).toEqual(['A', 'C', 'B'])
  })

  it('rates withdrawn opponents like everyone else while they take part in the ranking', () => {
    const withdrawn = players.map((item) => (item.id === 'E' ? { ...item, withdrawn: true } : item))
    expect(values('buchholz', rounds, withdrawn)).toEqual(values('buchholz'))
    // Left out of the evaluated participants, their matches are ignored for everybody.
    const without = values(
      'buchholz',
      rounds,
      players.filter((item) => item.id !== 'E'),
    )
    expect(without.A).toBe(3) // B (1) + C (2); the match against E no longer counts
    expect(without.E).toBeUndefined()
  })

  it('computes game difference, point difference and number of wins', () => {
    // Every match is won 2:0 in games and 42:22 in points, so a net win is worth 2 games / 20 points.
    expect(values('gameDifference')).toEqual({ A: 6, B: -2, C: 2, D: -2, E: 2, F: -6 })
    expect(values('pointDifference')).toEqual({ A: 60, B: -20, C: 20, D: -20, E: 20, F: -60 })
    expect(values('wins')).toEqual({ A: 3, B: 1, C: 2, D: 1, E: 2, F: 0 })
  })

  it('computes Sonneborn-Berger from the match points of defeated opponents', () => {
    // Match points: A3 B1 C2 D1 E2 F0. A beat B, C, E (1 + 2 + 2); E beat F and B (0 + 1).
    expect(values('sonnebornBerger')).toEqual({ A: 5, B: 1, C: 1, D: 0, E: 1, F: 0 })
  })

  it('adds nothing to Sonneborn-Berger for a bye', () => {
    const list = [round(1, [['A', 'B']], { bye: 'C' }), round(2, [])]
    expect(values('sonnebornBerger', list, players.slice(0, 3))).toEqual({ A: 0, B: 0, C: 0 })
  })
})

describe('head-to-head', () => {
  // A, B and C end with 2 points each; inside the group C beat A and B, and A beat B.
  const threeWayTieRounds = [
    round(1, [
      ['C', 'A'],
      ['B', 'D'],
    ]),
    round(2, [
      ['C', 'B'],
      ['A', 'D'],
    ]),
    round(3, [
      ['A', 'B'],
      ['B', 'E'],
    ]),
  ]

  const order = (list: Round[], tieBreakerIds: TieBreakerId[]) =>
    rankParticipants(players, list, ctxFor(tieBreakerIds)).map((item) => item.id)

  it('separates a two-way tie by the direct match', () => {
    // A and B both have 2 points; B beat A, although the name would put A first.
    const list = [
      round(1, [['B', 'A']]),
      round(2, [['A', 'C']]),
      round(3, [
        ['A', 'D'],
        ['B', 'C'],
      ]),
    ]
    expect(order(list, []).slice(0, 2)).toEqual(['A', 'B'])
    expect(order(list, ['headToHead']).slice(0, 2)).toEqual(['B', 'A'])
  })

  it('ranks a three-way tie by the mini-table of the whole group', () => {
    // A, B and C have 2 points each. Inside the group C beat A and B, and A beat B.
    const list = threeWayTieRounds
    expect(order(list, []).slice(0, 3)).toEqual(['A', 'B', 'C'])
    expect(order(list, ['headToHead']).slice(0, 3)).toEqual(['C', 'A', 'B'])
  })

  it('ignores matches against participants outside the tied group', () => {
    const list = threeWayTieRounds
    const group = getRankingParticipants(players, list, ctxFor(['headToHead']))
    const headToHeadValues = Object.fromEntries(
      group.map((item) => [item.id, item.tieBreakValues[0]]),
    )
    // The mini-table of A, B, C counts 2 wins for C, 1 for A and 0 for B; D, E and F are single.
    expect(headToHeadValues).toMatchObject({ A: 1, B: 0, C: 2 })
  })

  it('leaves a circular tie to the next criterion', () => {
    const circle = [round(1, [['A', 'B']]), round(2, [['B', 'C']]), round(3, [['C', 'A']])]
    expect(order(circle, ['headToHead']).slice(0, 3)).toEqual(['A', 'B', 'C'])
  })
})
