import type { MessageKey } from '../../i18n'
import type { PairingFailure } from '../../live/playerApi'
import type { LinkStatus } from '../../live/playerConnection'

export const pairingFailureMessages: Record<PairingFailure, MessageKey> = {
  badCode: 'phoneCodeRefused',
  tooMany: 'phoneCodeTooMany',
  notReady: 'phoneCodeNotReady',
  otherTournament: 'phoneCodeOtherTournament',
  disabled: 'phoneCodeDisabled',
  unreachable: 'phoneCodeUnreachable',
}

export const linkStatusMessages: Record<LinkStatus, MessageKey> = {
  connecting: 'phoneConnecting',
  connected: 'phoneConnected',
  unknownDevice: 'phoneUnknownDevice',
  otherTournament: 'phoneOtherTournament',
  disabled: 'phoneDisabled',
  notReady: 'phoneNotReady',
  unreachable: 'phoneUnreachable',
}
