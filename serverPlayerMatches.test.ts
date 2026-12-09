import { describe, expect, it } from 'vitest'
import { playerMatches } from './serverPlayerMatches'

const submission = { side: 'a', by: 'anna', entry: {}, at: 'then', submissionId: 's1' }

const snapshot = (predicted: string) => ({
  players: [
    { id: 'anna', name: 'Anna' },
    { id: 'ben', name: 'Ben' },
  ],
  rounds: [1, 2, 3].map((number) => ({
    number,
    format: { winningGames: 1 },
    predictedStart: predicted,
    matches: [
      {
        id: `m${number}`,
        a: 'anna',
        b: 'ben',
        scoreA: number === 1 ? '21' : '',
        scoreB: number === 1 ? '9' : '',
      },
    ],
  })),
  selfReport: { reports: { m1: { state: 'confirmed', first: submission } }, log: [] },
})

const viewsAt = (predicted: string) => playerMatches(snapshot(predicted), 'anna')

describe('the matches sent to a phone', () => {
  it('keeps past matches compact', () => {
    const [past] = viewsAt('2026-01-01T10:00:00.000Z')

    expect(past).toMatchObject({ result: { scoreA: '21', scoreB: '9' } })
    expect(past.report).toEqual({ state: 'confirmed' })
    expect(past).not.toHaveProperty('predictedStart')
    expect(past).not.toHaveProperty('lastAction')
  })

  it('gives only the next open match a start time, rounded to five minutes', () => {
    const [, next, later] = viewsAt('2026-01-01T10:06:10.000Z')

    expect(next).toMatchObject({ predictedStart: '2026-01-01T10:05:00.000Z' })
    expect(later).not.toHaveProperty('predictedStart')
  })

  it('gives the start time to the next match after a running one', () => {
    const predicted = '2026-01-01T10:05:00.000Z'
    const { rounds, ...rest } = snapshot(predicted)
    const [first, second, third] = rounds
    const running = { ...second, startedAt: predicted }
    const [, current, next] = playerMatches({ ...rest, rounds: [first, running, third] }, 'anna')

    expect(current).not.toHaveProperty('predictedStart')
    expect(next).toMatchObject({ predictedStart: predicted })
  })

  it('does not change when a prediction moves a little', () => {
    const before = JSON.stringify(viewsAt('2026-01-01T10:04:00.000Z'))

    expect(JSON.stringify(viewsAt('2026-01-01T10:06:00.000Z'))).toBe(before)
  })

  it('names the own used submissions that the report no longer shows', () => {
    const base = snapshot('2026-01-01T10:00:00.000Z')
    const superseded = [
      { by: 'anna', submissionId: 'a1' },
      { by: 'ben', submissionId: 'b1' },
    ]
    const conflict = { state: 'conflict', locked: true, first: submission, superseded }
    const reports = { ...base.selfReport.reports, m2: conflict }
    const views = playerMatches({ ...base, selfReport: { reports, log: [] } }, 'anna')

    expect(views[1].report).toMatchObject({ state: 'conflict', recorded: ['a1'] })
  })
})
