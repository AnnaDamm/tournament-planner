import type { SignupServices } from '../../live/playerSignup'
import type { PhoneServices } from './phoneServices'

const wait = (delayMs: number) => new Promise<void>((resolve) => setTimeout(resolve, delayMs))

/** The services of the phone plus the clock and the waiting that the sign-up needs. */
export const getSignupServices = (services: PhoneServices): SignupServices => ({
  ...services,
  wait,
  now: Date.now,
})
