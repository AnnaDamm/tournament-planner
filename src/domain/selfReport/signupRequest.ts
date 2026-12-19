/** What a phone asked for: a person or team, as the host stored it in the inbox. */
export type SignupEvent = {
  signupId: string
  name: string
  members: string[]
  /** When the host stops waiting for the answer (milliseconds); unset in events of older hosts. */
  expiresAt?: number
}
