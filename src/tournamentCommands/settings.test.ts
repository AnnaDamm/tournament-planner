import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import type { Phase, TournamentSnapshot } from '../domain/types'
import { createTournamentStore } from '../store'
import { pickTournamentSettings } from '../domain/settings'
import { makePlayers } from '../test/fixtures'
import {
  applySettingsToSnapshot,
  saveTournamentSettings,
  startFirstPhase,
  updateRoundMatch,
} from '.'

const players = makePlayers(4).map(({ id, name }) => ({ id, name }))

const bracketPhase = (base: TournamentSnapshot): Phase => ({
  ...base.phases[0],
  mode: 'singleElimination',
  config: { seeding: 'standard', thirdPlaceMatch: false, formatByRoundFromEnd: [] },
})

const roundRobinPhase = (base: TournamentSnapshot): Phase => ({
  ...base.phases[0],
  mode: 'roundRobin',
  config: { groupCount: 1, legs: 1, seeding: 'snake' },
})

const startedStore = (makePhase: (base: TournamentSnapshot) => Phase) => {
  const base = createEmptyTournamentSnapshot()
  const store = createTournamentStore({
    ...base,
    courtCount: 2,
    players,
    phases: [makePhase(base)],
  })
  store.dispatch(startFirstPhase())
  return store
}

const switchToBadminton = (store: ReturnType<typeof startedStore>) => {
  const state = store.getState().tournament
  store.dispatch(
    saveTournamentSettings({
      ...state,
      scoring: {
        sport: 'badminton',
        format: { winningGames: 2, gamePoints: 21 },
        matchPoints: { win: 1, draw: 0.5, loss: 0 },
      },
    }),
  )
  return store.getState().tournament
}

describe.each([
  ['knockout', bracketPhase],
  ['groups', roundRobinPhase],
])('sport change with a generated %s phase', (_name, makePhase) => {
  it('rebuilds the rounds with the formats of the new sport while no result exists', () => {
    const store = startedStore(makePhase)
    const before = store.getState().tournament
    expect(before.rounds.length).toBeGreaterThan(0)
    expect(before.rounds[0].format.winningGames).toBe(1)
    const after = switchToBadminton(store)
    expect(after.scoring.sport).toBe('badminton')
    expect(after.rounds).toHaveLength(before.rounds.length)
    for (const round of after.rounds) {
      expect(round.format.winningGames).toBe(2)
    }
  })

  it('stays locked after a result was entered', () => {
    const store = startedStore(makePhase)
    const [round] = store.getState().tournament.rounds
    const [match] = round.matches
    store.dispatch(updateRoundMatch(0, { ...match, sets: [{ a: '21', b: '5' }] }))
    const before = store.getState().tournament
    const after = switchToBadminton(store)
    expect(after.scoring.sport).toBe(before.scoring.sport)
    expect(after.rounds.map((item) => item.format)).toEqual(
      before.rounds.map((item) => item.format),
    )
  })
})

describe('applySettingsToSnapshot on a snapshot that is not in the store', () => {
  it('applies the settings and gives the same result as the command', () => {
    const store = startedStore(roundRobinPhase)
    const snapshot = store.getState().tournament
    const settings = { ...snapshot, tournamentName: 'Renamed', courtCount: 1 }
    const applied = applySettingsToSnapshot(snapshot, settings)
    store.dispatch(saveTournamentSettings(settings))
    expect(applied).toEqual(store.getState().tournament)
    expect(applied.tournamentName).toBe('Renamed')
    expect(applied.id).toBe(snapshot.id)
  })

  it('keeps the locked sport of a tournament with results', () => {
    const store = startedStore(roundRobinPhase)
    const [match] = store.getState().tournament.rounds[0].matches
    store.dispatch(updateRoundMatch(0, { ...match, sets: [{ a: '21', b: '5' }] }))
    const snapshot = store.getState().tournament
    const { sport } = snapshot.scoring
    const badminton = {
      ...snapshot.scoring,
      sport: 'badminton' as const,
      format: { winningGames: 2, gamePoints: 21 },
    }
    const applied = applySettingsToSnapshot(snapshot, { ...snapshot, scoring: badminton })
    expect(applied.scoring.sport).toBe(sport)
    expect(applied.rounds).toEqual(snapshot.rounds)
  })
  it('rebuilds a generated bracket for a new sport on an unlocked stored tournament', () => {
    const snapshot = startedStore(bracketPhase).getState().tournament
    expect(snapshot.rounds[0].format.winningGames).toBe(1)
    const settings = pickTournamentSettings(snapshot)
    const badminton = {
      sport: 'badminton' as const,
      format: { winningGames: 2, gamePoints: 21 },
      matchPoints: { win: 1, draw: 0.5, loss: 0 },
    }
    const applied = applySettingsToSnapshot(snapshot, { ...settings, scoring: badminton })
    expect(applied.scoring.sport).toBe('badminton')
    expect(applied.rounds).toHaveLength(snapshot.rounds.length)
    for (const round of applied.rounds) {
      expect(round.format.winningGames).toBe(2)
    }
  })

  it('does not change the snapshot it was given', () => {
    const snapshot = startedStore(bracketPhase).getState().tournament
    const copy = structuredClone(snapshot)
    applySettingsToSnapshot(snapshot, { ...snapshot, tournamentName: 'Other' })
    expect(snapshot).toEqual(copy)
  })
})
