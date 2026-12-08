import { describe, expect, it } from 'vitest'
import { makePlayers } from '../../test/fixtures'
import { createEmptyTournamentSnapshot, parseTournamentSnapshot } from '../snapshot'
import type { TournamentSnapshot } from '../types'
import { getDeviceStatus } from './devices'
import { processInboxEvent } from './inboxEvents'

const now = '2026-02-01T10:00:00.000Z'

const makeSnapshot = (): TournamentSnapshot => ({
  ...createEmptyTournamentSnapshot(),
  players: makePlayers(2).map(({ id, name }) => ({ id, name })),
})

const event = (snapshot: TournamentSnapshot, extra: Record<string, unknown> = {}) => ({
  tournamentId: snapshot.id,
  participantId: 'p1',
  deviceId: 'd1',
  keyHash: 'a'.repeat(64),
  pairedAt: now,
  label: 'iPhone',
  revokedDeviceIds: [],
  ...extra,
})

const apply = (snapshot: TournamentSnapshot, kind: string, data: unknown) => {
  const outcome = processInboxEvent(snapshot, { kind, data }, now)
  const next = outcome.selfReport ? { ...snapshot, selfReport: outcome.selfReport } : snapshot
  return { ...outcome, snapshot: next }
}

const statusOf = (snapshot: TournamentSnapshot) => getDeviceStatus(snapshot.selfReport, 'p1')

describe('inbox events', () => {
  it('stores a paired device in a form that survives reloading', () => {
    const empty = makeSnapshot()
    const paired = apply(empty, 'paired', event(empty))
    expect(statusOf(paired.snapshot)).toEqual({
      kind: 'registered',
      deviceId: 'd1',
      since: now,
      label: 'iPhone',
    })
    expect(parseTournamentSnapshot(paired.snapshot)?.selfReport).toEqual(paired.snapshot.selfReport)
  })

  it('replaces the previous device and ignores repeated events', () => {
    const empty = makeSnapshot()
    const first = apply(empty, 'paired', event(empty))
    const second = apply(first.snapshot, 'paired', event(empty, { deviceId: 'd2' }))
    expect(statusOf(second.snapshot)).toMatchObject({ deviceId: 'd2' })
    expect(second.snapshot.selfReport?.revokedDeviceIds).toEqual(['d1'])

    for (const deviceId of ['d1', 'd2']) {
      const repeated = apply(second.snapshot, 'paired', event(empty, { deviceId }))
      expect(repeated).toMatchObject({ isHandled: true })
      expect(repeated.selfReport).toBeUndefined()
    }
  })

  it.each([
    ['of an unknown participant', { participantId: 'gone' }],
    ['without a usable key hash', { keyHash: 'nope' }],
  ])('revokes a device %s', (_name, extra) => {
    const empty = makeSnapshot()
    const outcome = apply(empty, 'paired', event(empty, extra))
    expect(outcome.isHandled).toBe(true)
    expect(outcome.snapshot.selfReport?.revokedDeviceIds).toEqual(['d1'])
    expect(outcome.snapshot.selfReport?.devices).toEqual({})
  })

  it('revokes a device that unpaired itself', () => {
    const empty = makeSnapshot()
    const paired = apply(empty, 'paired', event(empty))
    const unpaired = apply(paired.snapshot, 'unpaired', event(empty))
    expect(statusOf(unpaired.snapshot)).toEqual({ kind: 'revoked', since: now })
  })

  it('leaves reports and the events of other tournaments in the inbox', () => {
    const empty = makeSnapshot()
    expect(apply(empty, 'report', event(empty)).isHandled).toBe(false)
    expect(apply(empty, 'read', event(empty)).isHandled).toBe(false)
    expect(apply(empty, 'paired', event(empty, { tournamentId: 'other' })).isHandled).toBe(false)
    expect(apply(empty, 'presence', event(empty)).isHandled).toBe(true)
  })
})
