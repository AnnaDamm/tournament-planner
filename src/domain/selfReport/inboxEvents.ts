import type { SelfReportState, TournamentSnapshot } from '../types'
import { registerDevice } from './devices'
import type { InboxOutcome } from './inboxOutcome'
import { MAX_DEVICE_LABEL_LENGTH } from './limits'
import { emptySelfReport } from './merge'
import { handleReport } from './reportEvents'
import { revokeDevices } from './revoke'

export type { InboxOutcome }

type DeviceEvent = {
  tournamentId: string
  participantId: string
  deviceId: string
  keyHash?: unknown
  pairedAt?: unknown
  label?: unknown
  revokedDeviceIds?: unknown
  at?: unknown
}

const sha256Hex = /^[0-9a-f]{64}$/

const isDeviceEvent = (value: unknown): value is DeviceEvent => {
  const event = value as Partial<DeviceEvent> | null
  return (
    typeof event?.tournamentId === 'string' &&
    typeof event.participantId === 'string' &&
    typeof event.deviceId === 'string'
  )
}

const stringsOf = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []

const changed = (previous: SelfReportState, next: SelfReportState): InboxOutcome =>
  next === previous ? { isHandled: true } : { isHandled: true, selfReport: next }

const handlePaired = (
  snapshot: TournamentSnapshot,
  event: DeviceEvent,
  now: string,
): InboxOutcome => {
  const section = snapshot.selfReport ?? emptySelfReport()
  const { participantId, deviceId, keyHash, label } = event
  const known = section.devices[participantId]?.some((device) => device.deviceId === deviceId)
  // The host repeats events until they are acknowledged.
  if (known || section.revokedDeviceIds.includes(deviceId)) {
    return { isHandled: true }
  }
  const replacedIds = stringsOf(event.revokedDeviceIds)
  const isParticipant = snapshot.players.some((player) => player.id === participantId)
  // A device that cannot be stored must not stay usable.
  if (!isParticipant || typeof keyHash !== 'string' || !sha256Hex.test(keyHash)) {
    return changed(section, revokeDevices(section, [deviceId, ...replacedIds], now))
  }
  const device = {
    deviceId,
    keyHash,
    pairedAt: typeof event.pairedAt === 'string' ? event.pairedAt : now,
    ...(typeof label === 'string' ? { label: label.slice(0, MAX_DEVICE_LABEL_LENGTH) } : {}),
  }
  return changed(section, registerDevice(section, { participantId, device, replacedIds }))
}

const handleUnpaired = (
  snapshot: TournamentSnapshot,
  event: DeviceEvent,
  now: string,
): InboxOutcome => {
  const section = snapshot.selfReport ?? emptySelfReport()
  const at = typeof event.at === 'string' ? event.at : now
  return changed(section, revokeDevices(section, [event.deviceId], at))
}

const isEventOf = (data: unknown, tournamentId: string): data is DeviceEvent =>
  isDeviceEvent(data) && data.tournamentId === tournamentId

const handlers = { paired: handlePaired, unpaired: handleUnpaired }

/**
 * What an event of the host's inbox means for the open tournament. Read receipts are not processed
 * yet, so they stay in the inbox, as do the events of other tournaments.
 */
export const processInboxEvent = (
  snapshot: TournamentSnapshot,
  { kind, data }: { kind: string; data: unknown },
  now: string,
): InboxOutcome => {
  // Whether a phone is online right now is not stored.
  if (kind === 'presence') {
    return { isHandled: true }
  }
  if (!isEventOf(data, snapshot.id)) {
    return { isHandled: false }
  }
  if (kind === 'report') {
    return handleReport(snapshot, data, now)
  }
  if (kind !== 'paired' && kind !== 'unpaired') {
    return { isHandled: false }
  }
  return handlers[kind](snapshot, data, now)
}
