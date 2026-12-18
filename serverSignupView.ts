import { asArray, asRecord, isRecord, type JsonRecord } from './serverJson.js'
import type { Refusal } from './serverSelfReportView.js'

// What a phone may know about self sign-up. The rules themselves are the organiser's: the host
// only turns away what is plainly pointless, so nothing waits in the inbox for nothing.

const textOf = (value: unknown) => (typeof value === 'string' ? value : '')

const hasStarted = (snapshot: JsonRecord) =>
  asArray(snapshot.rounds).some((round) => isRecord(round) && Boolean(round.startedAt))

/** Why nobody can sign up at the moment, or null. Unset means on, like for old tournaments. */
export const signupRefusal = (snapshot: JsonRecord, tournamentId?: string): Refusal | null => {
  if (tournamentId !== undefined && snapshot.id !== tournamentId) {
    return { status: 409, reason: 'other-tournament', error: 'Another tournament is open' }
  }
  if (snapshot.selfSignupEnabled === false) {
    return { status: 403, reason: 'disabled', error: 'Self sign-up is switched off' }
  }
  if (hasStarted(snapshot) && snapshot.selfSignupAfterStart !== true) {
    return { status: 409, reason: 'started', error: 'The tournament has started' }
  }
  return null
}

/**
 * Whether the organiser has to decide on a sign-up: approval is on, or the tournament runs (late
 * sign-ups are never added by themselves). The organiser's browser checks the same, and its
 * answer is the one that counts.
 */
export const signupNeedsApproval = (snapshot: JsonRecord) =>
  snapshot.selfSignupApproval === true || hasStarted(snapshot)

const hasDrawnTeams = (snapshot: JsonRecord) =>
  asArray(snapshot.players).some((player) => asArray(asRecord(player).members).length > 0)

/**
 * Whether the rows of the table are teams, so members are asked for: fixed teams, or teams drawn
 * once after the draw (before it the rows are people). The same rule as areParticipantsTeams.
 */
const areRowsTeams = (snapshot: JsonRecord) => {
  if (snapshot.participantType !== 'teams') {
    return false
  }
  const { mode } = asRecord(snapshot.teams)
  return mode === 'fixed' || (mode === 'drawOnce' && hasDrawnTeams(snapshot))
}

/** What the sign-up page shows before anything is typed. */
export const signupInfo = (snapshot: JsonRecord) => {
  const refusal = signupRefusal(snapshot)
  const asksForTeams = areRowsTeams(snapshot)
  return {
    tournamentId: textOf(snapshot.id),
    tournamentName: textOf(snapshot.tournamentName),
    status: refusal ? refusal.reason : 'open',
    asksForTeams,
    needsApproval: signupNeedsApproval(snapshot),
    hasStarted: hasStarted(snapshot),
    reportsEnabled: snapshot.selfReportingEnabled === true,
  }
}
