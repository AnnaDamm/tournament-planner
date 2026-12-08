import type { ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { createClientHub, createEventIds } from './serverHub'
import { createInbox, type InboxEvent } from './serverInbox'

const createTestInbox = () => {
  const hub = createClientHub({ maxClients: 1, heartbeatIntervalMs: 1000, maxBufferBytes: 1e9 })
  const inbox = createInbox({ hub, ids: createEventIds('boot'), now: () => 0 })
  /** What an organiser connecting now would receive. */
  const buffered = () => {
    let text = ''
    const response = {
      writableLength: 0,
      writeHead: () => {},
      write: (chunk: string) => (text += chunk),
      end: () => {},
      on: () => {},
    }
    inbox.connect(response as unknown as ServerResponse, undefined)
    hub.closeAll()
    return text.split('\n').filter((line) => line.startsWith('event: '))
  }
  return { inbox, buffered }
}

const event = (kind: InboxEvent['kind'], deviceId: string, submissionId?: string) => ({
  kind,
  tournamentId: 't1',
  participantId: 'anna',
  deviceId,
  submissionId,
})

const countOf = (lines: string[], kind: string) =>
  lines.filter((line) => line === `event: ${kind}`).length

describe('inbox eviction', () => {
  it('keeps pairing events when one device exceeds its cap', () => {
    const { inbox, buffered } = createTestInbox()
    inbox.push(event('paired', 'phone'))
    for (let index = 0; index < 60; index += 1) {
      inbox.push(event('report', 'phone', `s${index}`))
    }
    inbox.push(event('unpaired', 'phone'))
    const lines = buffered()
    expect(countOf(lines, 'paired')).toBe(1)
    expect(countOf(lines, 'unpaired')).toBe(1)
    expect(countOf(lines, 'report')).toBe(50)
  })

  it('keeps pairing events when the total cap is reached', () => {
    const { inbox, buffered } = createTestInbox()
    inbox.push(event('paired', 'first'))
    for (let index = 0; index < 2100; index += 1) {
      inbox.push(event('report', `device${index}`, 's'))
    }
    inbox.push(event('paired', 'last'))
    const lines = buffered()
    expect(countOf(lines, 'paired')).toBe(2)
    expect(lines).toHaveLength(2000)
  })
})
