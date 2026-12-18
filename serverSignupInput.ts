import { asRecord, isShortString } from './serverJson.js'

// The same limits as the organiser's app (src/domain/selfSignup.ts); the host has no domain imports.
const maxNameLength = 80
const maxMembers = 20
// Blank lines are dropped before the members are counted, so the raw list may be a little longer.
const maxRawMembers = 100
const idPattern = /^[\w-]{16,64}$/

export type SignupRequest = {
  tournamentId: string
  /** Random id of the phone, kept in its browser; the limit per device counts by it. */
  clientId: string
  /** Random id of this attempt, so the same request sent twice is one sign-up. */
  requestId: string
  name: string
  members: string[]
}

export type SignupInputRefusal = 'empty-name' | 'name-too-long' | 'too-many-members'

// The same as cleanName in src/domain/cleanName.ts: invisible characters are dropped, the rest of
// the name is written in NFC, and runs of white space become one space.
const invisibleCharacters =
  /[\u{AD}\u{180E}\u{200B}\u{200E}\u{200F}\u{202A}-\u{202E}\u{2060}-\u{2064}\u{2066}-\u{2069}\u{FEFF}]/gu

const cleanName = (value: string) =>
  value.replace(invisibleCharacters, '').normalize('NFC').replace(/\s+/g, ' ').trim()

const isText = (value: unknown): value is string => typeof value === 'string'

const readMembers = (value: unknown) => {
  if (value === undefined) {
    return []
  }
  return Array.isArray(value) && value.length <= maxRawMembers && value.every(isText) ? value : null
}

/** The refusal of the cleaned names, or null when they are fine. */
const nameRefusal = (name: string, members: string[]): SignupInputRefusal | null => {
  if (!name) {
    return 'empty-name'
  }
  if (members.length > maxMembers) {
    return 'too-many-members'
  }
  return [name, ...members].some((item) => item.length > maxNameLength) ? 'name-too-long' : null
}

export type SignupInput =
  | { request: SignupRequest; refusal?: undefined }
  | { request?: undefined; refusal: SignupInputRefusal | 'invalid' }

/** The body of a sign-up: `{ tournamentId, clientId, requestId, name, members? }`. */
export const readSignupRequest = (body: unknown): SignupInput => {
  const { tournamentId, clientId, requestId, name, members } = asRecord(body)
  const rawMembers = readMembers(members)
  const hasIds = isShortString(tournamentId) && idPattern.test(String(clientId))
  if (!hasIds || !idPattern.test(String(requestId)) || !isText(name) || !rawMembers) {
    return { refusal: 'invalid' }
  }
  const cleanMembers = rawMembers.map(cleanName).filter(Boolean)
  const cleanedName = cleanName(name)
  const refusal = nameRefusal(cleanedName, cleanMembers)
  if (refusal) {
    return { refusal }
  }
  return {
    request: {
      tournamentId,
      clientId: String(clientId),
      requestId: String(requestId),
      name: cleanedName,
      members: cleanMembers,
    },
  }
}

/** The answer of the organiser: `{ signupId, accepted, participantId?, participantName?, reason? }`. */
export type SignupAnswerInput =
  | { signupId: string; accepted: true; participantId: string; participantName: string }
  | { signupId: string; accepted: false; reason: string }

export const readSignupAnswer = (body: unknown): SignupAnswerInput | null => {
  const { signupId, accepted, participantId, participantName, reason } = asRecord(body)
  if (!isShortString(signupId)) {
    return null
  }
  if (accepted === true && isShortString(participantId) && isShortString(participantName, 400)) {
    return { signupId, accepted, participantId, participantName }
  }
  if (accepted === false && isShortString(reason, 40)) {
    return { signupId, accepted, reason }
  }
  return null
}
