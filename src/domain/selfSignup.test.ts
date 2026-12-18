import { describe, expect, it } from 'vitest'
import { makePlayers } from '../test/fixtures'
import { decideSignup, getSignupClosedReason, isSelfSignupEnabled } from './selfSignup'
import { createEmptyTournamentSnapshot, parseTournamentSnapshot } from './snapshot'
import type { TournamentSnapshot } from './types'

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
