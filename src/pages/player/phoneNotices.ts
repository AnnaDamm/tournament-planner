import { t, tf } from '../../i18n'
import type { PairingResult } from '../../live/playerPairing'
import type { PlayerRegistration } from '../../live/playerSession'
import { pairingFailureMessages } from './phoneMessages'

type Situation = {
  isPairing: boolean
  result: PairingResult | null
  ended: PlayerRegistration | null
  wasUnregistered: boolean
}

const describePairing = (result: PairingResult | null) => {
  if (!result) {
    return null
  }
  if (result.kind !== 'paired') {
    return t(pairingFailureMessages[result.kind])
  }
  return result.isStored ? null : t('phoneNotStored')
}

/** What happened to the registration, apart from the state of the connection. */
export const getPhoneNotices = ({ isPairing, result, ended, wasUnregistered }: Situation) => {
  if (isPairing) {
    return [t('phonePairing')]
  }
  const endedNotice = ended && tf('phoneEnded', { tournament: ended.tournamentName })
  const unregisteredNotice = wasUnregistered ? t('phoneUnregistered') : null
  return [describePairing(result), endedNotice, unregisteredNotice].filter((notice) => notice)
}
