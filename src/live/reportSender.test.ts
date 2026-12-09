import { describe, expect, it } from 'vitest'
import { makeMemoryStorage, makeRegistration } from '../test/playerFixtures'
import { makePlayerMatch, makePlayerView } from '../test/playerViewFixtures'
import type { ReportAnswer, ReportBody } from './playerApi'
import type { PlayerMatch } from './playerView'
import { createReportOutbox } from './reportOutbox'
import { createReportSender } from './reportSender'

const entry = { sets: [{ a: '1', b: '21' }] }
const otherEntry = { sets: [{ a: '2', b: '21' }] }
const registration = makeRegistration('t1')
const match = makePlayerMatch()

const setup = (...answers: ReportAnswer['kind'][]) => {
  const sent: ReportBody[] = []
  const timers: { callback: () => void; delayMs: number }[] = []
  const storage = makeMemoryStorage()
  let ids = 0
  let time = 0
  const createSender = () =>
    createReportSender({
      api: {
        sendReport: async (_registration, body) => {
          sent.push(body)
          return { kind: answers.shift() ?? 'accepted' }
        },
      },
      outbox: createReportOutbox(() => storage),
      createSubmissionId: () => `id${(ids += 1)}`,
      now: () => time,
      schedule: (callback, delayMs) => {
        timers.push({ callback, delayMs })
        return () => undefined
      },
    })
  const sender = createSender()
  const show = (next: PlayerMatch) => sender.setView(registration, makePlayerView([next]))
  const runTimer = async () => {
    const timer = timers.pop()
    time += timer?.delayMs ?? 0
    timer?.callback()
    await Promise.resolve()
  }
  const submit = (kind: 'report' | 'confirm' = 'report', values = entry) =>
    sender.submit(registration, match, { kind, entry: values })
  return { sender, createSender, sent, timers, show, submit, runTimer }
}

const idsOf = (sent: ReportBody[]) => sent.map((body) => body.submissionId)

describe('sending an entry', () => {
  it('sends a double tap only once', async () => {
    const { sent, show, submit } = setup()
    show(match)

    await Promise.all([submit(), submit()])

    expect(idsOf(sent)).toEqual(['id1'])
  })

  it('tries again under the same id after a failure', async () => {
    const { sent, show, submit, runTimer, sender } = setup('offline')
    show(match)
    await submit()
    expect(sender.getState().submissions[0].problem).toBe('offline')

    await runTimer()

    expect(idsOf(sent)).toEqual(['id1', 'id1'])
    expect(sender.getState().submissions[0].isAccepted).toBe(true)
  })

  it('keeps only the newest entry of a match', async () => {
    const { show, submit, sender } = setup('offline', 'offline')
    show(match)
    await submit()
    await submit('report', otherEntry)

    expect(sender.getState().submissions).toMatchObject([
      { submissionId: 'id2', entry: otherEntry },
    ])
  })

  it('repeats a queued entry with new states until the tournament shows it', async () => {
    const { sent, show, submit, sender } = setup()
    show(match)
    await submit()

    show({ ...match, court: 3 })
    show({
      ...match,
      report: { state: 'reported', first: { side: 'b', entry, at: 'now', submissionId: 'id1' } },
    })

    expect(idsOf(sent)).toEqual(['id1', 'id1'])
    expect(sender.getState()).toEqual({ submissions: [], drops: {} })
  })

  it('still sends the newer entry when the replaced one arrives first', async () => {
    const { sent, show, submit } = setup()
    show(match)
    await submit()
    await submit('report', otherEntry)

    show({
      ...match,
      report: { state: 'reported', first: { side: 'b', entry, at: 'now', submissionId: 'id1' } },
    })

    expect(idsOf(sent)).toEqual(['id1', 'id2', 'id2'])
  })

  it.each([
    ['other opponents', { names: { a: ['Cem'], b: ['Anna'] } }],
    ['the other side', { side: 'a' as const }],
    ['a discarded report', { lastAction: { action: 'discard' as const, at: 'now' } }],
  ])('gives an unsent entry up after %s', async (_name, change) => {
    const { sent, show, submit, sender } = setup('offline')
    show(match)
    await submit()

    show({ ...match, ...change })

    expect(sent).toHaveLength(1)
    expect(sender.getState()).toEqual({ submissions: [], drops: { m1: 'changed' } })
  })

  it.each(['hasResult', 'locked', 'rejected'] as const)('stops after %s', async (kind) => {
    const { show, submit, sender } = setup(kind)
    show(match)

    await submit()

    expect(sender.getState()).toEqual({ submissions: [], drops: { m1: kind } })
  })

  it('waits for a view after a reload before sending again', async () => {
    const { sent, submit, show } = setup('offline')
    await submit()
    expect(sent).toHaveLength(1)

    show(match)

    expect(idsOf(sent)).toEqual(['id1', 'id1'])
  })
})

describe('a repeat that fails after the host took the entry', () => {
  it.each(['tooMany', 'offline'] as const)('is tried again after %s', async (problem) => {
    const { sent, timers, show, submit, runTimer, sender } = setup('accepted', problem)
    show(match)
    await submit()
    show({ ...match, court: 3 })
    await Promise.resolve()
    expect(sender.getState().submissions[0]).toMatchObject({ isAccepted: true, problem })
    expect(timers.at(-1)?.delayMs).toBe(2_000)

    await runTimer()

    expect(idsOf(sent)).toEqual(['id1', 'id1', 'id1'])
    expect(sender.getState().submissions[0].problem).toBeUndefined()
  })
})

describe('two tabs sharing one outbox', () => {
  const delivered: PlayerMatch = {
    ...match,
    report: { state: 'reported', first: { side: 'b', entry, at: 'now', submissionId: 'id1' } },
  }

  const setupTabs = async () => {
    const { sender, createSender, show, submit } = setup()
    show(match)
    await submit()
    const otherTab = createSender()
    expect(otherTab.getState().submissions).toHaveLength(1)
    show(delivered)
    return { sender, otherTab }
  }

  it('forgets with its next view what the other one settled', async () => {
    const { otherTab } = await setupTabs()

    otherTab.setView(registration, makePlayerView([delivered]))

    expect(otherTab.getState().submissions).toEqual([])
  })

  it('reads the outbox again when told that it changed', async () => {
    const { otherTab } = await setupTabs()

    otherTab.refresh()

    expect(otherTab.getState().submissions).toEqual([])
  })
})

describe('submissions the organiser refused', () => {
  const refusalOf = (submissionId: string, reason: 'invalid-entry' | 'locked' | 'disabled') => ({
    submissionId,
    matchId: match.matchId,
    reason,
    at: 'now',
  })

  it('stops sending, forgets the submission and says why', async () => {
    const { sent, show, submit, sender } = setup()
    show(match)
    await submit()

    sender.setView(
      registration,
      makePlayerView([match], { refusals: [refusalOf('id1', 'invalid-entry')] }),
    )
    show({ ...match, court: 4 })

    expect(idsOf(sent)).toEqual(['id1'])
    expect(sender.getState()).toEqual({ submissions: [], drops: { m1: 'invalidEntry' } })
  })

  it('also covers a submission the host has accepted', async () => {
    const { show, submit, sender } = setup('accepted')
    show(match)
    await submit()
    expect(sender.getState().submissions[0].isAccepted).toBe(true)

    sender.setView(
      registration,
      makePlayerView([match], { refusals: [refusalOf('id1', 'disabled')] }),
    )

    expect(sender.getState().drops).toEqual({ m1: 'switchedOff' })
  })

  it('ignores a stale refusal of an earlier submission', async () => {
    const { sent, show, submit, sender } = setup()
    show(match)
    await submit()
    await submit('report', otherEntry)

    sender.setView(
      registration,
      makePlayerView([match], { refusals: [refusalOf('id1', 'locked')] }),
    )

    expect(sender.getState().submissions).toMatchObject([{ submissionId: 'id2' }])
    expect(sender.getState().drops).toEqual({})
    expect(idsOf(sent)).toEqual(['id1', 'id2', 'id2'])
  })

  it('does not hide a submission the tournament already shows', async () => {
    const { show, submit, sender } = setup()
    show(match)
    await submit()
    const shown = {
      ...match,
      report: {
        state: 'reported' as const,
        first: { side: 'b' as const, entry, at: 'now', submissionId: 'id1' },
      },
    }

    sender.setView(
      registration,
      makePlayerView([shown], { refusals: [refusalOf('id1', 'disabled')] }),
    )

    expect(sender.getState()).toEqual({ submissions: [], drops: {} })
  })

  it('treats a submission that caused a conflict as used', async () => {
    const { show, submit, sender } = setup('offline')
    show(match)
    await submit()
    const conflict = {
      ...match,
      locked: true,
      report: { state: 'conflict' as const, recorded: ['id1'] },
    }

    sender.setView(
      registration,
      makePlayerView([conflict], { refusals: [refusalOf('id1', 'locked')] }),
    )

    expect(sender.getState()).toEqual({ submissions: [], drops: {} })
  })

  it('lets a new entry clear the message', async () => {
    const { show, submit, sender } = setup()
    show(match)
    await submit()
    sender.setView(
      registration,
      makePlayerView([match], { refusals: [refusalOf('id1', 'locked')] }),
    )
    expect(sender.getState().drops).toEqual({ m1: 'locked' })

    await submit('report', otherEntry)

    expect(sender.getState().drops).toEqual({})
  })
})
