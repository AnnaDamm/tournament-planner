import { asArray, asRecord, isRecord, type JsonRecord } from './serverJson.js'
import { hasResult, matchesOf, reportOf, sideOf } from './serverMatches.js'
import type { PairingTarget } from './serverPairingCodes.js'
import { playerByes, playerMatches } from './serverPlayerMatches.js'

// What one player may see of and do with the private snapshot. This is only a first filter: the
// organiser's state machine checks every report again.

export type Refusal = { status: number; reason: string; error: string }

const maxMessageLength = 280
// Bounds the state event of one phone.
const maxUnreadMessages = 20
const maxRefusals = 5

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
    .slice(-maxUnreadMessages)
    .map(({ id, text, sentAt, deliveredAt }) => ({
      id,
      text: cleanMessageText(text),
      sentAt,
      // The phone confirms the arrival until the organiser has noted it.
      delivered: Boolean(deliveredAt),
    }))

/**
 * What the organiser's app refused of this participant's submissions, newest last. Only the own
 * refusals and only what the phone needs to match them with its outbox.
 */
export const ownRefusals = (snapshot: JsonRecord, participantId: string) =>
  asArray(asRecord(snapshot.selfReport).refusals)
    .filter(isRecord)
    .filter((refusal) => refusal.participantId === participantId)
    .slice(-maxRefusals)
    .map(({ submissionId, matchId, reason, at }) => ({ submissionId, matchId, reason, at }))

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
  // Public settings; the phone needs them to offer and check the entry.
  scoring: snapshot.scoring,
  matches: playerMatches(snapshot, participantId),
  byes: playerByes(snapshot, participantId),
  messages: unreadMessages(snapshot, participantId),
  refusals: ownRefusals(snapshot, participantId),
})
