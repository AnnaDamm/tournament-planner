import type { DeviceRegistration, RefusedSubmission, ReportLogEntry } from '../types'

export const MAX_DEVICES_PER_PARTICIPANT = 3
export const MAX_DEVICE_LABEL_LENGTH = 40
/** Reports are kept for the matches of all rounds. */
export const MAX_REPORTS = 20_000
/** Few are needed: a phone sends one submission after the other. They count for the upload size. */
export const MAX_SUPERSEDED_SUBMISSIONS = 5
export const MAX_LOG_ENTRIES = 500
export const MAX_LOG_ENTRIES_PER_MATCH = 20
/** Refusals only matter until the phone has seen them, so few are kept. */
export const MAX_REFUSALS = 200
export const MAX_REFUSALS_PER_PARTICIPANT = 5
export const MAX_MESSAGES = 200
export const MAX_MESSAGE_LENGTH = 280
/** Far above anything a tournament produces; it only bounds a corrupt file. */
export const MAX_REVOKED_DEVICE_IDS = 100_000

/** Devices are listed oldest first; revoked ones make room before active ones do. */
export const capDevices = (devices: DeviceRegistration[]) => {
  const excess = Math.max(0, devices.length - MAX_DEVICES_PER_PARTICIPANT)
  const dropped = new Set(devices.filter((device) => device.revokedAt).slice(0, excess))
  const kept = devices.filter((device) => !dropped.has(device))
  return kept.slice(-MAX_DEVICES_PER_PARTICIPANT)
}

/** Keeps the newest entries (the log is listed oldest first), per match and in total. */
export const capLog = (log: ReportLogEntry[]) => {
  const countByMatch = new Map<string, number>()
  const newestFirst = log.toReversed().filter((entry) => {
    const count = (countByMatch.get(entry.matchId) ?? 0) + 1
    countByMatch.set(entry.matchId, count)
    return count <= MAX_LOG_ENTRIES_PER_MATCH
  })
  return newestFirst.slice(0, MAX_LOG_ENTRIES).toReversed()
}

/** Keeps the newest refusals (listed oldest first), per participant and in total. */
export const capRefusals = (refusals: RefusedSubmission[]) => {
  const countByParticipant = new Map<string, number>()
  const newestFirst = refusals.toReversed().filter((refusal) => {
    const count = (countByParticipant.get(refusal.participantId) ?? 0) + 1
    countByParticipant.set(refusal.participantId, count)
    return count <= MAX_REFUSALS_PER_PARTICIPANT
  })
  return newestFirst.slice(0, MAX_REFUSALS).toReversed()
}

/** The listed ids together with those of all devices marked as revoked. */
export const collectRevokedIds = (listed: string[], devices: DeviceRegistration[]) => {
  const marked = devices.filter((device) => device.revokedAt).map((device) => device.deviceId)
  return [...new Set([...listed, ...marked])].slice(-MAX_REVOKED_DEVICE_IDS)
}

/**
 * Applies the revocations to the devices of one participant: a registration that is listed as
 * revoked but not marked so (an older copy) is removed, then the list is trimmed.
 */
export const enforceRevocations = (devices: DeviceRegistration[], revokedIds: Set<string>) =>
  capDevices(devices.filter((device) => device.revokedAt || !revokedIds.has(device.deviceId)))
