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
  if (hasStarted(snapshot)) {
    return { status: 409, reason: 'started', error: 'The tournament has started' }
  }
  return null
}

/** What the sign-up page shows before anything is typed. */
export const signupInfo = (snapshot: JsonRecord) => {
  const refusal = signupRefusal(snapshot)
  // Members of a team are only asked for where the rows of the table are fixed teams.
  const asksForTeams =
    snapshot.participantType === 'teams' && asRecord(snapshot.teams).mode === 'fixed'
  return {
    tournamentId: textOf(snapshot.id),
    tournamentName: textOf(snapshot.tournamentName),
    status: refusal ? refusal.reason : 'open',
    asksForTeams,
  }
}
