import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../../domain/snapshot'
import { createTournamentStore } from '../../store'
import { makePlayers } from '../../test/fixtures'
import { makeDevice, makeSelfReport } from '../../test/selfReportFixtures'
import { revokeRegistration } from '../../tournamentCommands'
import {
  describeStatusChanges,
  formatRemaining,
  getPairingLink,
  getRegistrationRows,
  getTeamNotice,
} from './registrationRows'

const makeSnapshot = () => ({
  ...createEmptyTournamentSnapshot(),
  players: makePlayers(3).map(({ id, name }) => ({ id, name })),
  selfReport: {
    ...makeSelfReport(),
    devices: {
      p1: [makeDevice('d1')],
      p2: [{ ...makeDevice('d2'), revokedAt: '2026-01-02T10:00:00.000Z' }],
    },
  },
})

const kindsOf = (rows: ReturnType<typeof getRegistrationRows>) => rows.map((row) => row.status.kind)

describe('registration list', () => {
  it('shows who is registered, revoked or neither', () => {
    expect(kindsOf(getRegistrationRows(makeSnapshot()))).toEqual(['registered', 'revoked', 'none'])
  })

  it('revokes a phone and announces it, keeping the id refused', () => {
    const store = createTournamentStore(makeSnapshot())
    const before = getRegistrationRows(store.getState().tournament)
    store.dispatch(revokeRegistration('p1'))
    const after = getRegistrationRows(store.getState().tournament)

    expect(kindsOf(after)).toEqual(['revoked', 'revoked', 'none'])
    expect(store.getState().tournament.selfReport?.revokedDeviceIds).toContain('d1')
    expect(describeStatusChanges(before, after)).toContain(before[0].name)
    expect(describeStatusChanges(after, after)).toBe('')
  })

  it('asks to draw teams before anyone registers', () => {
    const players = makePlayers(2).map(({ id, name }) => ({ id, name }))
    const team = { participantType: 'teams' as const, players }
    expect(getTeamNotice({ ...team, teams: { mode: 'drawOnce', teamSize: 2 } })).toBe('drawFirst')
    expect(getTeamNotice({ ...team, teams: { mode: 'fixed', teamSize: 2 } })).toBe(
      'onePhonePerTeam',
    )
    expect(getTeamNotice({ ...team, teams: { mode: 'drawEachRound', teamSize: 2 } })).toBeNull()
  })

  it('asks for one phone per team once the teams are drawn, and none for single players', () => {
    const drawn = [{ id: 't1', name: 'A & B', members: [{ id: 'a', name: 'A' }] }]
    const teams = { mode: 'drawOnce' as const, teamSize: 2 }
    expect(getTeamNotice({ participantType: 'teams', teams, players: drawn })).toBe(
      'onePhonePerTeam',
    )
    expect(getTeamNotice({ participantType: 'players', teams, players: drawn })).toBeNull()
  })

  it('builds the link with the code in the fragment', () => {
    expect(getPairingLink('http://192.168.1.5:8080/', 'abc')).toBe(
      'http://192.168.1.5:8080/player#pair=abc',
    )
  })

  it('counts down until the code expires', () => {
    const expiresAt = '2026-01-01T10:10:00.000Z'
    const now = Date.parse('2026-01-01T10:00:55.000Z')
    expect(formatRemaining(expiresAt, now)).toBe('9:05')
    expect(formatRemaining(expiresAt, Date.parse(expiresAt))).toBeNull()
  })
})
