import type { DeviceRegistration, SelfReportState, TournamentSnapshot } from '../types'
import { publicSnapshot } from './publicSnapshot'

/** The snapshot with this private section, or with none (and no empty key) when undefined. */
export const withSelfReport = (
  snapshot: TournamentSnapshot,
  selfReport: SelfReportState | undefined,
): TournamentSnapshot => (selfReport ? { ...snapshot, selfReport } : publicSnapshot(snapshot))

/** Reports and log without devices and messages; undefined when nothing is left. */
const reportHistory = (selfReport: SelfReportState | undefined): SelfReportState | undefined => {
  if (!selfReport) {
    return undefined
  }
  const { reports, log } = selfReport
  if (Object.keys(reports).length === 0 && log.length === 0) {
    return undefined
  }
  return { devices: {}, reports, log, messages: [] }
}

/**
 * For files and copies of a tournament: device registrations and messages belong to the
 * tournament they were made in and must not travel with it.
 */
export const withoutDeviceData = (snapshot: TournamentSnapshot): TournamentSnapshot =>
  withSelfReport(snapshot, reportHistory(snapshot.selfReport))

/**
 * The private section after an import replaced the content of a tournament. Reports and log come
 * with the content; devices and messages stay only when it is the same tournament again.
 */
export const selfReportAfterImport = (
  current: TournamentSnapshot,
  incoming: TournamentSnapshot,
): SelfReportState | undefined => {
  const imported = reportHistory(incoming.selfReport)
  const kept = incoming.id === current.id ? current.selfReport : undefined
  if (!kept) {
    return imported
  }
  return {
    devices: kept.devices,
    messages: kept.messages,
    reports: imported?.reports ?? {},
    log: imported?.log ?? [],
  }
}

const findRevocations = (selfReport: SelfReportState | undefined) => {
  const devices = Object.values(selfReport?.devices ?? {}).flat()
  return new Map(
    devices.flatMap((device) => (device.revokedAt ? [[device.deviceId, device.revokedAt]] : [])),
  )
}

/** Restores an older section without making a device valid again that was revoked since. */
export const keepRevocations = (
  restored: SelfReportState | undefined,
  current: SelfReportState | undefined,
): SelfReportState | undefined => {
  const revocations = findRevocations(current)
  if (!restored || revocations.size === 0) {
    return restored
  }
  const revoke = (device: DeviceRegistration) => {
    const revokedAt = device.revokedAt ?? revocations.get(device.deviceId)
    return revokedAt ? { ...device, revokedAt } : device
  }
  const devices = Object.fromEntries(
    Object.entries(restored.devices).map(([participantId, list]) => [
      participantId,
      list.map(revoke),
    ]),
  )
  return { ...restored, devices }
}
