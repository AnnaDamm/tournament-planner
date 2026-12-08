import { rerollRoundInSnapshot } from '../domain/phases/phaseState'
import { dissolveTeams, drawTeams as drawTeamsOf, hasDrawnTeams } from '../domain/teams/draw'
import { canChangeDrawnTeams } from '../domain/teams/drawPermissions'
import { participantMembersChanged, teamsDrawn } from '../tournamentSlice'
import type { Member, Participant } from '../tournamentTypes'
import type { RootState } from '../store'
import { undoCheckpointed } from '../undoHistory'
import { finishRoundChange } from './rounds'
import { revokeRemovedParticipantDevices } from './selfReport'
import type { TournamentCommand } from './types'

type State = RootState['tournament']

const replaceTeams = (state: State, players: Participant[]) => {
  const next = { ...state, players }
  const [first] = state.rounds
  // A planned first round is planned again with the new teams.
  const rounds =
    first && first.matches.length > 0
      ? finishRoundChange(next, rerollRoundInSnapshot(next, first.number))
      : state.rounds
  return { players, rounds }
}

/** Draws (or redraws) the teams of the "draw once" mode out of the entered people. */
export const drawTeams = (): TournamentCommand => (dispatch, getState) => {
  const state = getState().tournament
  if (state.participantType !== 'teams' || !canChangeDrawnTeams(state)) {
    return
  }
  dispatch(undoCheckpointed({ kind: 'teamsDrawn' }))
  dispatch(teamsDrawn(replaceTeams(state, drawTeamsOf(state.players, state.teams.teamSize))))
  dispatch(revokeRemovedParticipantDevices())
}

/** Dissolves the drawn teams back into the entered people. */
export const undoTeamDraw = (): TournamentCommand => (dispatch, getState) => {
  const state = getState().tournament
  if (!hasDrawnTeams(state.players) || !canChangeDrawnTeams(state)) {
    return
  }
  dispatch(undoCheckpointed({ kind: 'teamsDrawn' }))
  dispatch(teamsDrawn(replaceTeams(state, dissolveTeams(state.players))))
  dispatch(revokeRemovedParticipantDevices())
}

export const setParticipantMembers =
  (id: string, members: Member[]): TournamentCommand =>
  (dispatch) => {
    dispatch(participantMembersChanged({ id, members }))
  }
