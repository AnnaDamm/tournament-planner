import type { ParticipantId, ReportAction, ReportActor } from '../types'
import type { Effect, OrganiserNotice, PlayerNotice } from './machineTypes'

export const organiser: ReportActor = { kind: 'organiser' }

export const player = (id: ParticipantId): ReportActor => ({ kind: 'player', id })

type LogDetails = { matchId: string; at: string; actor: ReportActor; action: ReportAction }

export const log = ({ matchId, at, actor, action }: LogDetails): Effect => ({
  type: 'log',
  entry: { at, actor, action, matchId },
})

export const notifyOrganiser = (notice: OrganiserNotice): Effect => ({
  type: 'notifyOrganiser',
  notice,
})

export const notifyPlayers = (to: ParticipantId[], notice: PlayerNotice): Effect => ({
  type: 'notifyPlayers',
  to,
  notice,
})
