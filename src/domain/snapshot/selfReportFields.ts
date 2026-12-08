import type {
  DeviceRegistration,
  GameScore,
  MatchOutcome,
  MatchReport,
  PlayerMessage,
  ReportAction,
  ReportEntry,
  ReportLogEntry,
  ReportState,
  ReportSubmission,
  SelfReportState,
  TournamentSettings,
} from '../types'
import { isRecord } from './guards'
import {
  isOptional,
  isWholeNumberIn,
  MAX_GAMES_PER_MATCH,
  MAX_MATCHES_PER_ROUND,
  MAX_MINUTES,
  MAX_PARTICIPANTS,
} from './shape'

export const MAX_DEVICES_PER_PARTICIPANT = 3
export const MAX_DEVICE_LABEL_LENGTH = 40
export const MAX_LOG_ENTRIES = 500
export const MAX_LOG_ENTRIES_PER_MATCH = 20
export const MAX_MESSAGES = 200
export const MAX_MESSAGE_LENGTH = 280

const reportStates: ReportState[] = [
  'reported',
  'corrected',
  'confirmed',
  'accepted',
  'conflict',
  'closed',
]
const reportActions: ReportAction[] = [
  'report',
  'correct',
  'confirm',
  'accept',
  'reject',
  'overdue',
  'blocked',
  'organiserResult',
  'discard',
  'lock',
  'unlock',
]
const outcomes: MatchOutcome[] = ['a', 'b', 'draw']
const sha256Hex = /^[0-9a-f]{64}$/

/** The self-reporting settings that are well-formed; anything else falls back to the default. */
export const parseSelfReportSettings = (
  raw: Record<string, unknown>,
): Pick<TournamentSettings, 'selfReportingEnabled' | 'reportOverdueMinutes'> => {
  const { selfReportingEnabled, reportOverdueMinutes } = raw
  return {
    ...(typeof selfReportingEnabled === 'boolean' ? { selfReportingEnabled } : {}),
    ...(isWholeNumberIn(reportOverdueMinutes, 1, MAX_MINUTES) ? { reportOverdueMinutes } : {}),
  }
}

const isString = (value: unknown): value is string => typeof value === 'string'

const hasStrings = (value: Record<string, unknown>, keys: string[]) =>
  keys.every((key) => isString(value[key]))

const hasOptionalStrings = (value: Record<string, unknown>, keys: string[]) =>
  keys.every((key) => isOptional(value[key], isString))

/** Copies the named fields that are set, so unknown fields of a file are not carried along. */
const pickDefined = <T>(value: Record<string, unknown>, keys: (keyof T & string)[]) =>
  Object.fromEntries(
    keys.filter((key) => value[key] !== undefined).map((key) => [key, value[key]]),
  ) as T

/** All items parsed, or null when it is no list or one item is damaged. */
const parseList = <T>(raw: unknown, parseItem: (item: unknown) => T | null): T[] | null => {
  if (!Array.isArray(raw)) {
    return null
  }
  const items = raw.map(parseItem)
  return items.includes(null) ? null : items
}

/** All values parsed, or null when it is no object, too large or one value is damaged. */
const parseDictionary = <T>(
  raw: unknown,
  maxSize: number,
  parseValue: (value: unknown) => T | null,
): Record<string, T> | null => {
  if (!isRecord(raw) || Array.isArray(raw) || Object.keys(raw).length > maxSize) {
    return null
  }
  const entries = Object.entries(raw).map(([key, value]) => [key, parseValue(value)] as const)
  if (entries.some(([, value]) => value === null)) {
    return null
  }
  return Object.fromEntries(entries)
}

const parseDevice = (raw: unknown): DeviceRegistration | null => {
  if (
    !isRecord(raw) ||
    !hasStrings(raw, ['deviceId', 'keyHash', 'pairedAt']) ||
    !hasOptionalStrings(raw, ['revokedAt', 'label']) ||
    !sha256Hex.test(raw.keyHash as string)
  ) {
    return null
  }
  const device = pickDefined<DeviceRegistration>(raw, [
    'deviceId',
    'keyHash',
    'pairedAt',
    'revokedAt',
    'label',
  ])
  if (device.label === undefined) {
    return device
  }
  return { ...device, label: device.label.slice(0, MAX_DEVICE_LABEL_LENGTH) }
}

/** Devices are listed oldest first; revoked ones make room before active ones do. */
const capDevices = (devices: DeviceRegistration[]) => {
  const excess = Math.max(0, devices.length - MAX_DEVICES_PER_PARTICIPANT)
  const dropped = new Set(devices.filter((device) => device.revokedAt).slice(0, excess))
  const kept = devices.filter((device) => !dropped.has(device))
  return kept.slice(-MAX_DEVICES_PER_PARTICIPANT)
}

const parseDeviceList = (raw: unknown) => {
  const devices = parseList(raw, parseDevice)
  return devices ? capDevices(devices) : null
}

const parseGame = (raw: unknown): GameScore | null =>
  isRecord(raw) && hasStrings(raw, ['a', 'b']) ? pickDefined<GameScore>(raw, ['a', 'b']) : null

const parseEntry = (raw: unknown): ReportEntry | null => {
  if (
    !isRecord(raw) ||
    !hasOptionalStrings(raw, ['scoreA', 'scoreB']) ||
    !isOptional(raw.outcome, (outcome) => outcomes.includes(outcome as MatchOutcome))
  ) {
    return null
  }
  const entry = pickDefined<ReportEntry>(raw, ['scoreA', 'scoreB', 'outcome'])
  if (raw.sets === undefined) {
    return entry
  }
  const sets = parseList(raw.sets, parseGame)
  return sets ? { ...entry, sets: sets.slice(0, MAX_GAMES_PER_MATCH * 2) } : null
}

const parseSubmission = (raw: unknown): ReportSubmission | null => {
  if (
    !isRecord(raw) ||
    !hasStrings(raw, ['by', 'at', 'submissionId']) ||
    (raw.side !== 'a' && raw.side !== 'b')
  ) {
    return null
  }
  const entry = parseEntry(raw.entry)
  if (!entry) {
    return null
  }
  const fields = pickDefined<ReportSubmission>(raw, ['side', 'by', 'at', 'submissionId'])
  return { ...fields, entry }
}

const parseReport = (raw: unknown): MatchReport | null => {
  if (
    !isRecord(raw) ||
    !reportStates.includes(raw.state as ReportState) ||
    !hasOptionalStrings(raw, ['overdueNotifiedAt', 'closedAt'])
  ) {
    return null
  }
  const first = parseSubmission(raw.first)
  const correction = raw.correction === undefined ? undefined : parseSubmission(raw.correction)
  if (!first || correction === null) {
    return null
  }
  return {
    ...pickDefined<MatchReport>(raw, ['state', 'overdueNotifiedAt', 'closedAt']),
    first,
    ...(correction ? { correction } : {}),
    ...(raw.locked === true ? { locked: true } : {}),
  }
}

const parseLogEntry = (raw: unknown): ReportLogEntry | null => {
  if (
    !isRecord(raw) ||
    !hasStrings(raw, ['at', 'actor', 'matchId']) ||
    !reportActions.includes(raw.action as ReportAction)
  ) {
    return null
  }
  return pickDefined<ReportLogEntry>(raw, ['at', 'actor', 'action', 'matchId'])
}

/** Keeps the newest entries (the log is listed oldest first), per match and in total. */
const capLog = (log: ReportLogEntry[]) => {
  const countByMatch = new Map<string, number>()
  const newestFirst = log.toReversed().filter((entry) => {
    const count = (countByMatch.get(entry.matchId) ?? 0) + 1
    countByMatch.set(entry.matchId, count)
    return count <= MAX_LOG_ENTRIES_PER_MATCH
  })
  return newestFirst.slice(0, MAX_LOG_ENTRIES).toReversed()
}

const parseMessage = (raw: unknown): PlayerMessage | null => {
  if (
    !isRecord(raw) ||
    !hasStrings(raw, ['id', 'to', 'text', 'sentAt']) ||
    !hasOptionalStrings(raw, ['deliveredAt', 'readAt'])
  ) {
    return null
  }
  const message = pickDefined<PlayerMessage>(raw, [
    'id',
    'to',
    'text',
    'sentAt',
    'deliveredAt',
    'readAt',
  ])
  return { ...message, text: message.text.slice(0, MAX_MESSAGE_LENGTH) }
}

const parseSelfReportState = (raw: unknown): SelfReportState | null => {
  if (!isRecord(raw)) {
    return null
  }
  const devices = parseDictionary(raw.devices, MAX_PARTICIPANTS, parseDeviceList)
  const reports = parseDictionary(raw.reports, MAX_MATCHES_PER_ROUND, parseReport)
  const log = parseList(raw.log, parseLogEntry)
  const messages = parseList(raw.messages, parseMessage)
  if (!devices || !reports || !log || !messages) {
    return null
  }
  return { devices, reports, log: capLog(log), messages: messages.slice(-MAX_MESSAGES) }
}

/** The private self-reporting section; a damaged one is dropped, the tournament stays usable. */
export const parseSelfReportField = (raw: unknown) => {
  const selfReport = parseSelfReportState(raw)
  return selfReport ? { selfReport } : {}
}
