import { describe, expect, it, vi } from 'vitest'
import { createInboxConsumer, readInbox } from './inboxReader'
import { createSseParser } from './sseReader'

describe('event stream parser', () => {
  it('returns events once complete and skips comments', () => {
    const parse = createSseParser()
    expect(parse(': connected\n\nid: b.1\nevent: paired\nda')).toEqual([])
    expect(parse('ta: {"a":1}\n\n: keep-alive\n\n')).toEqual([
      { id: 'b.1', event: 'paired', data: '{"a":1}' },
    ])
  })
})

const events = ['paired', 'report', 'unpaired'].map((event, index) => ({
  id: `b.${index + 1}`,
  event,
  data: '{}',
}))

const createConsumer = (isSaved = true) => {
  const acknowledgeEvents = vi.fn(async () => undefined)
  const handle = vi.fn(({ event }: { event: string }) => event !== 'report')
  const api = { acknowledgeEvents, openInbox: vi.fn() }
  const consume = createInboxConsumer({ api, handle, save: () => isSaved })
  return { consume, handle, acknowledgeEvents }
}

describe('inbox acknowledgements', () => {
  it('acknowledges the handled events, also those after one it keeps', () => {
    const { consume, acknowledgeEvents } = createConsumer()
    consume(events)
    expect(acknowledgeEvents.mock.calls).toEqual([[['b.1', 'b.3']]])
  })

  it('splits a long backlog into batches', () => {
    const { consume, acknowledgeEvents } = createConsumer()
    consume(Array.from({ length: 501 }, (_, index) => ({ ...events[0], id: `b.${index}` })))
    expect(acknowledgeEvents).toHaveBeenCalledTimes(2)
  })

  it('acknowledges nothing when the change could not be stored', () => {
    const { consume, acknowledgeEvents } = createConsumer(false)
    consume(events)
    expect(acknowledgeEvents).not.toHaveBeenCalled()
  })
})

describe('reconnecting', () => {
  it('leaves no abort listener behind after a pause', async () => {
    vi.useFakeTimers()
    const controller = new AbortController()
    const added = vi.spyOn(controller.signal, 'addEventListener')
    const removed = vi.spyOn(controller.signal, 'removeEventListener')
    const openInbox = vi.fn(async () => {
      throw new Error('offline')
    })
    const reading = readInbox({
      api: { openInbox, acknowledgeEvents: vi.fn() },
      signal: controller.signal,
      handle: () => true,
      save: () => true,
    })
    await vi.advanceTimersByTimeAsync(10_000)
    controller.abort()
    await reading

    expect(openInbox.mock.calls.length).toBeGreaterThan(2)
    expect(removed).toHaveBeenCalledTimes(added.mock.calls.length)
    vi.useRealTimers()
  })
})
