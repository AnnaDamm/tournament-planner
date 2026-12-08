import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot, parseTournamentSnapshot } from '.'
import { makeDevice, makeSelfReport } from '../../test/selfReportFixtures'
import { MAX_REPORTS } from '../selfReport/limits'
import { publicSnapshot } from '../selfReport/publicSnapshot'
import type { SelfReportState } from '../types'

const parse = (extra: Record<string, unknown>) =>
  parseTournamentSnapshot(
    JSON.parse(JSON.stringify({ ...createEmptyTournamentSnapshot(), ...extra })),
  )

const parseSection = (selfReport: unknown) => parse({ selfReport })?.selfReport

describe('self-reporting settings', () => {
  it('keeps well-formed values', () => {
    const parsed = parse({ selfReportingEnabled: true, reportOverdueMinutes: 15 })
    expect(parsed).toMatchObject({ selfReportingEnabled: true, reportOverdueMinutes: 15 })
  })

  it.each([0, 1.5, 24 * 60 + 1, '10'])('drops the overdue limit %s', (reportOverdueMinutes) => {
    const parsed = parse({ selfReportingEnabled: 'yes', reportOverdueMinutes })
    expect(parsed).not.toHaveProperty('reportOverdueMinutes')
    expect(parsed).not.toHaveProperty('selfReportingEnabled')
  })
})

describe('the private self-reporting section', () => {
  it('round-trips and leaves out unknown fields', () => {
    const section = makeSelfReport()
    expect(parseSection(section)).toEqual(section)
    const withExtra = { ...section, devices: { p1: [{ ...section.devices.p1[0], key: 'x' }] } }
    expect(parseSection(withExtra)).toEqual(section)
  })

  it.each<[string, Partial<Record<keyof SelfReportState, unknown>>]>([
    ['a missing list', { messages: undefined }],
    ['a list instead of an object', { devices: [] }],
    ['an object instead of a list', { log: {} }],
    ['no list of revoked ids', { revokedDeviceIds: 'd1' }],
  ])('is dropped when it has %s, keeping the tournament', (_name, damage) => {
    const parsed = parse({ selfReport: { ...makeSelfReport(), ...damage } })
    expect(parsed).not.toBeNull()
    expect(parsed).not.toHaveProperty('selfReport')
  })

  it('leaves out damaged items one by one', () => {
    const section = makeSelfReport()
    const parsed = parseSection({
      ...section,
      devices: {
        p1: [...section.devices.p1, makeDevice('d2', { keyHash: 'x' }), null],
        p2: 'nonsense',
      },
      reports: { ...section.reports, m11: { state: 'nonsense' }, m12: null },
      log: [{ at: '', actor: 'p1', action: 'report', matchId: 'm10' }, ...section.log],
      messages: [{ id: 'n2', to: 'p1', sentAt: '' }, ...section.messages],
    })
    expect(parsed).toEqual(section)
  })

  it.each<[string, Record<string, unknown>]>([
    ['a locked match without any submission', { state: 'open', locked: true }],
    ['a result the organiser set', { state: 'closed', closedAt: '2026-01-01T11:00:00.000Z' }],
  ])('keeps %s', (_name, report) => {
    const parsed = parseSection({ ...makeSelfReport(), reports: { m1: report } })
    expect(parsed?.reports.m1).toEqual(report)
  })

  it.each<[string, Record<string, unknown>]>([
    ['open without a lock', { state: 'open' }],
    ['reported without a submission', { state: 'reported' }],
    ['closed without a time', { state: 'closed' }],
    ['locked with a closing time', { state: 'open', locked: true, closedAt: '' }],
  ])('drops a report that is %s', (_name, report) => {
    const parsed = parseSection({ ...makeSelfReport(), reports: { m1: report } })
    expect(parsed?.reports).toEqual({})
  })

  it('leaves out damaged bookkeeping fields but keeps the report', () => {
    const report = { state: 'open', locked: true }
    const damaged = { ...report, sides: { a: 'p1', b: [] }, superseded: [null, { by: 'p1' }] }
    const parsed = parseSection({ ...makeSelfReport(), reports: { m1: damaged } })
    expect(parsed?.reports.m1).toEqual(report)
  })

  it('remembers a revocation although the registration is trimmed away', () => {
    const revoked = makeDevice('d1', { revokedAt: '2026-01-02T10:00:00.000Z' })
    const p1 = [revoked, ...['d2', 'd3', 'd4'].map((id) => makeDevice(id))]
    const trimmed = parseSection({ ...makeSelfReport(), devices: { p1 } })
    expect(trimmed?.revokedDeviceIds).toEqual(['d1'])

    // An older copy of the registration does not come back as a valid device.
    const stale = parseSection({ ...trimmed, devices: { p1: [makeDevice('d1')] } })
    expect(stale?.devices.p1).toEqual([])
  })

  it('keeps three devices per participant, dropping the oldest revoked ones first', () => {
    const revokedAt = '2026-01-02T10:00:00.000Z'
    const p1 = [
      makeDevice('d1'),
      makeDevice('d2', { revokedAt }),
      makeDevice('d3', { revokedAt }),
      makeDevice('d4'),
    ]
    const p2 = ['e1', 'e2', 'e3', 'e4'].map((id) => makeDevice(id))
    const parsed = parseSection({ ...makeSelfReport(), devices: { p1, p2 } })
    expect(parsed?.devices.p1.map((device) => device.deviceId)).toEqual(['d1', 'd3', 'd4'])
    expect(parsed?.devices.p2.map((device) => device.deviceId)).toEqual(['e2', 'e3', 'e4'])
  })

  it('keeps the reports of many rounds and trims instead of rejecting', () => {
    const reports = Object.fromEntries(
      Array.from({ length: MAX_REPORTS + 1 }, (_, index) => [
        `m${index}`,
        { state: 'open', locked: true },
      ]),
    )
    const parsed = parseSection({ ...makeSelfReport(), reports })
    expect(Object.keys(parsed?.reports ?? {})).toHaveLength(MAX_REPORTS)
    expect(parsed?.reports).not.toHaveProperty('m0')
  })

  it('keeps the newest log entries, per match and in total', () => {
    const entry = (matchId: string, index: number) => ({
      at: String(index),
      actor: { kind: 'organiser' as const },
      action: 'lock' as const,
      matchId,
    })
    const busy = Array.from({ length: 25 }, (_, index) => entry('m0', index))
    const perMatch = parseSection({ ...makeSelfReport(), log: busy })
    expect(perMatch?.log).toHaveLength(20)
    expect(perMatch?.log[0].at).toBe('5')

    const many = Array.from({ length: 600 }, (_, index) => entry(`m${index}`, index))
    const total = parseSection({ ...makeSelfReport(), log: many })
    expect(total?.log).toHaveLength(500)
    expect(total?.log[0].at).toBe('100')
  })

  it('limits messages, message texts and device labels', () => {
    const messages = Array.from({ length: 201 }, (_, index) => ({
      id: String(index),
      to: 'p1',
      text: 'x'.repeat(300),
      sentAt: '',
    }))
    const devices = { p1: [makeDevice('d1', { label: 'y'.repeat(50) })] }
    const parsed = parseSection({ ...makeSelfReport(), devices, messages })
    expect(parsed?.messages).toHaveLength(200)
    expect(parsed?.messages[0].id).toBe('1')
    expect(parsed?.messages[0].text).toHaveLength(280)
    expect(parsed?.devices.p1[0].label).toHaveLength(40)
  })

  it('is removed for viewers', () => {
    const snapshot = { ...createEmptyTournamentSnapshot(), selfReport: makeSelfReport() }
    const visible = publicSnapshot(snapshot)
    expect(visible).not.toHaveProperty('selfReport')
    expect(JSON.stringify(visible)).not.toContain('keyHash')
  })
})
