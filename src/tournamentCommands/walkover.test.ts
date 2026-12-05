import { describe, expect, it } from 'vitest'
import { getPhaseMode } from '../domain/phases/registry'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import type { PhaseModeId } from '../domain/types'
import { clearWalkover } from '../domain/walkover'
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

const createStore = (
  mode: PhaseModeId,
  count: number,
  config: Record<string, unknown> = {},
  courtCount = 4,
) => {
  const base = createEmptyTournamentSnapshot()
  const defaults = getPhaseMode(mode)?.defaultConfig() as Record<string, unknown>
  const phase = {
    ...base.phases[0],
    mode,
    config: { ...defaults, ...config },
    format: { winningGames: 1 },
  }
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

const findPairing = (store: TestStore, first: string, second: string) => {
  const rounds = getRounds(store)
  const roundIndex = rounds.findIndex((round) =>
    round.matches.some(
      (match) => [match.a, match.b].sort().join() === [first, second].sort().join(),
    ),
  )
  const match = rounds[roundIndex]?.matches.find(
    (item) => [item.a, item.b].sort().join() === [first, second].sort().join(),
  )
  if (!match) {
    throw new Error(`no match ${first} vs ${second}`)
  }
  return { roundIndex, match }
}

/** Enters a 21:10 result for the winner. */
const play = (store: TestStore, winner: string, loser: string) => {
  const { roundIndex, match } = findPairing(store, winner, loser)
  const [scoreA, scoreB] = match.a === winner ? ['21', '10'] : ['10', '21']
  store.dispatch(
    updateRoundMatch(roundIndex, { ...match, scoreA, scoreB, sets: [{ a: scoreA, b: scoreB }] }),
  )
}

const expectWalkoverFor = (match: { a: string; walkover?: string }, winner: string) => {
  expect(match.walkover).toBe(match.a === winner ? 'a' : 'b')
}

describe('walkover in later rounds and later bracket matches', () => {
  it('awards the matches of all round robin rounds, also the ones not started yet', () => {
    const store = createStore('roundRobin', 4, { groupCount: 1 })
    store.dispatch(startFirstPhase())
    store.dispatch(startRound(1))
    store.dispatch(toggleParticipantWithdrawal('p4'))
    const matches = getRounds(store).flatMap((round) => round.matches)
    const ofP4 = matches.filter((match) => match.a === 'p4' || match.b === 'p4')
    expect(ofP4.length).toBeGreaterThan(1)
    expect(ofP4.every((match) => match.walkoverAuto === true)).toBe(true)
    expect(ofP4.every((match) => match.walkover === (match.a === 'p4' ? 'b' : 'a'))).toBe(true)
  })

  it('awards the losers bracket match once the other side is known', () => {
    const store = createStore('doubleElimination', 4)
    store.dispatch(startFirstPhase())
    store.dispatch(startRound(1))
    store.dispatch(toggleParticipantWithdrawal('p4'))
    play(store, 'p2', 'p3')
    const losersMatch = getRounds(store)
      .flatMap((round) => round.matches)
      .find(
        (match) =>
          match.bracket === 'losers' &&
          match.a !== match.b &&
          !match.a.startsWith('__') &&
          !match.b.startsWith('__'),
      )
    expect(losersMatch).toBeDefined()
    expectWalkoverFor(losersMatch ?? { a: '' }, 'p3')
    expect(losersMatch?.walkoverAuto).toBe(true)
  })

  it('awards the third-place match for the withdrawn semifinal loser', () => {
    const store = createStore('singleElimination', 4, { thirdPlaceMatch: true })
    store.dispatch(startFirstPhase())
    store.dispatch(startRound(1))
    store.dispatch(toggleParticipantWithdrawal('p4'))
    play(store, 'p2', 'p3')
    const third = getRounds(store)
      .flatMap((round) => round.matches)
      .find((match) => match.bracket === 'thirdPlace')
    expect(third).toBeDefined()
    expectWalkoverFor(third ?? { a: '' }, 'p3')
  })

  it('does not award a cleared automatic walkover again', () => {
    const store = createStore('roundRobin', 4, { groupCount: 1 })
    store.dispatch(startFirstPhase())
    store.dispatch(startRound(1))
    store.dispatch(toggleParticipantWithdrawal('p4'))
    const { roundIndex, match } = findPairing(store, 'p1', 'p4')
    store.dispatch(updateRoundMatch(roundIndex, clearWalkover(match)))
    expect(findPairing(store, 'p1', 'p4').match.walkover).toBeUndefined()
    expect(findPairing(store, 'p1', 'p4').match.walkoverDismissed).toBe(true)
    // Another change must not bring it back.
    const other = findPairing(store, 'p2', 'p3')
    store.dispatch(updateRoundMatch(other.roundIndex, { ...other.match, outcome: 'a' }))
    expect(findPairing(store, 'p1', 'p4').match.walkover).toBeUndefined()
  })
})

describe('walkover in re-pairable phases', () => {
  it('does not award a planned Swiss round, so rerolling drops the withdrawn participant', () => {
    const store = createStore('swiss', 4)
    store.dispatch(createRound())
    store.dispatch(reroll(1))
    store.dispatch(startRound(1))
    getRounds(store)[0].matches.forEach((match) => play(store, match.a, match.b))
    store.dispatch(createRound())
    store.dispatch(toggleParticipantWithdrawal('p1'))
    const planned = getRounds(store).find((round) => round.number === 2)
    expect(planned?.startedAt).toBeUndefined()
    expect(planned?.matches.some((match) => match.walkover)).toBe(false)
    store.dispatch(reroll(2))
    const rerolled = getRounds(store).find((round) => round.number === 2)
    const ids = rerolled?.matches.flatMap((match) => [match.a, match.b]) ?? []
    expect(ids).not.toContain('p1')
    expect(rerolled?.matches.some((match) => match.walkover)).toBe(false)
  })

  it('does not re-award a cleared manual walkover of a withdrawn side', () => {
    const store = createStore('roundRobin', 4, { groupCount: 1 })
    store.dispatch(startFirstPhase())
    store.dispatch(startRound(1))
    store.dispatch(toggleParticipantWithdrawal('p4'))
    const { roundIndex, match } = findPairing(store, 'p1', 'p4')
    store.dispatch(
      updateRoundMatch(roundIndex, clearWalkover({ ...match, walkoverAuto: undefined })),
    )
    const other = findPairing(store, 'p2', 'p3')
    store.dispatch(updateRoundMatch(other.roundIndex, { ...other.match, outcome: 'a' }))
    expect(findPairing(store, 'p1', 'p4').match.walkover).toBeUndefined()
  })
})
