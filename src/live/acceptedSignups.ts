import type { SignupAnswer } from '../domain/selfReport/signupAnswer'

const storageKey = 'tourny-accepted-signups'
const maxRemembered = 100

type Accepted = Extract<SignupAnswer, { accepted: true }>

const isAccepted = (value: unknown): value is Accepted => {
  const item = value as Partial<Accepted> | null
  return (
    typeof item?.signupId === 'string' &&
    item.accepted === true &&
    typeof item.participantId === 'string' &&
    typeof item.participantName === 'string'
  )
}

const readAll = (storage: Storage): Accepted[] => {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(storageKey) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isAccepted) : []
  } catch {
    return []
  }
}

/**
 * The sign-ups this browser has accepted, so a repeated delivery of the same sign-up (after a
 * reload, or an answer that got lost) is answered with "accepted" again and the person is not
 * added twice. Only the newest few are kept; the host forgets a sign-up long before that.
 */
export const createAcceptedSignups = (getStorage: () => Storage) => ({
  find: (signupId: string): Accepted | undefined => {
    try {
      return readAll(getStorage()).find((item) => item.signupId === signupId)
    } catch {
      return undefined
    }
  },
  remember: (answer: Accepted) => {
    try {
      const storage = getStorage()
      const kept = readAll(storage).filter((item) => item.signupId !== answer.signupId)
      storage.setItem(storageKey, JSON.stringify([...kept, answer].slice(-maxRemembered)))
    } catch {
      // Without storage a repeated delivery is only caught by the rule against taken names.
    }
  },
})

export type AcceptedSignups = ReturnType<typeof createAcceptedSignups>

export const acceptedSignups = createAcceptedSignups(() => window.localStorage)
