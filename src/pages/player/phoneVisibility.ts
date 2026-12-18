import type { LinkStatus } from '../../live/playerConnection'

/** Whether the connection must wait: one of the things that change the registration is running. */
export const isAnyRunning = (...flags: boolean[]) => flags.includes(true)

/**
 * The line about the connection is hidden when the confirmation of a sign-up already says that
 * reporting is switched off, so the page does not tell the same thing twice.
 */
export const showsLinkStatus = (
  hasRegistration: boolean,
  hasSignedUp: boolean,
  status: LinkStatus,
) => hasRegistration && !(hasSignedUp && status === 'disabled')
