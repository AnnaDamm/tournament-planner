import { createHash, randomBytes } from 'node:crypto'

export const pairingCodeLifetimeMs = 10 * 60_000

export type PairingTarget = { tournamentId: string; participantId: string }
type PairingCode = PairingTarget & { expiresAt: number }

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

/** One-time pairing codes. Only their hashes are kept, and only in memory. */
export const createPairingCodes = (now: () => number) => {
  const codes = new Map<string, PairingCode>()

  const isReplacedBy = (code: PairingCode, target: PairingTarget) => {
    const isSameParticipant =
      code.tournamentId === target.tournamentId && code.participantId === target.participantId
    return isSameParticipant || code.expiresAt <= now()
  }

  /** Drops the participant's open code, and every expired one. */
  const dropReplacedCodes = (target: PairingTarget) => {
    for (const [hash, code] of codes) {
      if (isReplacedBy(code, target)) {
        codes.delete(hash)
      }
    }
  }

  const remove = (token: string) => {
    codes.delete(hashToken(token))
  }

  return {
    /** By token, so a late or reordered request cannot end a newer code of the participant. */
    cancel: remove,
    /** A new code for a participant; it cancels the previous one of that participant. */
    issue: ({ tournamentId, participantId }: PairingTarget) => {
      dropReplacedCodes({ tournamentId, participantId })
      const token = randomBytes(16).toString('base64url')
      const expiresAt = now() + pairingCodeLifetimeMs
      codes.set(hashToken(token), { tournamentId, participantId, expiresAt })
      return { token, expiresAt: new Date(expiresAt).toISOString() }
    },
    /** The code of a token that is still valid; it stays usable until `consume`. */
    find: (token: string) => {
      const code = codes.get(hashToken(token))
      return code && code.expiresAt > now() ? code : null
    },
    consume: remove,
  }
}

export type PairingCodes = ReturnType<typeof createPairingCodes>
