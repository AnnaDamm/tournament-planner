import { getDeviceStatus } from '../../domain/selfReport/devices'
import type { TournamentSnapshot } from '../../domain/types'
import { t } from '../../i18n'

export type Recipient = {
  id: string
  name: string
  /** Null without a registered phone. */
  deviceId: string | null
}

export const getRecipients = (
  { players, selfReport }: Pick<TournamentSnapshot, 'players' | 'selfReport'>,
  participantIds: string[],
): Recipient[] =>
  participantIds.flatMap((participantId) => {
    const player = players.find((candidate) => candidate.id === participantId)
    if (!player) {
      return []
    }
    const status = getDeviceStatus(selfReport, participantId)
    const deviceId = status.kind === 'registered' ? status.deviceId : null
    return [{ id: player.id, name: player.name, deviceId }]
  })

export const describeConnection = (
  { deviceId }: Recipient,
  onlineDeviceIds: ReadonlySet<string> | null,
) => {
  if (!deviceId) {
    return t('messageNoPhone')
  }
  if (!onlineDeviceIds) {
    return t('messageRegistered')
  }
  return t(onlineDeviceIds.has(deviceId) ? 'messageConnected' : 'messageNotConnected')
}
