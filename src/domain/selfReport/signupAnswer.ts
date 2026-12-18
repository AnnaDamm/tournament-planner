import type { SignupRefusal } from '../selfSignup'

/** What the organiser tells the host about a sign-up; the host answers the waiting phone. */
export type SignupAnswer = { signupId: string } & (
  | { accepted: true; participantId: string; participantName: string }
  | { accepted: false; reason: SignupRefusal }
)
