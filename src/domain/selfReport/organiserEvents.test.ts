import { describe, expect, it } from 'vitest'
import {
  apply,
  atMinute,
  playerEvent,
  reportSnapshot,
  run,
  WIN_A,
  WIN_B,
} from '../../test/reportMachine'
import type { MatchReport, ReportState } from '../types'
import { hasFinalLock } from './finalLock'
import type { MachineEvent, OrganiserEvent } from './machineTypes'

const report = playerEvent('report', 'p1', WIN_A)
const answer = playerEvent('report', 'p2', WIN_B)
const organiser = (type: OrganiserEvent['type']): OrganiserEvent => ({ type, at: atMinute(20) })
const scored = reportSnapshot({ match: { sets: [{ a: '21', b: '3' }] } })

const histories: Record<ReportState | 'none', MachineEvent[]> = {
  none: [],
  open: [organiser('lock')],
  reported: [report],
  corrected: [report, answer],
  confirmed: [report, playerEvent('confirm', 'p2', WIN_A)],
  accepted: [report, answer, playerEvent('accept', 'p1', WIN_B)],
  conflict: [report, answer, playerEvent('reject', 'p1')],
  closed: [report, organiser('organiserResult')],
}

const reportIn = (state: ReportState | 'none'): MatchReport | undefined =>
  histories[state].reduce<MatchReport | undefined>((current, event) => {
    // The organiser closes a report with the score that is in the match by then.
    const snapshot = event.type === 'organiserResult' ? scored : reportSnapshot()
    return apply(current, event, snapshot).report
  }, undefined)

const states = Object.keys(histories) as (ReportState | 'none')[]

describe.each(states)('organiser actions on a report in state %s', (state) => {
  it('starts from that state', () => {
    expect(reportIn(state)?.state ?? 'none').toBe(state)
  })

  it('closes it with an own result, ending only a lock of the machine', () => {
    const before = reportIn(state)
    const result = apply(before, organiser('organiserResult'), scored)
    if (!before) {
      expect(result).toEqual({ report: undefined, effects: [] })
      return
    }
    const { locked, ...rest } = before
    // The lock of a conflict is final, so it stays after the result is entered.
    const keptLock = before.lockedByOrganiser || state === 'conflict' ? { locked } : {}
    expect(result.report).toEqual({
      ...rest,
      ...keptLock,
      state: 'closed',
      closedAt: atMinute(20),
    })
    expect(result.effects).toEqual([
      expect.objectContaining({ type: 'log' }),
      { type: 'notifyPlayers', to: ['p1', 'p2'], notice: 'finalResult' },
    ])
  })

  it('discards what players sent', () => {
    const before = reportIn(state)
    const result = apply(before, organiser('discard'))
    // A bare lock holds nothing a player sent, and a conflict is final.
    const isKept = state === 'open' || state === 'conflict'
    expect(result.report).toBe(isKept ? before : undefined)
    const noticeCount = before?.first && state !== 'conflict' ? 1 : 0
    expect(result.effects.filter((effect) => effect.type === 'notifyPlayers')).toHaveLength(
      noticeCount,
    )
  })

  it('locks it and keeps the state; players are refused', () => {
    const locked = apply(reportIn(state), organiser('lock')).report
    expect(locked).toMatchObject({ state: state === 'none' ? 'open' : state, locked: true })
    const attempt = apply(locked, playerEvent('report', 'p2', { sets: [{ a: '21', b: '0' }] }))
    expect(attempt).toEqual({ report: locked, effects: [], refusal: 'locked' })
  })

  it('unlocks it and keeps the state, except for a conflict', () => {
    const locked = apply(reportIn(state), organiser('lock')).report
    const unlocked = apply(locked, organiser('unlock')).report
    if (state === 'conflict') {
      expect(unlocked).toBe(locked)
      return
    }
    expect(unlocked?.locked).toBeUndefined()
    const expected = state === 'open' || state === 'none' ? undefined : state
    expect(unlocked?.state).toBe(expected)
  })
})

describe('organiser actions', () => {
  it('changes nothing when locking twice or unlocking an unlocked match', () => {
    const locked = run([organiser('lock')])
    expect(apply(locked, organiser('lock'))).toEqual({ report: locked, effects: [] })
    const reported = run([report])
    expect(apply(reported, organiser('unlock'))).toEqual({ report: reported, effects: [] })
  })

  it('opens the match for players again when the organiser removes the score', () => {
    const closed = apply(run([report]), organiser('organiserResult'), scored).report
    expect(apply(closed, organiser('organiserResult')).report).toBeUndefined()
  })

  it('closes on an unfinished score without announcing a final result', () => {
    const typing = reportSnapshot({ match: { sets: [{ a: '21', b: '' }] } })
    const result = apply(run([report]), organiser('organiserResult'), typing)
    expect(result.report?.state).toBe('closed')
    expect(result.effects.map((effect) => effect.type)).toEqual(['log'])
  })

  it('keeps players out of a decided report without a lock', () => {
    const states = ['confirmed', 'accepted', 'closed'] as const
    states.forEach((state) => {
      const before = reportIn(state)
      const result = apply(before, playerEvent('report', 'p2', { sets: [{ a: '21', b: '0' }] }))
      expect(result).toEqual({ report: before, effects: [], refusal: 'not-allowed' })
    })
  })

  it('clears the report of a changed pairing and tells those who reported', () => {
    const gone = reportSnapshot({ match: { id: 'm2' } })
    const result = apply(run([report, answer]), { type: 'pairingChanged', at: atMinute(3) }, gone)
    expect(result.report).toBeUndefined()
    expect(result.effects).toContainEqual({
      type: 'notifyPlayers',
      to: ['p1', 'p2'],
      notice: 'organiserHandling',
    })
    expect(apply(undefined, { type: 'pairingChanged', at: atMinute(3) }, gone).effects).toEqual([])
  })
})

describe('a lock the organiser set', () => {
  const enterAndRemove = (before: MatchReport | undefined) => {
    const closed = apply(before, organiser('organiserResult'), scored).report
    return apply(closed, organiser('organiserResult')).report
  }
  const lockOnly = { state: 'open', locked: true, lockedByOrganiser: true }

  it.each(['open', 'reported'] as const)('survives entering and removing a score (%s)', (state) => {
    const locked = apply(reportIn(state), organiser('lock')).report
    expect(enterAndRemove(locked)).toEqual(lockOnly)
  })

  it('stays as it is when there is no score to remove', () => {
    const locked = run([organiser('lock')])
    expect(apply(locked, organiser('organiserResult'))).toEqual({ report: locked, effects: [] })
  })

  it('survives discarding the report', () => {
    const locked = apply(reportIn('reported'), organiser('lock')).report
    expect(apply(locked, organiser('discard')).report).toEqual(lockOnly)
  })

  it('is gone after unlocking', () => {
    const unlocked = apply(apply(run([report]), organiser('lock')).report, organiser('unlock'))
    expect(unlocked.report).not.toHaveProperty('locked')
    expect(unlocked.report).not.toHaveProperty('lockedByOrganiser')
  })
})

describe('a conflict', () => {
  const conflict = () => reportIn('conflict')
  const resolved = () => apply(conflict(), organiser('organiserResult'), scored).report

  it.each(['lock', 'unlock', 'discard'] as const)('cannot be changed by %s', (type) => {
    expect(apply(conflict(), organiser(type))).toEqual({ report: conflict(), effects: [] })
  })

  it('is settled by a result, which keeps the lock without the organiser flag', () => {
    expect(resolved()).toMatchObject({ state: 'closed', locked: true })
    expect(resolved()).not.toHaveProperty('lockedByOrganiser')
  })

  it('stays final once settled', () => {
    expect(hasFinalLock(resolved())).toBe(true)
    ;(['lock', 'unlock', 'discard'] as const).forEach((type) => {
      expect(apply(resolved(), organiser(type))).toEqual({ report: resolved(), effects: [] })
    })
  })

  it('does not reopen for players when the result is removed again', () => {
    const removed = apply(resolved(), organiser('organiserResult')).report
    expect(removed).toMatchObject({ state: 'conflict', locked: true })
    expect(removed).not.toHaveProperty('closedAt')
    expect(removed?.first).toEqual(conflict()?.first)
  })

  it('stays when an organiser edit leaves no score in the match', () => {
    expect(apply(conflict(), organiser('organiserResult'))).toEqual({
      report: conflict(),
      effects: [],
    })
  })

  it('has no final lock when only the organiser locked the match', () => {
    const locked = apply(reportIn('reported'), organiser('lock')).report
    expect(hasFinalLock(locked)).toBe(false)
    expect(hasFinalLock(reportIn('closed'))).toBe(false)
  })

  it('is dropped with its report when the pairing changes', () => {
    const gone = reportSnapshot({ match: { id: 'm2' } })
    const result = apply(conflict(), { type: 'pairingChanged', at: atMinute(3) }, gone)
    expect(result.report).toBeUndefined()
  })
})

describe('system actions in the log', () => {
  it.each([
    ['overdueCheck', 'overdue'],
    ['pairingChanged', 'pairingChanged'],
  ] as const)('are not attributed to the organiser (%s)', (type, action) => {
    const result = apply(run([report]), { type, at: atMinute(30) })
    expect(result.effects).toContainEqual({
      type: 'log',
      entry: { at: atMinute(30), actor: { kind: 'system' }, action, matchId: 'm1' },
    })
  })
})

describe('overdue reports', () => {
  it('reminds nobody of a pairing that changed', () => {
    const before = run([report])
    const swapped = reportSnapshot({ match: { b: 'p3' } })
    const result = apply(before, { type: 'overdueCheck', at: atMinute(60) }, swapped)
    expect(result).toEqual({ report: before, effects: [] })
  })

  const check = (minute: number): MachineEvent => ({ type: 'overdueCheck', at: atMinute(minute) })

  it.each([
    ['reported', [report], 'p2'],
    ['corrected', [report, answer], 'p1'],
  ])('tells the organiser once and reminds the silent side (%s)', (state, history, silent) => {
    const result = apply(run(history), check(11))
    expect(result.report).toMatchObject({ state, overdueNotifiedAt: atMinute(11) })
    expect(result.effects.slice(1)).toEqual([
      { type: 'notifyOrganiser', notice: 'overdue' },
      { type: 'notifyPlayers', to: [silent], notice: 'reminder' },
    ])
    expect(apply(result.report, check(30))).toEqual({ report: result.report, effects: [] })
  })

  it('waits for the whole limit', () => {
    const before = run([report])
    expect(apply(before, check(10)).report).toBe(before)
  })

  it('gives a correction its own limit', () => {
    const overdue = apply(run([report]), check(11)).report
    const late = { ...answer, at: atMinute(12) }
    const corrected = apply(overdue, late).report
    expect(corrected?.overdueNotifiedAt).toBeUndefined()
    expect(apply(corrected, check(21)).effects).toEqual([])
    expect(apply(corrected, check(22)).effects).not.toEqual([])
  })

  it.each(states.filter((state) => state !== 'reported' && state !== 'corrected'))(
    'ignores state %s',
    (state) => {
      const before = reportIn(state)
      expect(apply(before, check(60))).toEqual({ report: before, effects: [] })
    },
  )

  it('ignores locked reports, scored matches and a missing limit', () => {
    const before = run([report])
    const locked = run([report, organiser('lock')])
    expect(apply(locked, check(60)).effects).toEqual([])
    expect(apply(before, check(60), scored).effects).toEqual([])
    const noLimit = reportSnapshot({ snapshot: { reportOverdueMinutes: undefined } })
    expect(apply(before, check(60), noLimit).effects).toEqual([])
  })
})
