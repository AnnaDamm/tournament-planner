import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import type { Match, Round, TournamentSnapshot } from '../domain/types'
import { createTournamentStore } from '../store'
import { makePlayers } from '../test/fixtures'
import { twoPhaseSnapshot } from '../test/phases'
import { deleteRound, startFirstPhase } from '.'

const startedAt = '2026-01-01T10:00:00.000Z'
const players = makePlayers(4).map(({ id, name }) => ({ id, name }))

const makeRound = (
  number: number,
  pairs: string[][],
  extra: Partial<Match> = {},
  phaseId = 'phase-1',
): Round => ({
  number,
  phaseId,
  format: { winningGames: 1 },
  matches: pairs.map(([a, b], index) => ({
    id: `m${number}${index}`,
    a,
    b,
    scoreA: '',
    scoreB: '',
    ...extra,
  })),
})

const swissStore = (rounds: Round[]) =>
  createTournamentStore({
    ...createEmptyTournamentSnapshot(),
    courtCount: 1,
    players,
    rounds,
  })

const threeRounds = () => [
  {
    ...makeRound(1, [
      ['p1', 'p2'],
      ['p3', 'p4'],
    ]),
    startedAt,
  },
  makeRound(2, [
    ['p1', 'p3'],
    ['p2', 'p4'],
  ]),
  makeRound(3, [
    ['p1', 'p4'],
    ['p2', 'p3'],
  ]),
]

const summary = (store: ReturnType<typeof swissStore>) =>
  store.getState().tournament.rounds.map((round) => [round.number, round.matches[0]?.id])

describe('deleteRound', () => {
  it('removes the round and renumbers the later ones without gaps', () => {
    const store = swissStore(threeRounds())
    store.dispatch(deleteRound(2))
    expect(summary(store)).toEqual([
      [1, 'm10'],
      [2, 'm30'],
    ])
  })

  it('keeps the earlier rounds untouched, including their start time', () => {
    const store = swissStore(threeRounds())
    store.dispatch(deleteRound(3))
    const [first] = store.getState().tournament.rounds
    expect(first.startedAt).toBe(startedAt)
    expect(first.matches.map((match) => match.id)).toEqual(['m10', 'm11'])
  })

  it('removes the first round and moves the others up; they do not start by themselves', () => {
    const store = swissStore(threeRounds())
    store.dispatch(deleteRound(1))
    const rounds = store.getState().tournament.rounds
    expect(rounds.map((round) => [round.number, round.matches[0].id])).toEqual([
      [1, 'm20'],
      [2, 'm30'],
    ])
    expect(rounds.every((round) => round.startedAt === undefined)).toBe(true)
  })

  it('removes the only round', () => {
    const store = swissStore([makeRound(1, [['p1', 'p2']])])
    store.dispatch(deleteRound(1))
    expect(store.getState().tournament.rounds).toEqual([])
  })

  it('changes nothing for a round number that does not exist', () => {
    const store = swissStore(threeRounds())
    const before = store.getState().tournament.rounds
    store.dispatch(deleteRound(7))
    expect(summary(store)).toEqual(before.map((round) => [round.number, round.matches[0].id]))
  })

  it('leaves players, phases and settings alone', () => {
    const store = swissStore(threeRounds())
    const before = store.getState().tournament
    store.dispatch(deleteRound(2))
    const after = store.getState().tournament
    expect(after.players).toEqual(before.players)
    expect(after.phases).toEqual(before.phases)
    expect(after.courtCount).toBe(before.courtCount)
  })

  it('keeps the rounds of other phases and the phase state when a later phase round goes', () => {
    const snapshot = twoPhaseSnapshot()
    const phases = snapshot.phases.map((phase, index) =>
      index === 1 ? { ...phase, entrants: ['p1', 'p3'], startedAt } : phase,
    )
    const store = createTournamentStore({
      ...snapshot,
      phases,
      rounds: [...snapshot.rounds, makeRound(2, [['p1', 'p3']], {}, 'phase-2')],
    })
    store.dispatch(deleteRound(2))
    const state = store.getState().tournament
    expect(state.rounds.map((round) => [round.number, round.phaseId])).toEqual([[1, 'phase-1']])
    expect(state.phases).toEqual(phases)
  })

  describe('rounds with entered results (the guard lives only in the UI today)', () => {
    const scored: Array<[string, Partial<Match>]> = [
      ['a score', { scoreA: '21', scoreB: '5' }],
      ['sets', { sets: [{ a: '21', b: '5' }] }],
      ['an outcome', { outcome: 'a' }],
    ]

    // Current behaviour: the command deletes unconditionally; RoundActions only hides the button.
    it.each(scored)('currently deletes a round that has %s', (_name, extra) => {
      const store = swissStore([makeRound(1, [['p1', 'p2']], extra), makeRound(2, [['p3', 'p4']])])
      store.dispatch(deleteRound(1))
      expect(summary(store)).toEqual([[1, 'm20']])
    })

    // Desired behaviour (#119): the command itself refuses to delete a round with results.
    it.fails.each(scored)('should refuse to delete a round that has %s (#119)', (_name, extra) => {
      const store = swissStore([makeRound(1, [['p1', 'p2']], extra), makeRound(2, [['p3', 'p4']])])
      store.dispatch(deleteRound(1))
      expect(summary(store)).toEqual([
        [1, 'm10'],
        [2, 'm20'],
      ])
    })
  })

  describe('knockout rounds (manual deletion is not offered in the UI)', () => {
    const bracketStore = () => {
      const base = createEmptyTournamentSnapshot()
      const snapshot: TournamentSnapshot = {
        ...base,
        courtCount: 2,
        players,
        phases: [
          {
            ...base.phases[0],
            mode: 'singleElimination',
            config: { seeding: 'standard', thirdPlaceMatch: false, formatByRoundFromEnd: [] },
            format: { winningGames: 1 },
          },
        ],
      }
      const store = createTournamentStore(snapshot)
      store.dispatch(startFirstPhase())
      return store
    }

    it('currently deletes bracket rounds like any other round', () => {
      const store = bracketStore()
      expect(store.getState().tournament.rounds).toHaveLength(2)
      store.dispatch(deleteRound(2))
      expect(store.getState().tournament.rounds).toHaveLength(1)
    })

    it.fails('should keep the bracket intact (#119)', () => {
      const store = bracketStore()
      store.dispatch(deleteRound(2))
      expect(store.getState().tournament.rounds).toHaveLength(2)
    })
  })
})
