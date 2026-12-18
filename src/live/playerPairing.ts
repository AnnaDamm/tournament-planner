import type { PairingFailure, PlayerApi } from './playerApi'
import type { PlayerRegistration, RegistrationStore } from './playerSession'

export type PairingServices = {
  api: Pick<PlayerApi, 'pair' | 'unpair'>
  store: RegistrationStore
}

export type PairingResult =
  { kind: 'paired'; isStored: boolean } | { kind: PairingFailure; retryAfterMs?: number }

/**
 * Remembers the registration of this phone for its tournament; false when the browser could not
 * store it. A registration for another participant of the same tournament is given up at the host.
 */
export const keepRegistration = (
  { api, store }: PairingServices,
  registration: PlayerRegistration,
) => {
  const previous = store.list().find((item) => item.tournamentId === registration.tournamentId)
  const isStored = store.save(registration)
  // The host only replaces the phone of the same participant. A phone that changes hands must
  // not stay registered for the former one.
  if (previous && previous.participantId !== registration.participantId) {
    void api.unpair(previous)
  }
  return isStored
}

export const redeemPairingCode = async (
  services: PairingServices,
  token: string,
): Promise<PairingResult> => {
  const answer = await services.api.pair(token)
  if (answer.kind !== 'paired') {
    return answer
  }
  return { kind: 'paired', isStored: keepRegistration(services, answer.registration) }
}
