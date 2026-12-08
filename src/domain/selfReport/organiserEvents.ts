import { hasEnteredScore } from '../scoring/games'
import type { MatchReport, ParticipantId, ReportAction } from '../types'
import { log, notifyOrganiser, notifyPlayers, organiser } from './effects'
import type {
  Effect,
  MachineContext,
  OrganiserEvent,
  Pairing,
  PlayerNotice,
  SystemEvent,
  Transition,
} from './machineTypes'
import { getAllPlayers, getSidePlayers, otherSide } from './sides'

type Handler<Event> = (
  report: MatchReport | undefined,
  event: Event,
  context: MachineContext,
) => Transition

const unchanged = (report: MatchReport | undefined): Transition => ({ report, effects: [] })

const logOrganiser = (context: MachineContext, at: string, action: ReportAction) =>
  log({ matchId: context.matchId, at, actor: organiser, action })

/** The players of the match, or those who reported when the match is gone. */
const affectedPlayers = (report: MatchReport | undefined, pairing: Pairing | undefined) => {
  if (pairing) {
    return getAllPlayers(pairing.match)
  }
  const submitters = [report?.first?.by, report?.correction?.by]
  return submitters.filter((id): id is ParticipantId => id !== undefined)
}

const notifyAffected = (to: ParticipantId[], notice: PlayerNotice): Effect[] =>
  to.length > 0 ? [notifyPlayers(to, notice)] : []

const hasFinalResult = ({ match, rules, format }: Pairing) =>
  rules.getResult(match, format) !== null

const discard: Handler<OrganiserEvent> = (report, { at }, context) => {
  if (!report) {
    return unchanged(report)
  }
  const players = affectedPlayers(report, context.pairing)
  return {
    report: undefined,
    effects: [logOrganiser(context, at, 'discard'), ...notifyAffected(players, 'reportDiscarded')],
  }
}

/** The organiser's score wins over everything. Removing it opens the match for players again. */
const organiserResult: Handler<OrganiserEvent> = (report, event, context) => {
  const { pairing } = context
  if (!pairing || !hasEnteredScore(pairing.match)) {
    return discard(report, event, context)
  }
  const previous: MatchReport = report ?? { state: 'open' }
  const { locked: _locked, overdueNotifiedAt: _overdue, ...kept } = previous
  const finalNotice = hasFinalResult(pairing)
    ? notifyAffected(getAllPlayers(pairing.match), 'finalResult')
    : []
  return {
    report: { ...kept, state: 'closed', closedAt: event.at },
    effects: [logOrganiser(context, event.at, 'organiserResult'), ...finalNotice],
  }
}

const lock: Handler<OrganiserEvent> = (report, { at }, context) => {
  if (report?.locked) {
    return unchanged(report)
  }
  const current: MatchReport = report ?? { state: 'open' }
  return {
    report: { ...current, locked: true },
    effects: [logOrganiser(context, at, 'lock')],
  }
}

const unlock: Handler<OrganiserEvent> = (report, { at }, context) => {
  if (!report?.locked) {
    return unchanged(report)
  }
  const { locked: _locked, ...unlocked } = report
  return {
    // An open report only exists to hold the lock.
    report: report.state === 'open' ? undefined : unlocked,
    effects: [logOrganiser(context, at, 'unlock')],
  }
}

export const organiserHandlers: Record<OrganiserEvent['type'], Handler<OrganiserEvent>> = {
  organiserResult,
  discard,
  lock,
  unlock,
}

/** The submission the report waits on an answer for, if it waits for one. */
const unanswered = (report: MatchReport) => {
  if (report.state === 'reported') {
    return report.first
  }
  return report.state === 'corrected' ? report.correction : undefined
}

const isOlderThan = (since: string, now: string, minutes: number) =>
  Date.parse(now) - Date.parse(since) >= minutes * 60_000

const overdueCheck: Handler<SystemEvent> = (report, { at }, context) => {
  const { pairing, overdueMinutes, isSelfReportingEnabled } = context
  const isWatched = isSelfReportingEnabled && overdueMinutes !== undefined
  if (!isWatched || !pairing || !report || report.locked || report.overdueNotifiedAt) {
    return unchanged(report)
  }
  const waiting = unanswered(report)
  if (!waiting || hasEnteredScore(pairing.match) || !isOlderThan(waiting.at, at, overdueMinutes)) {
    return unchanged(report)
  }
  const silentPlayers = getSidePlayers(pairing.match, otherSide(waiting.side))
  return {
    report: { ...report, overdueNotifiedAt: at },
    effects: [
      logOrganiser(context, at, 'overdue'),
      notifyOrganiser('overdue'),
      notifyPlayers(silentPlayers, 'reminder'),
    ],
  }
}

/** Only those who reported are told: after a change the match may belong to other people. */
const pairingChanged: Handler<SystemEvent> = (report, { at }, context) => {
  if (!report) {
    return unchanged(report)
  }
  const submitters = affectedPlayers(report, undefined)
  return {
    report: undefined,
    effects: [
      logOrganiser(context, at, 'discard'),
      ...notifyAffected(submitters, 'organiserHandling'),
    ],
  }
}

export const systemHandlers: Record<SystemEvent['type'], Handler<SystemEvent>> = {
  overdueCheck,
  pairingChanged,
}
