import { decideSignup } from '../selfSignup'
import type { TournamentSnapshot } from '../types'
import type { InboxOutcome } from './inboxOutcome'

const maxSignupIdLength = 64

type SignupEvent = { signupId: string; name: string; members: string[] }

const isText = (value: unknown): value is string => typeof value === 'string'

/** The sign-up of an inbox event; null when it is not well-formed. */
const readSignupEvent = (data: unknown): SignupEvent | null => {
  const { signupId, name, members } = (data ?? {}) as Record<string, unknown>
  if (!isText(signupId) || signupId.length === 0 || signupId.length > maxSignupIdLength) {
    return null
  }
  if (!isText(name) || !Array.isArray(members) || !members.every(isText)) {
    return null
  }
  return { signupId, name, members }
}

/**
 * The outcome of a sign-up that came through the host's inbox. A malformed one is dropped: the
 * host checked the shape before, so it can only be damaged. Every other one is answered, and a
 * repeated delivery is answered again with a refusal: the host takes only the first answer.
 */
export const handleSignup = (snapshot: TournamentSnapshot, data: unknown): InboxOutcome => {
  const event = readSignupEvent(data)
  if (!event) {
    return { isHandled: true }
  }
  const { signupId } = event
  const decision = decideSignup(snapshot, event)
  // `in` narrows also without strict mode, which the type check of the app runs in.
  if ('reason' in decision) {
    const answer = { signupId, accepted: false, reason: decision.reason } as const
    return { isHandled: true, signup: { answer } }
  }
  const { participant } = decision
  const answer = {
    signupId,
    accepted: true,
    participantId: participant.id,
    participantName: participant.name,
  } as const
  return { isHandled: true, signup: { answer, participant } }
}
