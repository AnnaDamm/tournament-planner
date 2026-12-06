import { describe, expect, it, vi } from 'vitest'
import { getCheckInCounts, getCheckInStartPlan } from '../domain/checkIn'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import type { Phase, Round, TournamentSnapshot } from '../domain/types'
import { createTournamentStore } from '../store'
import { undoLastChange } from '../undoHistory'
import {
  checkInAllParticipants,
  createRound,
  renameParticipant,
  reroll,
  resetCheckIn,
  startAfterCheckInWithdrawals,
  startFirstPhase,
  startRound,
  startScheduledRound,
  startUnlessCheckInIncomplete,
  toggleParticipantCheckIn,
} from '.'

const createSnapshot = (count: number, bracket = false): TournamentSnapshot => {
  const base = createEmptyTournamentSnapshot()
  const phases: Phase[] = bracket
    ? [
        {
          ...base.phases[0],
          mode: 'singleElimination',
          config: { seeding: 'standard', thirdPlaceMatch: false, formatByRoundFromEnd: [] },
        },
      ]
    : base.phases
  return {
    ...base,
    phases,
    checkInBeforeStart: true,
    courtCount: 4,
    players: Array.from({ length: count }, (_, index) => ({
      id: `p${index + 1}`,
      name: `Player ${index + 1}`,
    })),
  }
}

const createStore = (count: number, bracket = false) =>
  createTournamentStore(createSnapshot(count, bracket))

const getWithdrawnIds = (store: ReturnType<typeof createStore>) =>
  store
    .getState()
    .tournament.players.filter((player) => player.withdrawn)
    .map((player) => player.id)

const getPlayingIds = (rounds: Round[]) =>
  new Set(rounds.flatMap((round) => round.matches.flatMap((match) => [match.a, match.b])))

describe('checking in', () => {
  it('toggles one participant, checks in everyone and resets', () => {
    const store = createStore(4)
    store.dispatch(toggleParticipantCheckIn('p1'))
    expect(getCheckInCounts(store.getState().tournament.players)).toEqual({
      checkedIn: 1,
      total: 4,
    })
    store.dispatch(toggleParticipantCheckIn('p1'))
    expect(getCheckInCounts(store.getState().tournament.players).checkedIn).toBe(0)
    store.dispatch(checkInAllParticipants())
    expect(getCheckInCounts(store.getState().tournament.players).checkedIn).toBe(4)
    store.dispatch(resetCheckIn())
    expect(getCheckInCounts(store.getState().tournament.players).checkedIn).toBe(0)
  })

  it('does nothing while the setting is off', () => {
    const store = createTournamentStore({ ...createSnapshot(3), checkInBeforeStart: false })
    store.dispatch(toggleParticipantCheckIn('p1'))
    store.dispatch(checkInAllParticipants())
    expect(getCheckInCounts(store.getState().tournament.players).checkedIn).toBe(0)
  })

  it('is closed once a round started', () => {
    const store = createStore(4)
    store.dispatch(createRound())
    store.dispatch(reroll(1))
    store.dispatch(startRound(1))
    store.dispatch(toggleParticipantCheckIn('p1'))
    expect(store.getState().tournament.players[0].checkedIn).toBeUndefined()
  })

  it('ignores withdrawn participants in the counter', () => {
    const players = [
      { id: 'a', name: 'A', checkedIn: true },
      { id: 'b', name: 'B', withdrawn: true },
      { id: 'c', name: 'C' },
    ]
    expect(getCheckInCounts(players)).toEqual({ checkedIn: 1, total: 2 })
  })
})

describe('starting with check-in', () => {
  it('asks instead of starting while someone is not checked in', () => {
    const store = createStore(4, true)
    store.dispatch(checkInAllParticipants())
    store.dispatch(toggleParticipantCheckIn('p4'))
    const ask = vi.fn()
    store.dispatch(startUnlessCheckInIncomplete(startFirstPhase(), ask))
    expect(ask).toHaveBeenCalledWith(['p4'])
    expect(store.getState().tournament.rounds).toHaveLength(0)
  })

  it('starts right away when everyone is checked in', () => {
    const store = createStore(4, true)
    store.dispatch(checkInAllParticipants())
    const ask = vi.fn()
    store.dispatch(startUnlessCheckInIncomplete(startFirstPhase(), ask))
    expect(ask).not.toHaveBeenCalled()
    expect(store.getState().tournament.rounds.length).toBeGreaterThan(0)
  })

  it('withdraws participants who are not checked in before building a bracket', () => {
    const store = createStore(4, true)
    store.dispatch(toggleParticipantCheckIn('p1'))
    store.dispatch(toggleParticipantCheckIn('p2'))
    store.dispatch(toggleParticipantCheckIn('p3'))
    store.dispatch(startAfterCheckInWithdrawals(startFirstPhase()))
    expect(getWithdrawnIds(store)).toEqual(['p4'])
    expect(getPlayingIds(store.getState().tournament.rounds).has('p4')).toBe(false)
  })

  it('rebuilds an existing unstarted bracket without them', () => {
    const store = createStore(4, true)
    store.dispatch(startFirstPhase())
    expect(getPlayingIds(store.getState().tournament.rounds).has('p4')).toBe(true)
    store.dispatch(toggleParticipantCheckIn('p1'))
    store.dispatch(toggleParticipantCheckIn('p2'))
    store.dispatch(toggleParticipantCheckIn('p3'))
    store.dispatch(startAfterCheckInWithdrawals(startRound(1)))
    const { rounds } = store.getState().tournament
    expect(getPlayingIds(rounds).has('p4')).toBe(false)
    expect(rounds[0].startedAt).toBeDefined()
  })

  it('pairs a planned Swiss round again without the withdrawn participants', () => {
    const store = createStore(4)
    store.dispatch(createRound())
    store.dispatch(reroll(1))
    store.dispatch(toggleParticipantCheckIn('p1'))
    store.dispatch(toggleParticipantCheckIn('p2'))
    store.dispatch(startAfterCheckInWithdrawals(startRound(1)))
    expect(getWithdrawnIds(store)).toEqual(['p3', 'p4'])
    const { rounds } = store.getState().tournament
    expect([...getPlayingIds(rounds)].sort()).toEqual(['p1', 'p2'])
    expect(rounds[0].startedAt).toBeDefined()
  })

  it('keeps everyone when fewer than two participants would stay', () => {
    const store = createStore(3)
    store.dispatch(toggleParticipantCheckIn('p1'))
    expect(getCheckInStartPlan(store.getState().tournament).canWithdraw).toBe(false)
    store.dispatch(startAfterCheckInWithdrawals(startFirstPhase()))
    expect(getWithdrawnIds(store)).toEqual([])
  })

  it('records the withdrawals and the start as one undo step', () => {
    const store = createStore(4)
    store.dispatch(createRound())
    store.dispatch(reroll(1))
    const before = store.getState().tournament
    store.dispatch(toggleParticipantCheckIn('p1'))
    store.dispatch(toggleParticipantCheckIn('p2'))
    store.undoHistory.clear()
    const checkedIn = store.getState().tournament
    store.dispatch(startAfterCheckInWithdrawals(startRound(1)))
    expect(store.undoHistory.getEntries()).toHaveLength(1)
    const entry = undoLastChange(
      store.undoHistory,
      store.dispatch,
      () => store.getState().tournament,
    )
    expect(entry?.label.kind).toBe('checkInWithdrawn')
    expect(store.getState().tournament).toBe(checkedIn)
    expect(before.players.some((player) => player.checkedIn)).toBe(false)
  })
})

describe('draw-once teams with check-in', () => {
  const createTeamStore = (bracket: boolean) => {
    const snapshot = createSnapshot(8, bracket)
    return createTournamentStore({
      ...snapshot,
      participantType: 'teams',
      teams: { mode: 'drawOnce', teamSize: 2 },
    })
  }

  const uncheckTwo = (store: ReturnType<typeof createTeamStore>) => {
    store.dispatch(checkInAllParticipants())
    store.dispatch(toggleParticipantCheckIn('p7'))
    store.dispatch(toggleParticipantCheckIn('p8'))
    store.undoHistory.clear()
  }

  it('undoes the withdrawals and a manual start (draw and bracket) in one step', () => {
    const store = createTeamStore(true)
    uncheckTwo(store)
    const checkedIn = store.getState().tournament
    store.dispatch(startAfterCheckInWithdrawals(startFirstPhase()))
    const started = store.getState().tournament
    expect(started.players.filter((player) => !player.withdrawn)).toHaveLength(3)
    expect(started.rounds.length).toBeGreaterThan(0)
    expect(store.undoHistory.getEntries()).toHaveLength(1)
    undoLastChange(store.undoHistory, store.dispatch, () => store.getState().tournament)
    expect(store.getState().tournament).toBe(checkedIn)
  })

  it('undoes the withdrawals and a scheduled start in one step', () => {
    const store = createTeamStore(false)
    uncheckTwo(store)
    const checkedIn = store.getState().tournament
    store.dispatch(startScheduledRound(Date.now()))
    expect(store.getState().tournament.rounds[0].startedAt).toBeDefined()
    expect(store.getState().tournament.players.filter((player) => !player.withdrawn)).toHaveLength(
      3,
    )
    expect(store.undoHistory.getEntries()).toHaveLength(1)
    undoLastChange(store.undoHistory, store.dispatch, () => store.getState().tournament)
    expect(store.getState().tournament).toBe(checkedIn)
  })

  it('does not hold the undo step open for later edits', () => {
    const store = createTeamStore(true)
    uncheckTwo(store)
    store.dispatch(startAfterCheckInWithdrawals(startFirstPhase()))
    const [team] = store.getState().tournament.players.filter((player) => !player.withdrawn)
    store.dispatch(renameParticipant(team.id, 'Anna'))
    expect(store.undoHistory.getEntries()).toHaveLength(0)
  })
})

describe('scheduled start with check-in', () => {
  it('withdraws participants who are not checked in without asking', () => {
    const store = createStore(4)
    store.dispatch(toggleParticipantCheckIn('p1'))
    store.dispatch(toggleParticipantCheckIn('p2'))
    store.dispatch(toggleParticipantCheckIn('p3'))
    store.dispatch(startScheduledRound(Date.now()))
    const { rounds } = store.getState().tournament
    expect(getWithdrawnIds(store)).toEqual(['p4'])
    expect(rounds[0].startedAt).toBeDefined()
    expect(getPlayingIds(rounds).has('p4')).toBe(false)
  })

  it('builds a bracket without them', () => {
    const store = createStore(4, true)
    store.dispatch(toggleParticipantCheckIn('p1'))
    store.dispatch(toggleParticipantCheckIn('p2'))
    store.dispatch(toggleParticipantCheckIn('p3'))
    store.dispatch(startScheduledRound(Date.now()))
    const { rounds } = store.getState().tournament
    expect(getPlayingIds(rounds).has('p4')).toBe(false)
  })

  it('starts with everyone when fewer than two participants are checked in', () => {
    const store = createStore(4)
    store.dispatch(toggleParticipantCheckIn('p1'))
    store.dispatch(startScheduledRound(Date.now()))
    expect(getWithdrawnIds(store)).toEqual([])
    expect(store.getState().tournament.rounds[0].startedAt).toBeDefined()
  })

  it('withdraws nobody when the start cannot happen', () => {
    const store = createStore(4)
    store.dispatch(createRound())
    store.dispatch(reroll(1))
    store.dispatch(startRound(1))
    store.dispatch(startScheduledRound(Date.now()))
    expect(getWithdrawnIds(store)).toEqual([])
  })

  it('withdraws nobody when the setting is off', () => {
    const store = createTournamentStore({ ...createSnapshot(4), checkInBeforeStart: false })
    store.dispatch(startScheduledRound(Date.now()))
    expect(getWithdrawnIds(store)).toEqual([])
  })
})
