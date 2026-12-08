import { asArray, asRecord, isRecord, type JsonRecord } from './serverJson.js'
import type { PairingTarget } from './serverPairingCodes.js'

// What one player may see of and do with the private snapshot. This is only a first filter: the
// organiser's state machine checks every report again.

export type Refusal = { status: number; reason: string; error: string }

const maxMessageLength = 280

/** Why a player of this tournament may not act at the moment, or null. */
export const accessRefusal = (snapshot: JsonRecord, target: PairingTarget): Refusal | null => {
  if (snapshot.id !== target.tournamentId) {
    return { status: 409, reason: 'other-tournament', error: 'Another tournament is open' }
  }
  if (snapshot.selfReportingEnabled !== true) {
    return { status: 403, reason: 'disabled', error: 'Self-reporting is switched off' }
  }
  return null
}

const matchesOf = (snapshot: JsonRecord) =>
  asArray(snapshot.rounds)
    .filter(isRecord)
    .flatMap((round) =>
      asArray(round.matches)
        .filter(isRecord)
        .map((match) => ({ round, match })),
    )

const sideOf = (match: JsonRecord, participantId: string) => {
  if (match.a === participantId || asArray(match.lineupA).includes(participantId)) {
    return 'a'
  }
  if (match.b === participantId || asArray(match.lineupB).includes(participantId)) {
    return 'b'
  }
  return null
}

const hasText = (value: unknown) => typeof value === 'string' && value !== ''

const hasResult = (match: JsonRecord) => {
  const games = asArray(match.sets).map(asRecord)
  const scores = [match.scoreA, match.scoreB, ...games.flatMap((game) => [game.a, game.b])]
  return Boolean(match.outcome) || Boolean(match.walkover) || scores.some(hasText)
}

const reportOf = (snapshot: JsonRecord, matchId: unknown) => {
  const reports = asRecord(asRecord(snapshot.selfReport).reports)
  if (typeof matchId !== 'string' || !Object.hasOwn(reports, matchId)) {
    return null
  }
  return asRecord(reports[matchId])
}

/** Why this participant may not report on the match, or null. */
export const reportRefusal = (
  snapshot: JsonRecord,
  participantId: string,
  matchId: string,
): Refusal | null => {
  const found = matchesOf(snapshot).find(({ match }) => match.id === matchId)
  if (!found) {
    return { status: 404, reason: 'unknown-match', error: 'Unknown match' }
  }
  if (!sideOf(found.match, participantId)) {
    return { status: 403, reason: 'not-your-match', error: 'Not your match' }
  }
  if (hasResult(found.match)) {
    return { status: 409, reason: 'has-result', error: 'The match already has a result' }
  }
  if (reportOf(snapshot, matchId)?.locked === true) {
    return { status: 423, reason: 'locked', error: 'The match is locked' }
  }
  return null
}

const submissionView = (value: unknown) => {
  if (!isRecord(value)) {
    return undefined
  }
  const { side, entry, at, submissionId } = value
  return { side, entry, at, submissionId }
}

const reportView = (report: JsonRecord | null) => {
  if (!report) {
    return undefined
  }
  return {
    state: report.state,
    first: submissionView(report.first),
    correction: submissionView(report.correction),
    closedAt: report.closedAt,
  }
}

/** The participant's matches that are still open or have a report. */
const matchViews = (snapshot: JsonRecord, participantId: string) =>
  matchesOf(snapshot).flatMap(({ round, match }) => {
    const side = sideOf(match, participantId)
    const report = reportOf(snapshot, match.id)
    if (!side || (hasResult(match) && !report)) {
      return []
    }
    const { id, a, b, lineupA, lineupB, court } = match
    return [
      {
        matchId: id,
        roundNumber: round.number,
        side,
        a,
        b,
        lineupA,
        lineupB,
        court,
        locked: report?.locked === true,
        report: reportView(report),
      },
    ]
  })

// Line breaks are kept; other control characters have no place in a message.
const cleanMessageText = (text: unknown) =>
  String(text ?? '')
    .replace(/[^\P{Cc}\n]/gu, '')
    .slice(0, maxMessageLength)

/** The participant's unread messages. */
export const unreadMessages = (snapshot: JsonRecord, participantId: string) =>
  asArray(asRecord(snapshot.selfReport).messages)
    .filter(isRecord)
    .filter((message) => message.to === participantId && !message.readAt)
    .map(({ id, text, sentAt }) => ({ id, text: cleanMessageText(text), sentAt }))

const textOf = (value: unknown) => (typeof value === 'string' ? value : '')

/** What the phone shows to say who it is registered as, and for which tournament. */
export const playerNames = (snapshot: JsonRecord, participantId: string) => {
  const players = asArray(snapshot.players).filter(isRecord)
  const participant = players.find((player) => player.id === participantId)
  return {
    tournamentName: textOf(snapshot.tournamentName),
    participantName: textOf(participant?.name),
  }
}

export const buildPlayerView = (
  snapshot: JsonRecord,
  { tournamentId, participantId }: PairingTarget,
) => ({
  tournamentId,
  participantId,
  ...playerNames(snapshot, participantId),
  matches: matchViews(snapshot, participantId),
  messages: unreadMessages(snapshot, participantId),
})
