import type { SelfReportState, TournamentSnapshot } from '../types'
import { collectRevokedIds } from './limits'
import { emptySelfReport } from './merge'
import { publicSnapshot } from './publicSnapshot'

/** The snapshot with this private section, or with none (and no empty key) when undefined. */
export const withSelfReport = (
  snapshot: TournamentSnapshot,
  selfReport: SelfReportState | undefined,
): TournamentSnapshot => (selfReport ? { ...snapshot, selfReport } : publicSnapshot(snapshot))

/** Reports and log without any device data or messages; undefined when nothing is left. */
const reportHistory = (selfReport: SelfReportState | undefined): SelfReportState | undefined => {
  if (!selfReport) {
    return undefined
  }
  const { reports, log } = selfReport
  if (Object.keys(reports).length === 0 && log.length === 0) {
    return undefined
  }
  return { ...emptySelfReport(), reports, log }
}

/**
 * For files and copies of a tournament: device registrations and messages belong to the
 * tournament they were made in and must not travel with it.
 */
export const withoutDeviceData = (snapshot: TournamentSnapshot): TournamentSnapshot =>
  withSelfReport(snapshot, reportHistory(snapshot.selfReport))

/** Only the revocations, which are never forgotten; undefined when there are none. */
const onlyRevocations = (revokedDeviceIds: string[]): SelfReportState | undefined => {
  if (revokedDeviceIds.length === 0) {
    return undefined
  }
  return { ...emptySelfReport(), revokedDeviceIds }
}

/** What stays when all data is deleted: every device is revoked together with its participant. */
export const selfReportAfterClear = (
  current: SelfReportState | undefined,
): SelfReportState | undefined => {
  if (!current) {
    return undefined
  }
  const registered = Object.values(current.devices).flat()
  const ids = [...current.revokedDeviceIds, ...registered.map((device) => device.deviceId)]
  return onlyRevocations(collectRevokedIds(ids, []))
}

/**
 * The private section after an import replaced the content of a tournament. Reports and log come
 * with the content; devices and messages stay only when it is the same tournament again.
 */
export const selfReportAfterImport = (
  current: TournamentSnapshot,
  incoming: TournamentSnapshot,
): SelfReportState | undefined => {
  const imported = reportHistory(incoming.selfReport)
  const isSameTournament = incoming.id === current.id
  const revocations = onlyRevocations(current.selfReport?.revokedDeviceIds ?? [])
  const kept = isSameTournament ? current.selfReport : revocations
  if (!kept) {
    return imported
  }
  return { ...kept, reports: imported?.reports ?? {}, log: imported?.log ?? [] }
}
