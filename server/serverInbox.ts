import type { ServerResponse } from 'node:http'
import { formatEvent, openEventStream, type ClientHub, type EventIds } from './serverHub.js'

const maxEvents = 2000
const maxEventsPerDevice = 50
const organiserGroup = 'organiser'

export type InboxEvent = {
  kind: 'paired' | 'unpaired' | 'report' | 'delivered' | 'read' | 'presence' | 'signup'
  tournamentId: string
  participantId: string
  deviceId: string
  [detail: string]: unknown
}

type StoredEvent = { sequence: number; event: InboxEvent }

export type InboxOptions = {
  hub: ClientHub
  ids: EventIds
  now: () => number
}

const isSameDevice = (a: InboxEvent, b: InboxEvent) => a.deviceId === b.deviceId

// Losing one of these would leave the organiser's device list wrong, so they are never evicted.
// They cannot pile up: there is at most one of each per device, and every pairing needs a code.
const isLifecycle = ({ kind }: InboxEvent) => kind === 'paired' || kind === 'unpaired'

// A phone sends a report again until it sees it processed; the organiser needs it only once.
const isRepeat = (waiting: InboxEvent, incoming: InboxEvent) => {
  if (waiting.kind !== incoming.kind || !isSameDevice(waiting, incoming)) {
    return false
  }
  if (isLifecycle(incoming)) {
    return true
  }
  if (incoming.kind === 'report') {
    return waiting.submissionId === incoming.submissionId && waiting.action === incoming.action
  }
  if (incoming.kind === 'signup') {
    return waiting.signupId === incoming.signupId
  }
  const isReceipt = incoming.kind === 'delivered' || incoming.kind === 'read'
  return isReceipt && waiting.messageId === incoming.messageId
}

/** Buffers what players did until the organiser acknowledges it, and streams it to the organiser. */
export const createInbox = ({ hub, ids, now }: InboxOptions) => {
  let buffer: StoredEvent[] = []

  const evict = (oldest: StoredEvent) => {
    buffer.splice(buffer.indexOf(oldest), 1)
  }

  const makeRoom = (incoming: InboxEvent) => {
    // Only the latest presence counts; a flaky phone must not push its reports out.
    if (incoming.kind === 'presence') {
      buffer = buffer.filter(
        ({ event }) => event.kind !== 'presence' || !isSameDevice(event, incoming),
      )
    }
    const evictable = buffer.filter(({ event }) => !isLifecycle(event))
    const ofDevice = evictable.filter(({ event }) => isSameDevice(event, incoming))
    // Lifecycle events do not count against the cap of their device.
    if (!isLifecycle(incoming) && ofDevice.length >= maxEventsPerDevice) {
      evict(ofDevice[0])
    } else if (buffer.length >= maxEvents && evictable.length > 0) {
      evict(evictable[0])
    }
  }

  // The clock of the organiser's browser may differ from this one, so a sign-up says how long it
  // still lasts instead of only when it ends. Worked out again whenever the event is sent.
  const chunkOf = ({ sequence, event }: StoredEvent) => {
    const { expiresAt, ...withoutEnd } = event
    const hasEnd = event.kind === 'signup' && typeof expiresAt === 'number'
    // The end on the clock of this server is of no use to the browser, so it is not sent.
    const sent = hasEnd ? { ...withoutEnd, expiresInMs: Math.max(0, expiresAt - now()) } : event
    return formatEvent({
      id: ids.format(sequence),
      event: event.kind,
      data: JSON.stringify(sent),
    })
  }

  return {
    /** The id of the stored event, which `acknowledge` takes; undefined for a repeat. */
    push: (incoming: InboxEvent) => {
      if (buffer.some(({ event }) => isRepeat(event, incoming))) {
        return undefined
      }
      makeRoom(incoming)
      const sequence = ids.next()
      const event = { ...incoming, at: new Date(now()).toISOString() }
      const stored = { sequence, event }
      buffer.push(stored)
      hub.sendToGroup(organiserGroup, chunkOf(stored))
      return ids.format(sequence)
    },
    /** Without a Last-Event-ID of this server start, everything unacknowledged is sent. */
    connect: (response: ServerResponse, lastEventId: string | undefined) => {
      openEventStream(response)
      hub.add(response, { group: organiserGroup })
      const after = ids.parse(lastEventId) ?? 0
      const missed = buffer.filter(({ sequence }) => sequence > after)
      if (missed.length > 0) {
        // One write, so the backlog limit of the stream does not cut the replay short.
        hub.send(response, missed.map(chunkOf).join(''))
      }
    },
    /** Forgets exactly these events; ids of an earlier server start change nothing. */
    acknowledge: (eventIds: string[]) => {
      const sequences = new Set(eventIds.map((id) => ids.parse(id)))
      buffer = buffer.filter((stored) => !sequences.has(stored.sequence))
    },
  }
}

export type Inbox = ReturnType<typeof createInbox>
