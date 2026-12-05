import { describe, expect, it } from 'vitest'
import { getPhaseMode } from '../domain/phases/registry'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import type { PhaseModeId, Round } from '../domain/types'
import { createTournamentStore } from '../store'
import {
  addParticipants,
  deleteParticipant,
  reorderParticipants,
  shuffleParticipants,
  startFirstPhase,
  toggleParticipantWithdrawal,
} from '.'

const createStore = (mode: PhaseModeId, count = 4) => {
  const base = createEmptyTournamentSnapshot()
  const phaseMode = getPhaseMode(mode)
  const phase = { ...base.phases[0], mode, config: phaseMode?.defaultConfig() }
  const players = Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    name: `Player ${index + 1}`,
  }))
  const store = createTournamentStore({ ...base, players, phases: [phase], courtCount: 4 })
  store.dispatch(startFirstPhase())
  return store
}

const getRounds = (store: ReturnType<typeof createStore>) => store.getState().tournament.rounds
const getPlayerIds = (store: ReturnType<typeof createStore>) =>
  store.getState().tournament.players.map((player) => player.id)

const getParticipantsInRounds = (rounds: Round[]) =>
  new Set(rounds.flatMap((round) => round.matches.flatMap((match) => [match.a, match.b])))

const markFirstMatchPlayed = (store: ReturnType<typeof createStore>) => {
  const { rounds } = store.getState().tournament
  const played = rounds.map((round, index) => ({
    ...round,
    matches: round.matches.map((match, matchIndex) =>
      index === 0 && matchIndex === 0 ? { ...match, outcome: 'a' as const } : match,
    ),
  }))
  return createTournamentStore({ ...store.getState().tournament, rounds: played })
}

const modes: PhaseModeId[] = ['singleElimination', 'doubleElimination', 'roundRobin', 'placement']

describe.each(modes)('seeding changes of a generated %s phase', (mode) => {
  it('builds the structure again from the new seeding', () => {
    const store = createStore(mode)
    expect(getRounds(store).length).toBeGreaterThan(0)
    store.dispatch(reorderParticipants('p4', 'p1'))
    expect(getPlayerIds(store)).toEqual(['p4', 'p1', 'p2', 'p3'])
    const expected = createStore(mode)
    const reordered = ['p4', 'p1', 'p2', 'p3'].map((id) => ({ id, name: id }))
    const fresh = createTournamentStore({
      ...expected.getState().tournament,
      players: reordered,
      rounds: [],
    })
    fresh.dispatch(startFirstPhase())
    expect(getRounds(store)).toEqual(getRounds(fresh))
  })

  it('lets a new participant play', () => {
    const store = createStore(mode)
    store.dispatch(addParticipants(['Newcomer']))
    const added = store.getState().tournament.players.at(-1)
    expect(added?.name).toBe('Newcomer')
    expect(getParticipantsInRounds(getRounds(store)).has(added?.id ?? '')).toBe(true)
  })

  it('builds the structure again when a participant is deleted or withdraws', () => {
    const store = createStore(mode, 5)
    store.dispatch(deleteParticipant('p5'))
    expect(getPlayerIds(store)).toEqual(['p1', 'p2', 'p3', 'p4'])
    expect(getParticipantsInRounds(getRounds(store)).has('p5')).toBe(false)
    store.dispatch(toggleParticipantWithdrawal('p4'))
    expect(getParticipantsInRounds(getRounds(store)).has('p4')).toBe(false)
  })

  it('refuses seeding changes and new participants once a result exists', () => {
    const played = markFirstMatchPlayed(createStore(mode))
    const before = played.getState().tournament
    played.dispatch(reorderParticipants('p4', 'p1'))
    played.dispatch(shuffleParticipants())
    played.dispatch(addParticipants(['Newcomer']))
    expect(played.getState().tournament.players).toEqual(before.players)
    expect(played.getState().tournament.rounds).toEqual(before.rounds)
  })
})

describe('swiss', () => {
  it('still rerolls round one on reseeding and accepts new participants later', () => {
    const store = createStore('swiss')
    expect(getRounds(store)).toHaveLength(0)
    store.dispatch(addParticipants(['Newcomer']))
    expect(store.getState().tournament.players).toHaveLength(5)
    store.dispatch(reorderParticipants('p4', 'p1'))
    expect(getPlayerIds(store)).toEqual(['p4', 'p1', 'p2', 'p3', getPlayerIds(store)[4]])
  })
})
