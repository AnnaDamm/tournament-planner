import { describe, expect, it, vi } from 'vitest'
import { createInboxConsumer } from './inboxReader'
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
  it('handles every event but stops acknowledging before the first one it keeps', () => {
    const { consume, handle, acknowledgeEvents } = createConsumer()
    consume(events)
    consume([{ id: 'b.4', event: 'paired', data: '{}' }])
    expect(handle).toHaveBeenCalledTimes(4)
    expect(acknowledgeEvents.mock.calls).toEqual([['b.1']])
  })

  it('acknowledges nothing when the change could not be stored', () => {
    const { consume, acknowledgeEvents } = createConsumer(false)
    consume(events)
    expect(acknowledgeEvents).not.toHaveBeenCalled()
  })
})
