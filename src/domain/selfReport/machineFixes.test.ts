import { describe, expect, it } from 'vitest'
import { apply, atMinute, playerEvent, reportSnapshot, run, WIN_A } from '../../test/reportMachine'
import { reduceReport } from './machine'
import { buildMachineContext } from './machineContext'

const at = atMinute(5)
const scored = reportSnapshot({ match: { scoreA: '21', scoreB: '3' } })

describe('pairing changes and the organiser lock', () => {
  it('keeps the lock while the match exists', () => {
    const locked = run([playerEvent('report', 'p1', WIN_A), { type: 'lock', at }])

    const { report } = apply(locked, { type: 'pairingChanged', at })

    expect(report).toEqual({ state: 'open', locked: true, lockedByOrganiser: true })
    expect(apply(report, { type: 'pairingChanged', at }).report).toBe(report)
  })

  it('drops the lock with the match', () => {
    const locked = run([{ type: 'lock', at }])
    const context = buildMachineContext(reportSnapshot(), 'gone')

    expect(reduceReport(locked, { type: 'pairingChanged', at }, context).report).toBeUndefined()
  })
})

describe('late copies after a pairing change', () => {
  it('does not start a new report from a recorded submission', () => {
    const sent = playerEvent('report', 'p1', WIN_A)
    const report = run([sent])
    const swapped = reportSnapshot({ match: { b: 'p3' } })

    const transition = apply(report, sent, swapped)

    expect(transition).toEqual({ report, effects: [] })
  })
})

describe('removing a result without a report', () => {
  it('tells nobody that a report was discarded', () => {
    const closedLock = run(
      [
        { type: 'lock', at },
        { type: 'organiserResult', at },
      ],
      scored,
    )

    const transition = apply(closedLock, { type: 'organiserResult', at })

    expect(transition.effects).toEqual([])
    expect(transition.report).toEqual({ state: 'open', locked: true, lockedByOrganiser: true })
  })
})
