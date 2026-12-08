import {
  revokeDevicesOfRemovedParticipants,
  revokeParticipantDevices,
} from '../domain/selfReport/devices'
import type { SelfReportState, TournamentSnapshot } from '../domain/types'
import { selfReportUpdated } from '../tournamentSlice'
import type { TournamentCommand } from './types'

const updateSelfReport =
  (change: (section: SelfReportState, state: TournamentSnapshot) => SelfReportState) =>
  (): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    if (!state.selfReport) {
      return
    }
    const next = change(state.selfReport, state)
    if (next !== state.selfReport) {
      dispatch(selfReportUpdated(next))
    }
  }

/** Takes the registration of a participant's phone back. */
export const revokeRegistration = (participantId: string): TournamentCommand =>
  updateSelfReport((section) =>
    revokeParticipantDevices(section, participantId, new Date().toISOString()),
  )()

/** To run after an action that removed participants, so their phones lose access. */
export const revokeRemovedParticipantDevices = updateSelfReport((section, state) => {
  const participantIds = state.players.map((player) => player.id)
  return revokeDevicesOfRemovedParticipants(section, participantIds, new Date().toISOString())
})
