import type { DeviceRegistration, MatchReport, PlayerMessage, SelfReportState } from '../types'
import { capLog, collectRevokedIds, enforceRevocations, MAX_MESSAGES, MAX_REPORTS } from './limits'
import { mergeRefusals, refusalsSince, withRefusals } from './refusals'
import { revokeDevices } from './revoke'

export const emptySelfReport = (): SelfReportState => ({
  devices: {},
  reports: {},
  log: [],
  messages: [],
  revokedDeviceIds: [],
})

const allDevices = (section: SelfReportState) => Object.values(section.devices).flat()

/** What is new or different in `current` compared with `base`; unchanged parts are shared. */
const receivedSince = (base: SelfReportState, current: SelfReportState): SelfReportState => {
  const knownDevices = new Set(allDevices(base))
  const knownLog = new Set(base.log)
  const knownMessages = new Set(base.messages)
  const devices = Object.entries(current.devices).flatMap(([participantId, list]) => {
    const added = list.filter((device) => !knownDevices.has(device))
    return added.length > 0 ? [[participantId, added] as const] : []
  })
  const reports = Object.entries(current.reports).filter(
    ([matchId, report]) => base.reports[matchId] !== report,
  )
  const knownRevocations = new Set(base.revokedDeviceIds)
  return {
    devices: Object.fromEntries(devices),
    reports: Object.fromEntries<MatchReport>(reports),
    log: current.log.filter((entry) => !knownLog.has(entry)),
    messages: current.messages.filter((message) => !knownMessages.has(message)),
    revokedDeviceIds: current.revokedDeviceIds.filter((id) => !knownRevocations.has(id)),
    ...withRefusals(refusalsSince(base, current)),
  }
}

const isEmpty = (section: SelfReportState) =>
  Object.keys(section.devices).length === 0 &&
  Object.keys(section.reports).length === 0 &&
  section.log.length === 0 &&
  section.messages.length === 0 &&
  section.revokedDeviceIds.length === 0 &&
  (section.refusals ?? []).length === 0

/** One registration per device id; the newer one wins, but never over a revocation. */
const mergeDeviceLists = (older: DeviceRegistration[], newer: DeviceRegistration[]) => {
  const byId = new Map(older.map((device) => [device.deviceId, device]))
  for (const device of newer) {
    const known = byId.get(device.deviceId)
    if (!known?.revokedAt || device.revokedAt) {
      byId.set(device.deviceId, device)
    }
  }
  return [...byId.values()].toSorted((a, b) => a.pairedAt.localeCompare(b.pairedAt))
}

const mergeDevices = (
  older: SelfReportState,
  newer: SelfReportState,
  revokedIds: string[],
): SelfReportState['devices'] => {
  const revoked = new Set(revokedIds)
  const participantIds = new Set([...Object.keys(older.devices), ...Object.keys(newer.devices)])
  return Object.fromEntries(
    [...participantIds].map((participantId) => {
      const merged = mergeDeviceLists(
        older.devices[participantId] ?? [],
        newer.devices[participantId] ?? [],
      )
      return [participantId, enforceRevocations(merged, revoked)]
    }),
  )
}

const mergeMessages = (older: PlayerMessage[], newer: PlayerMessage[]) => {
  const byId = new Map([...older, ...newer].map((message) => [message.id, message]))
  return [...byId.values()].slice(-MAX_MESSAGES)
}

const mergeSections = (older: SelfReportState, newer: SelfReportState): SelfReportState => {
  const revokedDeviceIds = collectRevokedIds(
    [...older.revokedDeviceIds, ...newer.revokedDeviceIds],
    [...allDevices(older), ...allDevices(newer)],
  )
  const reports = Object.entries({ ...older.reports, ...newer.reports }).slice(-MAX_REPORTS)
  const log = [...older.log, ...newer.log].toSorted((a, b) => a.at.localeCompare(b.at))
  return {
    devices: mergeDevices(older, newer, revokedDeviceIds),
    reports: Object.fromEntries(reports),
    log: capLog(log),
    messages: mergeMessages(older.messages, newer.messages),
    revokedDeviceIds,
    ...withRefusals(mergeRefusals(older.refusals ?? [], newer.refusals ?? [])),
  }
}

type UndoneSections = {
  /** From before the undone action. */
  restored: SelfReportState | undefined
  /** Right after the undone action, before anything else arrived. */
  applied: SelfReportState | undefined
  current: SelfReportState | undefined
  /** The time of the undo. */
  at: string
}

/** The old section, with the devices the undone action revoked still revoked. */
const keepRevocationsOfAction = ({ restored, applied, at }: UndoneSections) => {
  const known = new Set(restored?.revokedDeviceIds)
  const added = applied?.revokedDeviceIds.filter((id) => !known.has(id)) ?? []
  if (added.length === 0) {
    return restored
  }
  return revokeDevices(restored ?? emptySelfReport(), added, at)
}

/**
 * The section after undoing an action that replaced it (import, delete all): the old one, plus
 * everything received since the action. Revocations are never taken back.
 */
export const mergeAfterUndo = (sections: UndoneSections) => {
  const { applied, current } = sections
  const restored = keepRevocationsOfAction(sections)
  const received = receivedSince(applied ?? emptySelfReport(), current ?? emptySelfReport())
  if (isEmpty(received)) {
    return restored
  }
  return mergeSections(restored ?? emptySelfReport(), received)
}
