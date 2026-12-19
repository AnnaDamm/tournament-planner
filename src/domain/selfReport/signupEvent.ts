import { decideSignup, doesSignupNeedApproval } from '../selfSignup'
import type { TournamentSnapshot } from '../types'
import type { InboxOutcome } from './inboxOutcome'
import type { SignupEvent } from './signupRequest'

const maxSignupIdLength = 64

const isText = (value: unknown): value is string => typeof value === 'string'

/** The sign-up of an inbox event; null when it is not well-formed. */
const readSignupEvent = (data: unknown): SignupEvent | null => {
  const { signupId, name, members, expiresInMs } = (data ?? {}) as Record<string, unknown>
  if (!isText(signupId) || signupId.length === 0 || signupId.length > maxSignupIdLength) {
    return null
  }
  if (!isText(name) || !Array.isArray(members) || !members.every(isText)) {
    return null
  }
  return { signupId, name, members, ...(typeof expiresInMs === 'number' ? { expiresInMs } : {}) }
}

export type SignupOptions = {
  /** The organiser has said yes to this sign-up, so it is not held back again. */
  isApproved?: boolean
}

/**
 * The outcome of a sign-up that came through the host's inbox. A malformed one is dropped: the
 * host checked the shape before, so it can only be damaged. A sign-up that breaks a rule is
 * answered at once, also when it needs approval, so nobody has to decide on something that
 * cannot work. One that is fine but needs approval is held (not handled, so the host keeps it)
 * until the organiser decides. Every other one is answered, and a repeated delivery is answered
 * again with a refusal: the host takes only the first answer.
 */
export const handleSignup = (
  snapshot: TournamentSnapshot,
  data: unknown,
  { isApproved = false }: SignupOptions = {},
): InboxOutcome => {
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
  if (!isApproved && doesSignupNeedApproval(snapshot)) {
    return { isHandled: false, heldSignup: event }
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
