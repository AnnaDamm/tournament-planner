import type { ServerResponse } from 'node:http'
import type { Device } from './serverDevices.js'
import { formatEvent, openEventStream, type ClientHub, type EventIds } from './serverHub.js'

export const maxStreamsPerDevice = 2
const maxReplayEvents = 32
const maxReplayBytes = 64 * 1024

type StoredEvent = { sequence: number; chunk: string }
type Channel = { state: string; events: StoredEvent[] }

export type PlayerStreamsOptions = {
  hub: ClientHub
  ids: EventIds
  onPresence: (device: Device, online: boolean) => void
}

const trim = (events: StoredEvent[]) => {
  let kept = events.slice(-maxReplayEvents)
  const size = () => kept.reduce((total, { chunk }) => total + Buffer.byteLength(chunk), 0)
  // The newest event is always kept, whatever its size.
  while (kept.length > 1 && size() > maxReplayBytes) {
    kept = kept.slice(1)
  }
  return kept
}

/** The event streams of the paired devices, with a short history for reconnects. */
export const createPlayerStreams = ({ hub, ids, onPresence }: PlayerStreamsOptions) => {
  const channels = new Map<string, Channel>()

  /** Sends the view to the device's streams if it differs from the last one. */
  const publish = (deviceId: string, state: string) => {
    const channel = channels.get(deviceId) ?? { state: '', events: [] }
    channels.set(deviceId, channel)
    if (channel.state === state) {
      return
    }
    channel.state = state
    const sequence = ids.next()
    const chunk = formatEvent({ id: ids.format(sequence), event: 'state', data: state })
    channel.events = trim([...channel.events, { sequence, chunk }])
    hub.sendToGroup(deviceId, chunk)
  }

  // Without a Last-Event-ID of this server start the current state is enough.
  const eventsSince = (deviceId: string, lastEventId: string | undefined) => {
    const events = channels.get(deviceId)?.events ?? []
    const after = ids.parse(lastEventId)
    if (after === null) {
      return events.slice(-1)
    }
    return events.filter(({ sequence }) => sequence > after)
  }

  return {
    publish,
    isFull: (deviceId: string) =>
      // A device at its own limit replaces a stream, which needs no free slot.
      hub.isFull() && hub.groupSize(deviceId) < maxStreamsPerDevice,
    /** The devices that have connected since the start and are not revoked. */
    knownDeviceIds: () => [...channels.keys()],
    /** The devices with an open stream right now. */
    onlineDeviceIds: () => [...channels.keys()].filter((deviceId) => hub.groupSize(deviceId) > 0),
    connect: (
      response: ServerResponse,
      device: Device,
      { state, lastEventId }: { state: string; lastEventId: string | undefined },
    ) => {
      const { deviceId } = device
      publish(deviceId, state)
      const wasOffline = hub.groupSize(deviceId) === 0
      openEventStream(response)
      hub.add(response, {
        group: deviceId,
        onClose: () => {
          if (hub.groupSize(deviceId) === 0) {
            onPresence(device, false)
          }
        },
      })
      const missed = eventsSince(deviceId, lastEventId)
      if (missed.length > 0) {
        hub.send(response, missed.map(({ chunk }) => chunk).join(''))
      }
      if (wasOffline) {
        onPresence(device, true)
      }
    },
    /** Ends the streams, for example while another tournament is open; a reconnect is refused. */
    disconnect: (deviceId: string) => hub.endGroup(deviceId),
    revoke: (deviceId: string) => {
      hub.endGroup(deviceId, formatEvent({ event: 'revoked', data: '{}' }))
      channels.delete(deviceId)
    },
  }
}

export type PlayerStreams = ReturnType<typeof createPlayerStreams>
