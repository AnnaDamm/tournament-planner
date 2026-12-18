import { describe, expect, it } from 'vitest'
import { makePlayers } from '../test/fixtures'
import {
  decideSignup,
  doesSignupNeedApproval,
  getSignupClosedReason,
  isSelfSignupEnabled,
  isSignupAfterStartOn,
  isSignupApprovalOn,
} from './selfSignup'
import { createEmptyTournamentSnapshot, parseTournamentSnapshot } from './snapshot'
import type { Round, TournamentSnapshot } from './types'

const makeSnapshot = (extra: Partial<TournamentSnapshot> = {}): TournamentSnapshot => ({
  ...createEmptyTournamentSnapshot(),
  players: makePlayers(2).map(({ id, name }) => ({ id, name })),
  ...extra,
})

const request = (name: string, members: string[] = []) => ({ name, members })

describe('self sign-up decisions', () => {
  it('adds a trimmed name as a checked-in participant', () => {
    const decision = decideSignup(makeSnapshot(), request('  Anna   Maria \n'))

    expect(decision).toMatchObject({
      accepted: true,
      participant: { name: 'Anna Maria', checkedIn: true },
    })
  })

  it('refuses an empty name', () => {
    expect(decideSignup(makeSnapshot(), request('   '))).toEqual({
      accepted: false,
      reason: 'empty-name',
    })
  })

  it('sees through invisible characters when looking for a taken name', () => {
    const snapshot = makeSnapshot({ players: [{ id: 'a', name: 'An\u{200B}na' }] })

    expect(decideSignup(snapshot, request('Anna\u{202E}'))).toEqual({
      accepted: false,
      reason: 'duplicate',
    })
    expect(decideSignup(makeSnapshot(), request('\u{200B}'))).toEqual({
      accepted: false,
      reason: 'empty-name',
    })
  })

  it('refuses a name that is taken, ignoring case', () => {
    const snapshot = makeSnapshot({ players: [{ id: 'a', name: 'Anna' }] })

    expect(decideSignup(snapshot, request(' anna '))).toEqual({
      accepted: false,
      reason: 'duplicate',
    })
  })

  it('refuses names that are too long', () => {
    const decision = decideSignup(makeSnapshot(), request('x'.repeat(81)))

    expect(decision).toEqual({ accepted: false, reason: 'name-too-long' })
  })

  it('is closed once a round has started', () => {
    const round = { number: 1, matches: [], startedAt: '2026-01-01T10:00:00.000Z' }
    const snapshot = makeSnapshot({ rounds: [round] as TournamentSnapshot['rounds'] })

    expect(getSignupClosedReason(snapshot)).toBe('started')
    expect(decideSignup(snapshot, request('Anna'))).toEqual({ accepted: false, reason: 'started' })
  })

  it('is closed while the setting is off', () => {
    const snapshot = makeSnapshot({ selfSignupEnabled: false })

    expect(decideSignup(snapshot, request('Anna'))).toEqual({ accepted: false, reason: 'disabled' })
  })

  it('keeps the members of fixed teams only', () => {
    const teams = makeSnapshot({
      participantType: 'teams',
      teams: { mode: 'fixed', teamSize: 2 },
    })
    const people = makeSnapshot()

    const team = decideSignup(teams, request('Team A', ['Bo', ' Cy ', '']))
    const person = decideSignup(people, request('Dora', ['Eve']))

    expect(team).toMatchObject({
      accepted: true,
      participant: { members: [{ name: 'Bo' }, { name: 'Cy' }] },
    })
    expect(person).toMatchObject({ accepted: true })
    expect(person.accepted && person.participant.members).toBeUndefined()
  })
})

describe('the self sign-up setting', () => {
  it('is on when it is unset', () => {
    expect(isSelfSignupEnabled({})).toBe(true)
    expect(isSelfSignupEnabled({ selfSignupEnabled: false })).toBe(false)
  })

  it('is on for data of earlier versions and keeps a stored choice', () => {
    const stored = JSON.parse(JSON.stringify(makeSnapshot()))
    delete stored.selfSignupEnabled

    const old = parseTournamentSnapshot(stored)
    const off = parseTournamentSnapshot({ ...stored, selfSignupEnabled: false })
    const damaged = parseTournamentSnapshot({ ...stored, selfSignupEnabled: 'no' })

    expect(old && isSelfSignupEnabled(old)).toBe(true)
    expect(off && isSelfSignupEnabled(off)).toBe(false)
    expect(damaged && isSelfSignupEnabled(damaged)).toBe(true)
  })
})

const startedRound = (phaseId: string): Round => ({
  number: 1,
  phaseId,
  format: { winningGames: 1 },
  matches: [],
  startedAt: '2026-01-01T10:00:00.000Z',
})

/** A tournament whose first round has started, with the phase the test chooses. */
const makeRunning = (
  extra: Partial<TournamentSnapshot> = {},
  mode: 'swiss' | 'bracket' = 'swiss',
) => {
  const base = makeSnapshot()
  const phase =
    mode === 'bracket'
      ? { ...base.phases[0], mode: 'singleElimination' as const, config: undefined }
      : base.phases[0]
  return makeSnapshot({
    phases: [phase],
    rounds: [startedRound(phase.id)],
    ...extra,
  })
}

describe('approval and late sign-up', () => {
  it('are off when unset, also for data of earlier versions', () => {
    expect(isSignupApprovalOn({})).toBe(false)
    expect(isSignupAfterStartOn({})).toBe(false)
    expect(doesSignupNeedApproval(makeSnapshot())).toBe(false)
    const stored = JSON.parse(JSON.stringify(makeSnapshot()))
    const old = parseTournamentSnapshot(stored)
    expect(old && isSignupApprovalOn(old)).toBe(false)
    expect(old && isSignupAfterStartOn(old)).toBe(false)
  })

  it('keeps a stored choice and ignores a damaged one', () => {
    const stored = JSON.parse(JSON.stringify(makeSnapshot()))

    const on = parseTournamentSnapshot({
      ...stored,
      selfSignupApproval: true,
      selfSignupAfterStart: true,
    })
    const damaged = parseTournamentSnapshot({ ...stored, selfSignupApproval: 'yes' })

    expect(on).toMatchObject({ selfSignupApproval: true, selfSignupAfterStart: true })
    expect(damaged?.selfSignupApproval).toBeUndefined()
  })

  it('wait for the organiser when approval is on', () => {
    const snapshot = makeSnapshot({ selfSignupApproval: true })

    expect(doesSignupNeedApproval(snapshot)).toBe(true)
    expect(getSignupClosedReason(snapshot)).toBeNull()
  })

  it('stay closed after the start while late sign-up is off', () => {
    expect(getSignupClosedReason(makeRunning({ selfSignupApproval: true }))).toBe('started')
  })

  it('open a running Swiss tournament, always with approval', () => {
    const snapshot = makeRunning({ selfSignupAfterStart: true })

    expect(getSignupClosedReason(snapshot)).toBeNull()
    expect(doesSignupNeedApproval(snapshot)).toBe(true)
    expect(decideSignup(snapshot, request('Spaet'))).toMatchObject({ accepted: true })
  })

  it('keep a running bracket closed, like "Add participants"', () => {
    const snapshot = makeRunning({ selfSignupAfterStart: true }, 'bracket')

    expect(getSignupClosedReason(snapshot)).toBe('closed')
    expect(decideSignup(snapshot, request('Spaet'))).toEqual({ accepted: false, reason: 'closed' })
  })

  it('keep the other rules for late sign-ups', () => {
    const snapshot = makeRunning({ selfSignupAfterStart: true, selfSignupEnabled: false })

    expect(getSignupClosedReason(snapshot)).toBe('disabled')
    const taken = makeRunning({ selfSignupAfterStart: true, players: [{ id: 'a', name: 'Anna' }] })
    expect(decideSignup(taken, request('anna'))).toEqual({ accepted: false, reason: 'duplicate' })
  })
})
