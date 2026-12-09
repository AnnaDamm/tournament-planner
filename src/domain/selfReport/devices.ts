import type { DeviceRegistration, ParticipantId, SelfReportState } from '../types'
import { capDevices } from './limits'
import { withoutRefusalsOfRemoved } from './refusals'
import { revokeDevices } from './revoke'

export type DeviceStatus =
  | { kind: 'none' }
  | { kind: 'registered'; deviceId: string; since: string; label?: string }
  | { kind: 'revoked'; since: string }

export const getDeviceStatus = (
  section: SelfReportState | undefined,
  participantId: ParticipantId,
): DeviceStatus => {
  const devices = section?.devices[participantId] ?? []
  const active = devices.findLast((device) => !device.revokedAt)
  if (active) {
    const { deviceId, pairedAt, label } = active
    return { kind: 'registered', deviceId, since: pairedAt, label }
  }
  const revokedAt = devices.at(-1)?.revokedAt
  return revokedAt ? { kind: 'revoked', since: revokedAt } : { kind: 'none' }
}

const activeIdsOf = (devices: DeviceRegistration[]) =>
  devices.filter((device) => !device.revokedAt).map((device) => device.deviceId)

export const revokeParticipantDevices = (
  section: SelfReportState,
  participantId: ParticipantId,
  at: string,
) => revokeDevices(section, activeIdsOf(section.devices[participantId] ?? []), at)

/**
 * Revokes the devices of everybody who is no longer a participant and forgets their refusals,
 * which only their phones could see.
 */
export const revokeDevicesOfRemovedParticipants = (
  section: SelfReportState,
  participantIds: ParticipantId[],
  at: string,
) => {
  const remaining = new Set(participantIds)
  const removed = Object.entries(section.devices).filter(([id]) => !remaining.has(id))
  const ids = removed.flatMap(([, devices]) => activeIdsOf(devices))
  return withoutRefusalsOfRemoved(revokeDevices(section, ids, at), participantIds)
}

type NewRegistration = {
  participantId: ParticipantId
  device: DeviceRegistration
  /** The devices the host revoked when it paired this one. */
  replacedIds: string[]
}

/** One device per participant: the new one replaces whatever was registered before. */
export const registerDevice = (
  section: SelfReportState,
  { participantId, device, replacedIds }: NewRegistration,
): SelfReportState => {
  const previousIds = activeIdsOf(section.devices[participantId] ?? [])
  const revoked = revokeDevices(section, [...previousIds, ...replacedIds], device.pairedAt)
  const devices = capDevices([...(revoked.devices[participantId] ?? []), device])
  return { ...revoked, devices: { ...revoked.devices, [participantId]: devices } }
}
