/** What a phone asked for: a person or team, as the host stored it in the inbox. */
export type SignupEvent = {
  signupId: string
  name: string
  members: string[]
  /** How long the host still waits for the answer, when it sent the event (milliseconds). */
  expiresInMs?: number
}
