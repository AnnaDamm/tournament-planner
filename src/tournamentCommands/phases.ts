import {
  startFirstPhase as startFirstPhaseInSnapshot,
  startNextPhase as startNextPhaseInSnapshot,
} from '../domain/phases/phaseState'
import { getAutoDrawnPlayers } from '../domain/teams/drawPermissions'
import { createEvaluationContext, startReadyRounds } from '../tournament'
import { firstPhaseStarted, nextPhaseStarted, teamsDrawn } from '../tournamentSlice'
import { revokeRemovedParticipantDevices } from './selfReport'
import type { TournamentCommand } from './types'

/** Starts the next phase when the active one is complete: resolves entrants and adds its rounds. */
export const startNextPhase = (): TournamentCommand => (dispatch, getState) => {
  const state = getState().tournament
  const next = startNextPhaseInSnapshot(state)
  if (next === state) {
    return
  }
  dispatch(
    nextPhaseStarted({
      phases: next.phases,
      rounds: startReadyRounds(createEvaluationContext(state).rules, next.rounds, state.courtCount),
    }),
  )
}

/** Creates the rounds of the first phase when the mode plans them all at once (brackets). */
export const startFirstPhase = (): TournamentCommand => (dispatch, getState) => {
  const state = getState().tournament
  if (state.players.filter((player) => !player.withdrawn).length < 2) {
    return
  }
  // "Draw once" teams are drawn before the bracket is built, so matches never reference people.
  const drawn = getAutoDrawnPlayers(state)
  const base = drawn ? { ...state, players: drawn } : state
  const started = startFirstPhaseInSnapshot(base)
  if (started === base) {
    return
  }
  if (drawn) {
    dispatch(teamsDrawn({ players: drawn, rounds: state.rounds }))
    // The drawn teams replace the people, whose phones then belong to nobody.
    dispatch(revokeRemovedParticipantDevices())
  }
  dispatch(firstPhaseStarted(started.rounds))
}
