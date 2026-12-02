import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import { createTournamentStore } from '../store'
import {
  createRound,
  drawTeams,
  reroll,
  saveTournamentSettings,
  setParticipantMembers,
  undoTeamDraw,
} from '.'

const people = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ id: `p${index + 1}`, name: `P${index + 1}` }))

const create = (mode: 'fixed' | 'drawOnce' | 'drawEachRound', count = 8) =>
  createTournamentStore({
    ...createEmptyTournamentSnapshot(),
    participantType: 'teams',
    teams: { mode, teamSize: 2 },
    players: people(count),
  })

describe('team commands', () => {
  it('draws teams, redraws and undoes until the first score', () => {
    const store = create('drawOnce')
    store.dispatch(drawTeams())
    expect(store.getState().tournament.players).toHaveLength(4)
    store.dispatch(undoTeamDraw())
    expect(
      store
        .getState()
        .tournament.players.map((player) => player.id)
        .sort(),
    ).toEqual(people(8).map((player) => player.id))
  })

  it('refuses to change the teams after a score was entered', () => {
    const store = create('drawOnce')
    store.dispatch(drawTeams())
    store.dispatch(createRound())
    store.dispatch(reroll(1))
    const state = store.getState().tournament
    const scored = {
      ...state,
      rounds: state.rounds.map((round) => ({
        ...round,
        matches: round.matches.map((match, index) =>
          index === 0 ? { ...match, sets: [{ a: '21', b: '5' }] } : match,
        ),
      })),
    }
    const locked = createTournamentStore(scored)
    locked.dispatch(undoTeamDraw())
    expect(locked.getState().tournament.players).toHaveLength(4)
  })

  it('draws the teams when the first round is planned', () => {
    const store = create('drawOnce')
    store.dispatch(createRound())
    store.dispatch(reroll(1))
    const { players, rounds } = store.getState().tournament
    expect(players.every((player) => player.members?.length === 2)).toBe(true)
    expect(rounds[0].matches).toHaveLength(2)
    expect(rounds[0].matches[0].lineupA).toBeUndefined()
  })

  it('plans lineups for every round when teams are drawn each round', () => {
    const store = create('drawEachRound')
    store.dispatch(createRound())
    store.dispatch(reroll(1))
    const { players, rounds } = store.getState().tournament
    expect(players).toHaveLength(8)
    expect(rounds[0].matches).toHaveLength(2)
    expect(rounds[0].matches[0].a).toBe('__team__:1:0')
    expect(rounds[0].matches[0].lineupA).toHaveLength(2)
  })

  it('stores the members of a fixed team and clears them again', () => {
    const store = create('fixed', 2)
    store.dispatch(setParticipantMembers('p1', [{ id: 'm1', name: 'Anna' }]))
    expect(store.getState().tournament.players[0].members).toEqual([{ id: 'm1', name: 'Anna' }])
    store.dispatch(setParticipantMembers('p1', []))
    expect(store.getState().tournament.players[0].members).toBeUndefined()
  })

  it('falls back to draw once when saving draw-every-round with a non-Swiss phase', () => {
    const store = create('drawEachRound')
    const settings = store.getState().tournament
    store.dispatch(
      saveTournamentSettings({
        ...settings,
        phases: [
          {
            ...settings.phases[0],
            mode: 'roundRobin',
            config: { groupCount: 1, legs: 1, seeding: 'snake' },
          },
        ],
      }),
    )
    expect(store.getState().tournament.teams.mode).toBe('drawOnce')
  })
})
