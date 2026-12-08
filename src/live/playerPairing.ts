import type { PairingFailure, PlayerApi } from './playerApi'
import type { RegistrationStore } from './playerSession'

export type PairingServices = {
  api: Pick<PlayerApi, 'pair' | 'unpair'>
  store: RegistrationStore
}

export type PairingResult =
  { kind: 'paired'; isStored: boolean } | { kind: PairingFailure; retryAfterMs?: number }

export const redeemPairingCode = async (
  { api, store }: PairingServices,
  token: string,
): Promise<PairingResult> => {
  const answer = await api.pair(token)
  if (answer.kind !== 'paired') {
    return answer
  }
  const { registration } = answer
  const previous = store.list().find((item) => item.tournamentId === registration.tournamentId)
  const isStored = store.save(registration)
  // The host only replaces the phone of the same participant. A phone that changes hands must
  // not stay registered for the former one.
  if (previous && previous.participantId !== registration.participantId) {
    void api.unpair(previous)
  }
  return { kind: 'paired', isStored }
}
