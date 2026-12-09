import { describe, expect, it } from 'vitest'
import {
  apply,
  atMinute,
  OTHER_WIN_A,
  playerEvent,
  reportSnapshot,
  run,
  score,
  WIN_A,
  WIN_B,
} from '../../test/reportMachine'
import type { MatchSide } from '../types'
import { MAX_SUPERSEDED_SUBMISSIONS } from './limits'
import type { Transition } from './machineTypes'

const notices = ({ effects }: Transition) =>
  effects.flatMap((effect) => {
    if (effect.type === 'notifyOrganiser') {
      return [`organiser: ${effect.notice}`]
    }
    return effect.type === 'notifyPlayers' ? [`${effect.to.join(',')}: ${effect.notice}`] : []
  })

const logged = ({ effects }: Transition) =>
  effects.flatMap((effect) => (effect.type === 'log' ? [effect.entry.action] : []))

const applied = ({ effects }: Transition) =>
  effects.flatMap((effect) => (effect.type === 'applyResult' ? [effect.match] : []))

/** Both role assignments: who reports first and who answers. */
const roles: { x: string; y: string; side: MatchSide }[] = [
  { x: 'p1', y: 'p2', side: 'a' },
  { x: 'p2', y: 'p1', side: 'b' },
]

describe.each(roles)('double opt-in, $x reports first', ({ x, y, side }) => {
  const reported = () => run([playerEvent('report', x, WIN_A, { submissionId: 'first' })])
  const corrected = () =>
    run([
      playerEvent('report', x, WIN_A, { submissionId: 'first' }),
      playerEvent('report', y, WIN_B, { submissionId: 'second' }),
    ])

  it('starts as reported and asks the opponent to confirm', () => {
    const result = apply(undefined, playerEvent('report', x, WIN_A, { submissionId: 'first' }))
    expect(result.report).toEqual({
      state: 'reported',
      first: { side, by: x, entry: WIN_A, at: atMinute(1), submissionId: 'first' },
      sides: { a: ['p1'], b: ['p2'] },
    })
    expect(notices(result)).toEqual([`${y}: confirmRequested`])
    expect(logged(result)).toEqual(['report'])
  })

  it('is confirmed by the opponent, which applies the result', () => {
    const result = apply(reported(), playerEvent('confirm', y, WIN_A))
    expect(result.report?.state).toBe('confirmed')
    expect(applied(result)).toEqual([
      expect.objectContaining({ id: 'm1', sets: WIN_A.sets, scoreA: '21', scoreB: '15' }),
    ])
    expect(notices(result)).toEqual(['organiser: resultConfirmed', 'p1,p2: resultAccepted'])
    expect(logged(result)).toEqual(['confirm'])
  })

  it('is confirmed when the opponent reports the same, however it is written', () => {
    const same = {
      sets: [
        { a: '021', b: ' 15' },
        { a: '', b: '' },
      ],
    }
    const result = apply(reported(), playerEvent('report', y, same))
    expect(result.report?.state).toBe('confirmed')
    expect(result.report?.correction).toBeUndefined()
    expect(applied(result)).toHaveLength(1)
  })

  it('is corrected when the opponent reports something else', () => {
    const result = apply(reported(), playerEvent('report', y, WIN_B))
    expect(result.report).toMatchObject({ state: 'corrected', correction: { by: y, entry: WIN_B } })
    expect(notices(result)).toEqual([`${x}: correctionRequested`])
    expect(logged(result)).toEqual(['correct'])
    expect(applied(result)).toEqual([])
  })

  it('lets the reporter change the values before the opponent answered', () => {
    const change = playerEvent('report', x, OTHER_WIN_A, { submissionId: 'new', at: atMinute(5) })
    const result = apply(reported(), change)
    expect(result.report).toMatchObject({
      state: 'reported',
      // The opponent has been waiting since the first report.
      first: { entry: OTHER_WIN_A, submissionId: 'new', at: atMinute(1) },
    })
    expect(notices(result)).toEqual([`${y}: confirmRequested`])
  })

  it('only records the id when the reporter sends the same values again', () => {
    const result = apply(reported(), playerEvent('report', x, WIN_A, { submissionId: 'again' }))
    expect(result.report?.first?.submissionId).toBe('again')
    expect(result.effects).toEqual([])
  })

  it('applies the correction when the reporter accepts it', () => {
    const result = apply(corrected(), playerEvent('accept', x, WIN_B))
    expect(result.report?.state).toBe('accepted')
    expect(applied(result)).toEqual([expect.objectContaining({ sets: WIN_B.sets })])
    expect(notices(result)).toEqual(['organiser: correctionAccepted', 'p1,p2: resultAccepted'])
    expect(logged(result)).toEqual(['accept'])
  })

  it('counts a report of the corrected values as accepting them', () => {
    const result = apply(corrected(), playerEvent('report', x, WIN_B))
    expect(result.report?.state).toBe('accepted')
    expect(applied(result)).toHaveLength(1)
  })

  const expectConflict = (result: Transition) => {
    expect(result.report).toMatchObject({
      state: 'conflict',
      locked: true,
      first: { entry: WIN_A },
      correction: { entry: WIN_B },
    })
    expect(notices(result)).toEqual(['organiser: conflict', 'p1,p2: comeToDesk'])
    expect(applied(result)).toEqual([])
  }

  it('ends in a conflict when the reporter rejects the correction', () => {
    const result = apply(corrected(), playerEvent('reject', x))
    expectConflict(result)
    expect(logged(result)).toEqual(['reject'])
  })

  it('ends in a conflict when the reporter answers with third values', () => {
    expectConflict(apply(corrected(), playerEvent('report', x, OTHER_WIN_A)))
  })

  it('keeps waiting when the reporter only repeats their own values', () => {
    const result = apply(corrected(), playerEvent('report', x, WIN_A, { submissionId: 'again' }))
    expect(result.report).toMatchObject({ state: 'corrected', first: { submissionId: 'again' } })
    expect(result.effects).toEqual([])
  })

  it('allows exactly one correction (then other values)', () => {
    expectConflict(apply(corrected(), playerEvent('report', y, OTHER_WIN_A)))
  })

  it('counts a correction with the values of the first report as a confirmation', () => {
    const result = apply(corrected(), playerEvent('report', y, WIN_A, { submissionId: 'third' }))
    expect(result.report?.state).toBe('confirmed')
    expect(result.report?.first?.entry).toEqual(WIN_A)
    expect(result.report).not.toHaveProperty('correction')
    expect(result.report).not.toHaveProperty('locked')
    expect(applied(result)).toEqual([expect.objectContaining({ sets: WIN_A.sets })])
    expect(notices(result)).toEqual(['organiser: resultConfirmed', 'p1,p2: resultAccepted'])
    expect(logged(result)).toEqual(['confirm'])
  })

  it('compares the repeated values as written, not as spelled', () => {
    const spelled = { sets: [{ a: '021', b: ' 15' }] }
    const result = apply(corrected(), playerEvent('report', y, spelled, { submissionId: 'third' }))
    expect(result.report?.state).toBe('confirmed')
  })

  it('ignores a late copy of the replaced correction after the confirmation', () => {
    const second = playerEvent('report', y, WIN_B, { submissionId: 'second' })
    const confirmed = apply(corrected(), playerEvent('report', y, WIN_A, { submissionId: 'third' }))
    expect(apply(confirmed.report, second)).toEqual({ report: confirmed.report, effects: [] })
  })

  it('does not apply the confirmation twice when it is sent again', () => {
    const again = playerEvent('report', y, WIN_A, { submissionId: 'third' })
    const confirmed = apply(corrected(), again)
    expect(apply(confirmed.report, again)).toEqual({ report: confirmed.report, effects: [] })
  })

  it('does not count the same correction again', () => {
    const result = apply(corrected(), playerEvent('report', y, WIN_B, { submissionId: 'again' }))
    expect(result.report).toMatchObject({
      state: 'corrected',
      correction: { submissionId: 'again' },
    })
    expect(result.effects).toEqual([])
  })

  it('does not let a side agree to its own values', () => {
    expect(apply(reported(), playerEvent('confirm', x, WIN_A)).refusal).toBe('not-allowed')
    expect(apply(corrected(), playerEvent('accept', y, WIN_B)).refusal).toBe('not-allowed')
    expect(apply(corrected(), playerEvent('reject', y)).refusal).toBe('not-allowed')
  })

  it.each([undefined, OTHER_WIN_A])('refuses agreeing to outdated values: %o', (seen) => {
    const before = reported()
    const confirm = apply(before, playerEvent('confirm', y, seen))
    expect(confirm).toEqual({ report: before, effects: [], refusal: 'stale-entry' })
    expect(apply(corrected(), playerEvent('accept', x, seen)).refusal).toBe('stale-entry')
  })

  it('refuses rejecting outdated values', () => {
    expect(apply(corrected(), playerEvent('reject', x, OTHER_WIN_A)).refusal).toBe('stale-entry')
  })

  it.each(['accept', 'reject'] as const)('has nothing to %s before a correction', (type) => {
    expect(apply(reported(), playerEvent(type, y, WIN_A)).refusal).toBe('not-allowed')
  })

  it('cannot confirm once there is a correction', () => {
    expect(apply(corrected(), playerEvent('confirm', x, WIN_B)).refusal).toBe('not-allowed')
  })
})

describe('repeated submissions', () => {
  const report = playerEvent('report', 'p1', WIN_A, { submissionId: 'first' })
  const answer = playerEvent('report', 'p2', WIN_B, { submissionId: 'second' })

  it.each([
    ['the report', [report], report],
    ['the report after a correction', [report, answer], report],
    ['the correction', [report, answer], answer],
    [
      'the replaced correction after it became a confirmation',
      [report, answer, playerEvent('report', 'p2', WIN_A, { submissionId: 'third' })],
      answer,
    ],
    ['a confirmation', [report, playerEvent('confirm', 'p2', WIN_A)], playerEvent('confirm', 'p2')],
    [
      'an identical counter-report',
      [report, playerEvent('report', 'p2', WIN_A)],
      playerEvent('report', 'p2', WIN_A),
    ],
    [
      'an acceptance',
      [report, answer, playerEvent('accept', 'p1', WIN_B)],
      playerEvent('accept', 'p1', WIN_B),
    ],
  ])('changes nothing for %s', (_name, history, repeat) => {
    const before = run(history)
    const result = apply(before, repeat)
    expect(result).toEqual({ report: before, effects: [] })
    expect(result.report).toBe(before)
  })

  it('is recognised also once the match has the result', () => {
    const before = run([report, playerEvent('confirm', 'p2', WIN_A)])
    const scored = reportSnapshot({ match: { sets: WIN_A.sets } })
    expect(apply(before, report, scored)).toEqual({ report: before, effects: [] })
  })

  it('takes a repeated rejection as the one that caused the conflict', () => {
    const rejection = playerEvent('reject', 'p1')
    const before = run([report, answer, rejection])
    expect(apply(before, rejection)).toEqual({ report: before, effects: [] })
    const another = { ...rejection, submissionId: 'other' }
    expect(apply(before, another)).toEqual({ report: before, effects: [], refusal: 'locked' })
  })

  it('needs the same participant for a known id', () => {
    const result = apply(run([report]), { ...report, participantId: 'p2', entry: WIN_B })
    expect(result.report?.state).toBe('corrected')
  })
})

describe('who may report when', () => {
  const report = playerEvent('report', 'p1', WIN_A)

  it.each([
    ['not-your-match', reportSnapshot({ match: { a: 'p3' } })],
    ['not-started', reportSnapshot({ round: { startedAt: undefined } })],
    ['sides-unknown', reportSnapshot({ match: { b: '__unknown__:2:1' } })],
    ['has-result', reportSnapshot({ match: { sets: WIN_A.sets } })],
    ['has-result', reportSnapshot({ match: { walkover: 'b' } })],
    ['unknown-match', reportSnapshot({ match: { id: 'm2' } })],
    ['disabled', reportSnapshot({ snapshot: { selfReportingEnabled: false } })],
  ])('refuses with %s', (refusal, snapshot) => {
    expect(apply(undefined, report, snapshot)).toEqual({
      report: undefined,
      effects: [],
      refusal,
    })
  })

  it('freezes open reports while self-reporting is off', () => {
    const before = run([report])
    const off = reportSnapshot({ snapshot: { selfReportingEnabled: false } })
    const result = apply(before, playerEvent('confirm', 'p2', WIN_A), off)
    expect(result).toEqual({ report: before, effects: [], refusal: 'disabled' })
    expect(apply(before, { type: 'overdueCheck', at: atMinute(60) }, off).report).toBe(before)
    // Switched on again, the report is still there.
    expect(apply(before, playerEvent('confirm', 'p2', WIN_A)).report?.state).toBe('confirmed')
  })

  const teams = reportSnapshot({
    match: { a: 'side-a', b: 'side-b', lineupA: ['p1', 'p3'], lineupB: ['p2', 'p4'] },
  })

  it('lets any member of a drawn lineup act for the side, but not confirm it', () => {
    const first = apply(undefined, report, teams)
    expect(notices(first)).toEqual(['p2,p4: confirmRequested'])
    const own = apply(first.report, playerEvent('confirm', 'p3', WIN_A), teams)
    expect(own.refusal).toBe('not-allowed')
    const other = apply(first.report, playerEvent('confirm', 'p4', WIN_A), teams)
    expect(notices(other)).toEqual(['organiser: resultConfirmed', 'p1,p3,p2,p4: resultAccepted'])
  })

  it('treats a report of a teammate like one of the reporting side', () => {
    const result = apply(run([report], teams), playerEvent('report', 'p3', OTHER_WIN_A), teams)
    expect(result.report).toMatchObject({ state: 'reported', first: { by: 'p3' } })
  })

  it('does not let a new opponent confirm after participants were swapped', () => {
    const before = run([report])
    const swapped = reportSnapshot({ match: { a: 'p3' } })
    const confirm = apply(before, playerEvent('confirm', 'p2', WIN_A), swapped)
    expect(confirm.refusal).toBe('not-allowed')
    expect(confirm.report).toBe(before)
    const fresh = apply(before, playerEvent('report', 'p2', WIN_B), swapped)
    expect(fresh.report).toMatchObject({ state: 'reported', first: { by: 'p2' } })
  })
})

describe('reports of another pairing', () => {
  const before = () => run([playerEvent('report', 'p1', WIN_A)])
  const lineups = (lineupA: string[], lineupB: string[]) =>
    reportSnapshot({ match: { a: 'side-a', b: 'side-b', lineupA, lineupB } })

  it('are stale when only the opponent was replaced', () => {
    const replaced = reportSnapshot({ match: { b: 'p3' } })
    const old = before()
    const confirm = apply(old, playerEvent('confirm', 'p3', WIN_A), replaced)
    expect(confirm).toEqual({ report: old, effects: [], refusal: 'not-allowed' })
    const fresh = apply(old, playerEvent('report', 'p3', WIN_A), replaced)
    expect(fresh.report).toMatchObject({ state: 'reported', first: { by: 'p3', side: 'b' } })
    expect(fresh.report?.sides).toEqual({ a: ['p1'], b: ['p3'] })
  })

  it('are stale when somebody of a lineup moved to the other side', () => {
    const drawn = lineups(['p1', 'p3'], ['p2', 'p4'])
    const old = run([playerEvent('report', 'p1', WIN_A)], drawn)
    const moved = lineups(['p1', 'p4'], ['p2', 'p3'])
    const confirm = apply(old, playerEvent('confirm', 'p2', WIN_A), moved)
    expect(confirm.refusal).toBe('not-allowed')
  })

  it('are not stale when a lineup is only listed in another order', () => {
    const old = run([playerEvent('report', 'p1', WIN_A)], lineups(['p1', 'p3'], ['p2', 'p4']))
    const reordered = lineups(['p3', 'p1'], ['p4', 'p2'])
    const confirm = apply(old, playerEvent('confirm', 'p2', WIN_A), reordered)
    expect(confirm.report?.state).toBe('confirmed')
  })

  it('are recognised by their senders when no sides were stored', () => {
    const { sides: _sides, ...old } = before() ?? { state: 'reported' as const }
    expect(apply(old, playerEvent('confirm', 'p2', WIN_A)).report?.state).toBe('confirmed')
    const swapped = reportSnapshot({ match: { a: 'p3' } })
    const confirm = apply(old, playerEvent('confirm', 'p2', WIN_A), swapped)
    expect(confirm.refusal).toBe('not-allowed')
  })
})

describe('late copies of replaced submissions', () => {
  const older = playerEvent('report', 'p1', WIN_A)
  const newer = playerEvent('report', 'p1', OTHER_WIN_A)

  it.each([
    ['before the opponent answered', [older, newer]],
    ['after a correction', [older, newer, playerEvent('report', 'p2', WIN_B)]],
    ['after the confirmation', [older, newer, playerEvent('confirm', 'p2', OTHER_WIN_A)]],
  ])('changes nothing %s', (_name, history) => {
    const before = run(history)
    expect(apply(before, older)).toEqual({ report: before, effects: [] })
  })

  it('also covers a replaced correction id', () => {
    const correction = playerEvent('report', 'p2', WIN_B)
    const before = run([older, correction, playerEvent('report', 'p2', WIN_B)])
    expect(apply(before, correction)).toEqual({ report: before, effects: [] })
  })

  it('remembers only the latest ids', () => {
    const many = Array.from({ length: 30 }, () => playerEvent('report', 'p1', WIN_A))
    expect(run(many)?.superseded).toHaveLength(MAX_SUPERSEDED_SUBMISSIONS)
  })
})

describe('entry validation with the scoring rules', () => {
  const sport = (sportId: 'football' | 'darts' | 'other') => {
    const { scoring } = reportSnapshot()
    return { ...scoring, sport: sportId }
  }
  const bestOfThree = reportSnapshot({ round: { format: { winningGames: 2 } } })
  const football = reportSnapshot({ snapshot: { scoring: sport('football') } })
  const knockoutFootball = reportSnapshot({
    snapshot: { scoring: sport('football') },
    round: { format: { winningGames: 1, noDraws: true } },
  })
  const darts = reportSnapshot({ snapshot: { scoring: sport('darts') } })
  const outcomes = reportSnapshot({
    snapshot: { scoring: { ...sport('other'), rules: 'outcomeOnly' } },
  })
  const games = (...scores: [number, number][]) => ({
    sets: scores.map(([a, b]) => ({ a: String(a), b: String(b) })),
  })

  it.each([
    ['nothing', undefined, reportSnapshot()],
    ['empty fields', score('', ''), reportSnapshot()],
    ['half a game', score(21, ''), reportSnapshot()],
    ['text', score('x', 'y'), reportSnapshot()],
    ['a tied set', score(20, 20), reportSnapshot()],
    ['too few sets', games([21, 1]), bestOfThree],
    ['a set after the deciding one', games([21, 1], [21, 2], [3, 21]), bestOfThree],
    ['an unfinished set in between', games([21, 1], [5, 5], [21, 2]), bestOfThree],
    ['a knockout draw', score(1, 1), knockoutFootball],
    ['a leg nobody finished', score(100, 40), darts],
    ['scores where only the winner counts', WIN_A, outcomes],
  ])('refuses %s', (_name, entry, snapshot) => {
    const result = apply(undefined, playerEvent('report', 'p1', entry), snapshot)
    expect(result.refusal).toBe('invalid-entry')
    expect(result.report).toBeUndefined()
  })

  it.each([
    ['three sets', games([21, 1], [3, 21], [21, 2]), bestOfThree],
    ['a football draw', score(1, 1), football],
    ['a darts leg', score(0, 40), darts],
    ['an outcome', { outcome: 'draw' as const }, outcomes],
  ])('accepts %s', (_name, entry, snapshot) => {
    const result = apply(undefined, playerEvent('report', 'p1', entry), snapshot)
    expect(result.report?.first?.entry).toEqual(entry)
  })

  it('stores the single score fields as one game', () => {
    const entry = { scoreA: '21', scoreB: '15' }
    const result = apply(undefined, playerEvent('report', 'p1', entry))
    expect(result.report?.first?.entry).toEqual(WIN_A)
  })

  it('refuses an invalid counter-report and keeps the report', () => {
    const before = run([playerEvent('report', 'p1', WIN_A)])
    const result = apply(before, playerEvent('report', 'p2', score(3, 3)))
    expect(result).toEqual({ report: before, effects: [], refusal: 'invalid-entry' })
  })

  it('calls the organiser when the format changed so the values no longer decide', () => {
    const before = run([playerEvent('report', 'p1', WIN_A)])
    const result = apply(before, playerEvent('confirm', 'p2', WIN_A), bestOfThree)
    expect(result.report).toMatchObject({ state: 'conflict', locked: true })
    expect(applied(result)).toEqual([])
  })
})
