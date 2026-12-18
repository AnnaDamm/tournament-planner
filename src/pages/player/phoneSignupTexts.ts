import type { MessageKey } from '../../i18n'
import type { SignupFailure } from '../../live/signupApi'

export const signupFailureMessages: Record<SignupFailure, MessageKey> = {
  'empty-name': 'phoneSignupFailEmptyName',
  'name-too-long': 'phoneSignupFailNameTooLong',
  'too-many-members': 'phoneSignupFailTooManyMembers',
  duplicate: 'phoneSignupFailDuplicate',
  started: 'phoneSignupFailStarted',
  closed: 'phoneSignupFailClosed',
  disabled: 'phoneSignupFailDisabled',
  'other-tournament': 'phoneSignupFailOtherTournament',
  'device-limit': 'phoneSignupFailDeviceLimit',
  'address-limit': 'phoneSignupFailAddressLimit',
  declined: 'phoneSignupFailDeclined',
  timeout: 'phoneSignupFailTimeout',
  busy: 'phoneSignupFailBusy',
  tooMany: 'phoneSignupFailTooMany',
  notReady: 'phoneSignupFailNotReady',
  unreachable: 'phoneSignupFailUnreachable',
}

/** Failures that are about what was typed, so the focus goes back to the field. */
export const isInputFailure = (failure: SignupFailure) =>
  ['empty-name', 'name-too-long', 'too-many-members', 'duplicate'].includes(failure)
