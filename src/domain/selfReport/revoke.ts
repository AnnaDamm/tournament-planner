import type { DeviceRegistration, SelfReportState } from '../types'
import { collectRevokedIds } from './limits'

type Revocation = { ids: Set<string>; at: string }

const markRevoked = (devices: DeviceRegistration[], { ids, at }: Revocation) => {
  const isAffected = (device: DeviceRegistration) => ids.has(device.deviceId) && !device.revokedAt
  if (!devices.some(isAffected)) {
    return devices
  }
  return devices.map((device) => (isAffected(device) ? { ...device, revokedAt: at } : device))
}

/**
 * The section with these devices revoked: marked where registered, and listed in any case so the
 * host refuses them. Unchanged parts stay the same objects, which undo relies on (see merge.ts).
 */
export const revokeDevices = (
  section: SelfReportState,
  deviceIds: string[],
  at: string,
): SelfReportState => {
  const listed = new Set(section.revokedDeviceIds)
  const revocation = { ids: new Set(deviceIds), at }
  const entries = Object.entries(section.devices).map(
    ([participantId, devices]) => [participantId, markRevoked(devices, revocation)] as const,
  )
  const isMarkingNeeded = entries.some(
    ([participantId, devices]) => devices !== section.devices[participantId],
  )
  if (!isMarkingNeeded && deviceIds.every((id) => listed.has(id))) {
    return section
  }
  return {
    ...section,
    devices: isMarkingNeeded ? Object.fromEntries(entries) : section.devices,
    revokedDeviceIds: collectRevokedIds([...section.revokedDeviceIds, ...deviceIds], []),
  }
}
