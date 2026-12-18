import type {
  DeviceRegistration,
  GameScore,
  MatchOutcome,
  MatchReport,
  PlayerMessage,
  RefusedSubmission,
  ReportAction,
  ReportActor,
  ReportEntry,
  ReportLogEntry,
  ReportState,
  ReportSubmission,
  SelfReportState,
  TournamentSettings,
} from '../types'
import {
  capLog,
  capRefusals,
  collectRevokedIds,
  enforceRevocations,
  MAX_DEVICE_LABEL_LENGTH,
  MAX_MESSAGE_LENGTH,
  MAX_MESSAGES,
  MAX_REPORTS,
} from '../selfReport/limits'
import { isRefusal } from '../selfReport/refusal'
import { withRefusals } from '../selfReport/refusals'
import { isRecord } from './guards'
import { parseReportBookkeeping } from './reportBookkeepingFields'
import {
  isOptional,
  isWholeNumberIn,
  MAX_GAMES_PER_MATCH,
  MAX_MINUTES,
  MAX_PARTICIPANTS,
} from './shape'

type Submissions = 'required' | 'optional' | 'none'

/** Which submissions each state has; see the table at MatchReport. */
const submissionRules: Record<ReportState, { first: Submissions; correction: Submissions }> = {
  open: { first: 'none', correction: 'none' },
  reported: { first: 'required', correction: 'none' },
  corrected: { first: 'required', correction: 'required' },
  confirmed: { first: 'required', correction: 'none' },
  accepted: { first: 'required', correction: 'required' },
  conflict: { first: 'required', correction: 'optional' },
  closed: { first: 'optional', correction: 'optional' },
}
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
  'pairingChanged',
]
const outcomes: MatchOutcome[] = ['a', 'b', 'draw']
const sha256Hex = /^[0-9a-f]{64}$/

/** The self-reporting settings that are well-formed; anything else falls back to the default. */
export const parseSelfReportSettings = (
  raw: Record<string, unknown>,
): Pick<
  TournamentSettings,
  | 'selfReportingEnabled'
  | 'selfSignupEnabled'
  | 'selfSignupApproval'
  | 'selfSignupAfterStart'
  | 'reportOverdueMinutes'
> => {
  const { selfReportingEnabled, selfSignupEnabled, reportOverdueMinutes } = raw
  const { selfSignupApproval, selfSignupAfterStart } = raw
  return {
    ...(typeof selfReportingEnabled === 'boolean' ? { selfReportingEnabled } : {}),
    // Missing in files of earlier versions, which then get the default (on).
    ...(typeof selfSignupEnabled === 'boolean' ? { selfSignupEnabled } : {}),
    ...(typeof selfSignupApproval === 'boolean' ? { selfSignupApproval } : {}),
    ...(typeof selfSignupAfterStart === 'boolean' ? { selfSignupAfterStart } : {}),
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

const isDictionary = (value: unknown): value is Record<string, unknown> =>
  isRecord(value) && !Array.isArray(value)

/** The items that can be parsed; damaged ones are left out. */
const parseItems = <T>(raw: unknown[], parseItem: (item: unknown) => T | null): T[] =>
  raw.map(parseItem).filter((item) => item !== null)

/** The entries that can be parsed; damaged ones are left out. */
const parseEntries = <T>(raw: Record<string, unknown>, parseValue: (value: unknown) => T | null) =>
  Object.entries(raw).flatMap(([key, value]) => {
    const parsed = parseValue(value)
    return parsed === null ? [] : [[key, parsed] as const]
  })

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

const parseDeviceList = (raw: unknown) => (Array.isArray(raw) ? parseItems(raw, parseDevice) : null)

const parseGame = (raw: unknown): GameScore | null =>
  isRecord(raw) && hasStrings(raw, ['a', 'b']) ? pickDefined<GameScore>(raw, ['a', 'b']) : null

export const parseReportEntry = (raw: unknown): ReportEntry | null => {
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
  // A score with a game left out would be a different score, so one bad game spoils the entry.
  if (!Array.isArray(raw.sets)) {
    return null
  }
  const sets = parseItems(raw.sets, parseGame)
  if (sets.length !== raw.sets.length) {
    return null
  }
  return { ...entry, sets: sets.slice(0, MAX_GAMES_PER_MATCH * 2) }
}

const parseSubmission = (raw: unknown): ReportSubmission | null => {
  if (
    !isRecord(raw) ||
    !hasStrings(raw, ['by', 'at', 'submissionId']) ||
    (raw.side !== 'a' && raw.side !== 'b')
  ) {
    return null
  }
  const entry = parseReportEntry(raw.entry)
  if (!entry) {
    return null
  }
  const fields = pickDefined<ReportSubmission>(raw, ['side', 'by', 'at', 'submissionId'])
  return { ...fields, entry }
}

const isAllowed = (rule: Submissions, submission: ReportSubmission | undefined) => {
  if (rule === 'optional') {
    return true
  }
  return rule === 'required' ? submission !== undefined : submission === undefined
}

const isValidCombination = ({ state, first, correction, locked, closedAt }: MatchReport) => {
  const rules = submissionRules[state]
  return (
    isAllowed(rules.first, first) &&
    isAllowed(rules.correction, correction) &&
    (first !== undefined || correction === undefined) &&
    (state === 'closed') === (closedAt !== undefined) &&
    (state !== 'open' || locked === true)
  )
}

const parseReport = (raw: unknown): MatchReport | null => {
  if (
    !isRecord(raw) ||
    typeof raw.state !== 'string' ||
    !Object.hasOwn(submissionRules, raw.state) ||
    !hasOptionalStrings(raw, ['overdueNotifiedAt', 'closedAt'])
  ) {
    return null
  }
  const first = raw.first === undefined ? undefined : parseSubmission(raw.first)
  const correction = raw.correction === undefined ? undefined : parseSubmission(raw.correction)
  if (first === null || correction === null) {
    return null
  }
  const report: MatchReport = {
    ...pickDefined<MatchReport>(raw, ['state', 'overdueNotifiedAt', 'closedAt']),
    ...(first ? { first } : {}),
    ...(correction ? { correction } : {}),
    ...parseReportBookkeeping(raw),
  }
  return isValidCombination(report) ? report : null
}

const parseActor = (raw: unknown): ReportActor | null => {
  if (!isRecord(raw)) {
    return null
  }
  if (raw.kind === 'organiser' || raw.kind === 'system') {
    return { kind: raw.kind }
  }
  return raw.kind === 'player' && isString(raw.id) ? { kind: 'player', id: raw.id } : null
}

const parseLogEntry = (raw: unknown): ReportLogEntry | null => {
  if (
    !isRecord(raw) ||
    !hasStrings(raw, ['at', 'matchId']) ||
    !reportActions.includes(raw.action as ReportAction)
  ) {
    return null
  }
  const actor = parseActor(raw.actor)
  if (!actor) {
    return null
  }
  return { ...pickDefined<ReportLogEntry>(raw, ['at', 'action', 'matchId']), actor }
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

const parseRefusal = (raw: unknown): RefusedSubmission | null => {
  if (!isRecord(raw) || !hasStrings(raw, ['participantId', 'matchId', 'submissionId', 'at'])) {
    return null
  }
  if (!isRefusal(raw.reason)) {
    return null
  }
  const fields = pickDefined<RefusedSubmission>(raw, [
    'participantId',
    'matchId',
    'submissionId',
    'at',
  ])
  return { ...fields, reason: raw.reason }
}

/** Damaged entries and a list of the wrong type are left out; they are only bookkeeping. */
const parseRefusals = (raw: unknown) =>
  Array.isArray(raw) ? capRefusals(parseItems(raw, parseRefusal)) : []

/** The devices and the ids revoked so far, from the list and from the registrations themselves. */
const parseDevices = (raw: Record<string, unknown>, listedIds: string[]) => {
  const lists = parseEntries(raw, parseDeviceList).slice(0, MAX_PARTICIPANTS)
  const registrations = lists.flatMap(([, devices]) => devices)
  const revokedDeviceIds = collectRevokedIds(listedIds, registrations)
  const revoked = new Set(revokedDeviceIds)
  const devices = Object.fromEntries(
    lists.map(([participantId, list]) => [participantId, enforceRevocations(list, revoked)]),
  )
  return { devices, revokedDeviceIds }
}

/** Null only when the section as a whole has the wrong shape. */
const parseSelfReportState = (raw: unknown): SelfReportState | null => {
  if (!isRecord(raw)) {
    return null
  }
  const { devices, reports, log, messages, revokedDeviceIds = [] } = raw
  if (
    !isDictionary(devices) ||
    !isDictionary(reports) ||
    !Array.isArray(log) ||
    !Array.isArray(messages) ||
    !Array.isArray(revokedDeviceIds)
  ) {
    return null
  }
  const listedIds = revokedDeviceIds.filter(isString)
  return {
    ...parseDevices(devices, listedIds),
    reports: Object.fromEntries(parseEntries(reports, parseReport).slice(-MAX_REPORTS)),
    log: capLog(parseItems(log, parseLogEntry)),
    messages: parseItems(messages, parseMessage).slice(-MAX_MESSAGES),
    ...withRefusals(parseRefusals(raw.refusals)),
  }
}

/** The private self-reporting section; a damaged one is dropped, the tournament stays usable. */
export const parseSelfReportField = (raw: unknown) => {
  const selfReport = parseSelfReportState(raw)
  return selfReport ? { selfReport } : {}
}
