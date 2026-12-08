import { describe, expect, it, vi } from 'vitest'
import type { PlayerReportView } from '../../live/playerView'
import { stubLocalStorage } from '../../test/localStorageStub'
import { makePlayerMatch, makePlayerView } from '../../test/playerViewFixtures'
import { createAlertMemory, takeNewAlerts, titleWithBadge, vibrate } from './alertSignals'
import type { MatchProgress } from './matchTexts'
import { getPhoneAlerts } from './phoneAlerts'

const submission = (side: 'a' | 'b') => ({
  side,
  entry: { sets: [{ a: '21', b: '15' }] },
  at: '2026-01-01T10:00:00.000Z',
  submissionId: `s-${side}`,
})

const alertsFor = (report: PlayerReportView, progress: MatchProgress = {}) => {
  const view = makePlayerView([makePlayerMatch({ report })])
  return getPhoneAlerts(view, () => progress).map((alert) => alert.kind)
}

describe('phone alerts', () => {
  it('asks to answer the opponent, but not about the own entry', () => {
    expect(alertsFor({ state: 'reported', first: submission('a') })).toEqual(['confirm'])
    expect(alertsFor({ state: 'reported', first: submission('b') })).toEqual([])
  })

  it('asks the first side to answer a correction', () => {
    const report: PlayerReportView = {
      state: 'corrected',
      first: submission('b'),
      correction: submission('a'),
    }

    expect(alertsFor(report)).toEqual(['correction'])
  })

  it('turns an overdue request into a reminder, which counts as new', () => {
    const report: PlayerReportView = { state: 'reported', first: submission('a') }
    const overdue = { ...report, overdueNotifiedAt: '2026-01-01T10:11:00.000Z' }
    const keyOf = (shown: PlayerReportView) =>
      getPhoneAlerts(makePlayerView([makePlayerMatch({ report: shown })]), () => ({}))[0]?.key

    expect(alertsFor(overdue)).toEqual(['reminder'])
    expect(keyOf(overdue)).not.toBe(keyOf(report))
  })

  it('signals values that were changed after the reminder', () => {
    const first = submission('a')
    const overdue: PlayerReportView = {
      state: 'reported',
      first,
      overdueNotifiedAt: '2026-01-01T10:11:00.000Z',
    }
    const changed = { ...overdue, first: { ...first, entry: { sets: [{ a: '3', b: '2' }] } } }
    const keyOf = (shown: PlayerReportView) =>
      getPhoneAlerts(makePlayerView([makePlayerMatch({ report: shown })]), () => ({}))[0]?.key

    expect(keyOf(changed)).not.toBe(keyOf(overdue))
  })

  it('does not remind the side whose entry is waiting', () => {
    const report: PlayerReportView = {
      state: 'reported',
      first: submission('b'),
      overdueNotifiedAt: '2026-01-01T10:11:00.000Z',
    }

    expect(alertsFor(report)).toEqual([])
  })

  it('sends both sides to the organiser after a conflict', () => {
    expect(alertsFor({ state: 'conflict', first: submission('b') })).toEqual(['desk'])
  })

  it('is quiet while the answer is on its way', () => {
    const progress = { submission: { matchId: 'm1' } } as MatchProgress

    expect(alertsFor({ state: 'reported', first: submission('a') }, progress)).toEqual([])
  })
})

describe('alert signals', () => {
  it('counts an alert as new once, also over a reload', () => {
    stubLocalStorage()
    const memory = createAlertMemory(() => localStorage)

    expect(takeNewAlerts(memory, ['a'])).toBe(true)
    expect(
      takeNewAlerts(
        createAlertMemory(() => localStorage),
        ['a'],
      ),
    ).toBe(false)
    expect(takeNewAlerts(memory, ['a', 'b'])).toBe(true)
  })

  it('vibrates only where the browser can and the player has tapped', () => {
    const buzz = vi.fn(() => true)

    vibrate({})
    vibrate({ vibrate: buzz, userActivation: { hasBeenActive: false } })
    expect(buzz).not.toHaveBeenCalled()

    vibrate({ vibrate: buzz, userActivation: { hasBeenActive: true } })
    expect(buzz).toHaveBeenCalledOnce()
  })

  it('puts the number of alerts before the title', () => {
    expect(titleWithBadge('Cup', 0)).toBe('Cup')
    expect(titleWithBadge('Cup', 2)).toBe('(2) Cup')
  })
})
