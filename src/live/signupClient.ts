import { createSubmissionId } from './submissionId'

export const signupClientStorageKey = 'tourny-signup-client'

/**
 * The random id of this browser that the host counts sign-ups by. It is only a way to be fair to
 * honest people (the host also limits by address), so a cleared browser simply gets a new one.
 */
export const getSignupClientId = (getStorage: () => Storage) => {
  try {
    const stored = getStorage().getItem(signupClientStorageKey)
    if (stored) {
      return stored
    }
    const created = createSubmissionId()
    getStorage().setItem(signupClientStorageKey, created)
    return created
  } catch {
    // Storage is blocked: this page load counts as one device.
    return createSubmissionId()
  }
}
