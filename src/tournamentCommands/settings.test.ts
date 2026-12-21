import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import type { Phase, TournamentSnapshot } from '../domain/types'
import { createTournamentStore } from '../store'
import { pickTournamentSettings } from '../domain/settings'
import { makePlayers } from '../test/fixtures'
import { keepStoredPhases } from '../pages/settings/mergeSettingsDraft'
import {
  applySettingsToSnapshot,
  savePhases,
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
        format: { winningGames: 2, gamePoints: 15 },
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
      format: { winningGames: 2, gamePoints: 15 },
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
      format: { winningGames: 2, gamePoints: 15 },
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

describe('savePhases', () => {
  it('changes only the phases and keeps the other settings', () => {
    const store = createTournamentStore({ ...createEmptyTournamentSnapshot(), courtCount: 3 })
    const before = store.getState().tournament
    const added: Phase = { ...before.phases[0], id: 'second', mode: 'singleElimination' }

    store.dispatch(savePhases([...before.phases, added]))

    const after = store.getState().tournament
    expect(after.phases.map((phase) => phase.id)).toEqual([before.phases[0].id, 'second'])
    expect(after.courtCount).toBe(3)
    expect(pickTournamentSettings({ ...after, phases: before.phases })).toEqual(
      pickTournamentSettings(before),
    )
  })

  it('keeps a started phase as stored and does not drop it', () => {
    const store = startedStore(bracketPhase)
    const before = store.getState().tournament

    store.dispatch(savePhases([{ ...before.phases[0], mode: 'roundRobin', name: 'Changed' }]))

    expect(store.getState().tournament.phases).toEqual(before.phases)
    expect(store.getState().tournament.rounds).toEqual(before.rounds)
  })

  it('saving the other settings keeps the stored phases', () => {
    const base = createEmptyTournamentSnapshot()
    const store = createTournamentStore({
      ...base,
      phases: [base.phases[0], { ...base.phases[0], id: 'second', mode: 'singleElimination' }],
    })
    const stored = store.getState().tournament
    // A draft of the settings page that does not know the second phase.
    const draft = { ...pickTournamentSettings(stored), courtCount: 1, phases: [stored.phases[0]] }

    store.dispatch(saveTournamentSettings(keepStoredPhases(draft, pickTournamentSettings(stored))))

    expect(store.getState().tournament.phases).toEqual(stored.phases)
    expect(store.getState().tournament.courtCount).toBe(1)
  })
})
