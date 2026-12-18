import { cleanName } from './csv/participantImport'
import { createId } from './ids'
import { MAX_PARTICIPANTS } from './snapshot/shape'
import { canAddParticipants } from './phases/firstPhaseSeeding'
import { areParticipantsTeams } from './teams/draw'
import type { Participant, TournamentSettings, TournamentSnapshot } from './types'

/** The longest name of a person, a team or a team member; the same as for renaming. */
export const MAX_SIGNUP_NAME_LENGTH = 80
export const MAX_SIGNUP_MEMBERS = 20

/** Why a sign-up is not accepted. The host shares the first three with the phone. */
export type SignupRefusal =
  | 'disabled'
  | 'started'
  | 'closed'
  | 'empty-name'
  | 'name-too-long'
  | 'too-many-members'
  | 'duplicate'

export type SignupRequest = { name: string; members: string[] }

export type SignupDecision =
  { accepted: true; participant: Participant } | { accepted: false; reason: SignupRefusal }

/** Whether players may sign themselves up; unset = on, also for tournaments of earlier versions. */
export const isSelfSignupEnabled = (settings: Pick<TournamentSettings, 'selfSignupEnabled'>) =>
  settings.selfSignupEnabled !== false

type SignupSnapshot = Pick<
  TournamentSnapshot,
  | 'selfSignupEnabled'
  | 'rounds'
  | 'players'
  | 'participantType'
  | 'teams'
  | 'phases'
  | 'scoring'
  | 'tieBreakers'
  | 'ratingDirection'
>

/**
 * Why nobody can sign up at the moment, or null when it is open: the setting is off, the first
 * round has started, or the bracket or groups can no longer take more participants.
 */
export const getSignupClosedReason = (snapshot: SignupSnapshot): SignupRefusal | null => {
  if (!isSelfSignupEnabled(snapshot)) {
    return 'disabled'
  }
  if (snapshot.rounds.some((round) => round.startedAt)) {
    return 'started'
  }
  // A tournament with more participants could not be loaded again.
  const isFull = snapshot.players.length >= MAX_PARTICIPANTS
  return canAddParticipants(snapshot) && !isFull ? null : 'closed'
}

const isDuplicate = (players: Participant[], name: string) => {
  const wanted = name.toLocaleLowerCase()
  return players.some((player) => player.name.toLocaleLowerCase() === wanted)
}

const cleanMembers = (members: string[]) => members.map(cleanName).filter(Boolean)

const getNameRefusal = (name: string, members: string[]): SignupRefusal | null => {
  if (!name) {
    return 'empty-name'
  }
  if (members.length > MAX_SIGNUP_MEMBERS) {
    return 'too-many-members'
  }
  const names = [name, ...members]
  return names.some((item) => item.length > MAX_SIGNUP_NAME_LENGTH) ? 'name-too-long' : null
}

/**
 * Decides on a sign-up with the rules of "Add participants": names are trimmed, an empty name is
 * refused, a name that is taken (ignoring case) is refused. Self sign-up is only open before the
 * start. Members are only kept where the rows of the table are teams, like in the dialog. Whoever
 * signs up counts as checked in.
 */
export const decideSignup = (snapshot: SignupSnapshot, request: SignupRequest): SignupDecision => {
  const closedReason = getSignupClosedReason(snapshot)
  if (closedReason) {
    return { accepted: false, reason: closedReason }
  }
  const name = cleanName(request.name)
  const members = cleanMembers(request.members)
  const nameRefusal = getNameRefusal(name, members)
  if (nameRefusal) {
    return { accepted: false, reason: nameRefusal }
  }
  if (isDuplicate(snapshot.players, name)) {
    return { accepted: false, reason: 'duplicate' }
  }
  const participant: Participant = { id: createId(), name, checkedIn: true }
  if (areParticipantsTeams(snapshot) && members.length > 0) {
    participant.members = members.map((member) => ({ id: createId(), name: member }))
  }
  return { accepted: true, participant }
}
