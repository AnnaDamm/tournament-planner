import { describe, expect, it } from 'vitest'
import { getPhaseMode } from '../domain/phases/registry'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import type { PhaseModeId } from '../domain/types'
import { createTournamentStore } from '../store'
import {
  createRound,
  reroll,
  saveTournamentSettings,
  startFirstPhase,
  startRound,
  toggleParticipantWithdrawal,
  updateRoundMatch,
} from '.'

const createStore = (mode: PhaseModeId, count: number, courtCount = 4) => {
  const base = createEmptyTournamentSnapshot()
  const phase = { ...base.phases[0], mode, config: getPhaseMode(mode)?.defaultConfig() }
  const players = Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    name: `Player ${index + 1}`,
  }))
  return createTournamentStore({ ...base, players, phases: [phase], courtCount })
}

type TestStore = ReturnType<typeof createStore>
const getRounds = (store: TestStore) => store.getState().tournament.rounds
const findMatch = (store: TestStore, id: string) =>
  getRounds(store)
    .flatMap((round) => round.matches)
    .find((match) => match.a === id || match.b === id)

const createStartedSwiss = () => {
  const store = createStore('swiss', 4)
  store.dispatch(createRound())
  store.dispatch(reroll(1))
  store.dispatch(startRound(1))
  return store
}

describe('walkover on withdrawal', () => {
  it('awards the open match to the opponent and takes it back on undo', () => {
    const store = createStartedSwiss()
    const match = findMatch(store, 'p1')
    expect(match).toBeDefined()
    store.dispatch(toggleParticipantWithdrawal('p1'))
    const awarded = findMatch(store, 'p1')
    expect(awarded?.walkover).toBe(awarded?.a === 'p1' ? 'b' : 'a')
    expect(awarded?.walkoverAuto).toBe(true)
    expect(store.getState().tournament.players.find((p) => p.id === 'p1')?.withdrawn).toBe(true)

    store.dispatch(toggleParticipantWithdrawal('p1'))
    const restored = findMatch(store, 'p1')
    expect(restored?.walkover).toBeUndefined()
    expect(restored?.walkoverAuto).toBeUndefined()
  })

  it('keeps a walkover that was edited manually after the withdrawal', () => {
    const store = createStartedSwiss()
    store.dispatch(toggleParticipantWithdrawal('p1'))
    const awarded = findMatch(store, 'p1')
    if (!awarded) {
      throw new Error('match missing')
    }
    const { walkoverAuto: _auto, ...manual } = awarded
    store.dispatch(updateRoundMatch(0, manual))
    store.dispatch(toggleParticipantWithdrawal('p1'))
    expect(findMatch(store, 'p1')?.walkover).toBe(awarded.walkover)
  })

  it('does nothing when the setting is off', () => {
    const store = createStartedSwiss()
    const settings = { ...store.getState().tournament, autoWalkoverOnWithdrawal: false }
    store.dispatch(saveTournamentSettings(settings))
    store.dispatch(toggleParticipantWithdrawal('p1'))
    expect(findMatch(store, 'p1')?.walkover).toBeUndefined()
  })

  it('does not touch matches that already have a result', () => {
    const store = createStartedSwiss()
    const match = findMatch(store, 'p1')
    if (!match) {
      throw new Error('match missing')
    }
    store.dispatch(updateRoundMatch(0, { ...match, outcome: 'a' }))
    store.dispatch(toggleParticipantWithdrawal('p1'))
    expect(findMatch(store, 'p1')?.walkover).toBeUndefined()
  })
})

describe('walkover in a bracket', () => {
  it('advances the opponent of a withdrawn participant', () => {
    const store = createStore('singleElimination', 4)
    store.dispatch(startFirstPhase())
    store.dispatch(startRound(1))
    store.dispatch(toggleParticipantWithdrawal('p4'))
    const rounds = getRounds(store)
    const semifinal = rounds[0].matches.find((match) => match.a === 'p4' || match.b === 'p4')
    expect(semifinal?.walkover).toBe(semifinal?.a === 'p4' ? 'b' : 'a')
    const finalists = [rounds[1].matches[0].a, rounds[1].matches[0].b]
    expect(finalists).toContain('p1')
    expect(finalists).not.toContain('p4')
  })

  it('takes the advancement back when the withdrawal is undone', () => {
    const store = createStore('singleElimination', 4)
    store.dispatch(startFirstPhase())
    store.dispatch(startRound(1))
    store.dispatch(toggleParticipantWithdrawal('p4'))
    store.dispatch(toggleParticipantWithdrawal('p4'))
    const finalists = [getRounds(store)[1].matches[0].a, getRounds(store)[1].matches[0].b]
    expect(finalists.every((id) => id.startsWith('__unknown__'))).toBe(true)
  })
})
