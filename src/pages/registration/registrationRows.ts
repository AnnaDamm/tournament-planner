import { getDeviceStatus, type DeviceStatus } from '../../domain/selfReport/devices'
import { areParticipantsTeams } from '../../domain/teams/draw'
import type { TournamentSnapshot } from '../../domain/types'
import { tf, type MessageKey } from '../../i18n'

export type RegistrationRowData = {
  id: string
  name: string
  members: string
  isWithdrawn: boolean
  status: DeviceStatus
}

/**
 * One row per participant, which is who pairs a phone: a player, a fixed or drawn team, or every
 * person when the teams are drawn anew each round.
 */
export const getRegistrationRows = (snapshot: TournamentSnapshot): RegistrationRowData[] =>
  snapshot.players.map((player) => ({
    id: player.id,
    name: player.name,
    members: player.members?.map((member) => member.name).join(', ') ?? '',
    isWithdrawn: Boolean(player.withdrawn),
    status: getDeviceStatus(snapshot.selfReport, player.id),
  }))

export type TeamNotice = 'drawFirst' | 'onePhonePerTeam' | null

export const getTeamNotice = (
  snapshot: Pick<TournamentSnapshot, 'participantType' | 'teams' | 'players'>,
): TeamNotice => {
  if (areParticipantsTeams(snapshot)) {
    return 'onePhonePerTeam'
  }
  // People of a "draw once" tournament register for their team, so the teams come first.
  const isWaitingForDraw =
    snapshot.participantType === 'teams' && snapshot.teams.mode === 'drawOnce'
  return isWaitingForDraw ? 'drawFirst' : null
}

const getChangeMessage = (previous: DeviceStatus, next: DeviceStatus): MessageKey | null => {
  if (next.kind === 'registered') {
    const isSameDevice = previous.kind === 'registered' && previous.deviceId === next.deviceId
    return isSameDevice ? null : 'registrationNowRegistered'
  }
  return previous.kind === 'registered' ? 'registrationNowRevoked' : null
}

/** What to announce when registrations changed; empty when none did. */
export const describeStatusChanges = (
  previous: RegistrationRowData[],
  next: RegistrationRowData[],
) => {
  const before = new Map(previous.map((row) => [row.id, row.status]))
  const messages = next.flatMap(({ id, name, status }) => {
    const old = before.get(id)
    const key = old ? getChangeMessage(old, status) : null
    return key ? [tf(key, { name })] : []
  })
  return messages.join(' ')
}

/** The link in the QR code. The code is in the fragment, which is never sent to the server. */
export const getPairingLink = (viewerUrl: string, token: string) => {
  const link = new URL('player', viewerUrl)
  link.hash = `pair=${token}`
  return link.toString()
}

/** The link in the sign-up QR code: the same for everybody, so nothing secret is in it. */
export const getSignupLink = (viewerUrl: string, tournamentId: string) => {
  const link = new URL('player', viewerUrl)
  link.hash = `signup=${encodeURIComponent(tournamentId)}`
  return link.toString()
}

/** Minutes and seconds until a time, such as "9:05"; null once it has passed. */
export const formatRemaining = (expiresAt: string, now: number) => {
  const seconds = Math.ceil((Date.parse(expiresAt) - now) / 1000)
  if (!(seconds > 0)) {
    return null
  }
  const rest = String(seconds % 60).padStart(2, '0')
  return `${Math.floor(seconds / 60)}:${rest}`
}
