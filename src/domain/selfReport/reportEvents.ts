import { parseReportEntry } from '../snapshot/selfReportFields'
import type { TournamentSnapshot } from '../types'
import { applyTransition } from './applyTransition'
import type { InboxOutcome } from './inboxOutcome'
import { reduceReport } from './machine'
import { buildMachineContext } from './machineContext'
import type { PlayerAction, PlayerEvent, Transition } from './machineTypes'
import { emptySelfReport } from './merge'
import { recordRefusal } from './refusals'

const actions: PlayerAction[] = ['report', 'confirm', 'accept', 'reject']

type ReportData = { matchId: string; deviceId: string; event: PlayerEvent }

const readReportData = (data: Record<string, unknown>, now: string): ReportData | null => {
  const { matchId, deviceId, participantId, submissionId, action, entry, at } = data
  const type = actions.find((candidate) => candidate === action)
  if (
    !type ||
    typeof matchId !== 'string' ||
    typeof deviceId !== 'string' ||
    typeof participantId !== 'string' ||
    typeof submissionId !== 'string'
  ) {
    return null
  }
  const event: PlayerEvent = {
    type,
    participantId,
    submissionId,
    entry: parseReportEntry(entry) ?? undefined,
    at: typeof at === 'string' ? at : now,
  }
  return { matchId, deviceId, event }
}

const resultOf = ({ effects }: Transition) =>
  effects.flatMap((effect) => (effect.type === 'applyResult' ? [effect.match] : []))[0]

/**
 * What a player's report, confirmation or rejection means for the tournament. A refused or
 * unreadable one is handled too: sending it again would not change the answer. A refusal is
 * recorded under the submission id, so the phone learns why its submission was not used.
 * Repeats of what is already recorded are no refusals.
 */
export const handleReport = (
  snapshot: TournamentSnapshot,
  data: Record<string, unknown>,
  now: string,
): InboxOutcome => {
  const report = readReportData(data, now)
  const section = snapshot.selfReport ?? emptySelfReport()
  // The organiser may have revoked the phone while its report was waiting.
  if (!report || section.revokedDeviceIds.includes(report.deviceId)) {
    return { isHandled: true }
  }
  const { matchId, event } = report
  const context = buildMachineContext(snapshot, matchId)
  const transition = reduceReport(section.reports[matchId], event, context)
  const applied = applyTransition(section, matchId, transition)
  const next = transition.refusal
    ? recordRefusal(applied, {
        participantId: event.participantId,
        matchId,
        submissionId: event.submissionId,
        reason: transition.refusal,
        at: event.at,
      })
    : applied
  if (next === section) {
    return { isHandled: true }
  }
  return { isHandled: true, selfReport: next, result: resultOf(transition) }
}
