import { describe, expect, it } from 'vitest'
import { getPhaseMode } from '../domain/phases/registry'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import { createTournamentStore } from '../store'
import { addParticipantEntries, startFirstPhase } from '.'

const entries = [
  { name: 'North Stars', members: ['Anna', 'Ben'] },
  { name: 'River', members: [] },
]

describe('addParticipantEntries', () => {
  it('adds the entries in order', () => {
    const store = createTournamentStore(createEmptyTournamentSnapshot())
    store.dispatch(addParticipantEntries(entries))
    expect(store.getState().tournament.players.map((player) => player.name)).toEqual([
      'North Stars',
      'River',
    ])
  })

  it('keeps the members of teams only', () => {
    const base = createEmptyTournamentSnapshot()
    const teams = createTournamentStore({ ...base, participantType: 'teams' })
    teams.dispatch(addParticipantEntries(entries))
    const [first, second] = teams.getState().tournament.players
    expect(first.members?.map((member) => member.name)).toEqual(['Anna', 'Ben'])
    expect(second.members).toBeUndefined()

    const singles = createTournamentStore(base)
    singles.dispatch(addParticipantEntries(entries))
    expect(singles.getState().tournament.players[0].members).toBeUndefined()
  })

  it('adds nothing for an empty list', () => {
    const store = createTournamentStore(createEmptyTournamentSnapshot())
    store.dispatch(addParticipantEntries([]))
    expect(store.getState().tournament.players).toEqual([])
  })

  it('respects the lock of a running generated bracket', () => {
    const base = createEmptyTournamentSnapshot()
    const mode = 'singleElimination' as const
    const phase = { ...base.phases[0], mode, config: getPhaseMode(mode)?.defaultConfig() }
    const players = [1, 2, 3, 4].map((number) => ({ id: `p${number}`, name: `P${number}` }))
    const store = createTournamentStore({ ...base, players, phases: [phase], courtCount: 4 })
    store.dispatch(startFirstPhase())
    const { rounds } = store.getState().tournament
    const played = rounds.map((round, index) => ({
      ...round,
      matches: round.matches.map((match, matchIndex) =>
        index === 0 && matchIndex === 0 ? { ...match, outcome: 'a' as const } : match,
      ),
    }))
    const locked = createTournamentStore({ ...store.getState().tournament, rounds: played })
    locked.dispatch(addParticipantEntries(entries))
    expect(locked.getState().tournament.players).toHaveLength(4)
  })
})
