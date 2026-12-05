import type { RootState } from '../store'
import { rerollRoundInSnapshot } from '../domain/phases/phaseState'
import {
  canAddParticipants,
  canChangeFirstPhaseSeeding,
  canDeleteParticipantNow,
  regenerateFirstPhaseRounds,
  regeneratesFirstPhase,
  withParticipantChange,
} from '../domain/phases/firstPhaseSeeding'
import {
  participantDeleted,
  participantRenamed,
  participantWithdrawalToggled,
  participantsReordered,
  participantsUpdated,
} from '../tournamentSlice'
import { createParticipant } from '../tournamentActions'
import {
  applyWithdrawalWalkovers,
  isAutoWalkoverEnabled,
  revertWithdrawalWalkovers,
} from '../domain/walkover'
import { finishRoundChange, introducesConflict } from './rounds'
import type { Participant } from '../tournamentTypes'
import type { TournamentCommand } from './types'

const reseedRounds = (state: RootState['tournament'], players: Participant[]) => {
  const reseeded = { ...state, players }
  if (regeneratesFirstPhase(reseeded)) {
    return regenerateFirstPhaseRounds(reseeded)
  }
  return rerollRoundInSnapshot(reseeded, 1)
}

const updateParticipantOrder = (ordered: Participant[], state: RootState['tournament']) => ({
  players: ordered,
  rounds: reseedRounds(state, ordered),
})

export const addParticipants =
  (names: string[]): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    // New participants cannot join a bracket or groups that are already running.
    if (names.length === 0 || !canAddParticipants(state)) {
      return
    }
    const players = [...state.players, ...names.map(createParticipant)]
    dispatch(participantsUpdated(withParticipantChange(state, players)))
  }

export const deleteParticipant =
  (id: string): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    if (!canDeleteParticipantNow(state, id)) {
      return
    }
    if (regeneratesFirstPhase(state)) {
      // The generated bracket is rebuilt without them.
      const players = state.players.filter((player) => player.id !== id)
      dispatch(participantsUpdated(withParticipantChange(state, players)))
      return
    }
    dispatch(participantDeleted(id))
  }

export const renameParticipant =
  (id: string, name: string): TournamentCommand =>
  (dispatch) => {
    dispatch(participantRenamed({ id, name }))
  }

/**
 * The rounds after the participant withdrew (open matches become walkovers) or came back
 * (their automatic walkovers are taken back). The same array when nothing changes.
 */
const getRoundsAfterWithdrawalToggle = (
  state: RootState['tournament'],
  players: Participant[],
  id: string,
) => {
  const withdrew = players.some((player) => player.id === id && player.withdrawn)
  if (withdrew && !isAutoWalkoverEnabled(state)) {
    return state.rounds
  }
  const changed = withdrew
    ? applyWithdrawalWalkovers(state.rounds, id, players)
    : revertWithdrawalWalkovers(state.rounds, id)
  const unchanged = changed.every((round, index) => round === state.rounds[index])
  if (unchanged) {
    return state.rounds
  }
  const next = { ...state, players }
  const rounds = finishRoundChange(next, changed)
  // Taking a walkover back must not change the sides of a later match that already has scores.
  return !withdrew && introducesConflict(state, rounds) ? state.rounds : rounds
}

export const toggleParticipantWithdrawal =
  (id: string): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    const players = state.players.map((player) =>
      player.id === id ? { ...player, withdrawn: !player.withdrawn } : player,
    )
    if (regeneratesFirstPhase(state)) {
      dispatch(participantsUpdated(withParticipantChange(state, players)))
      return
    }
    const rounds = getRoundsAfterWithdrawalToggle(state, players, id)
    if (rounds === state.rounds) {
      dispatch(participantWithdrawalToggled(id))
      return
    }
    dispatch(participantsUpdated({ players, rounds }))
  }

export const reorderParticipants =
  (draggedId: string, targetId: string): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    if (!canChangeFirstPhaseSeeding(state)) {
      return
    }
    const ordered = [...state.players]
    const from = ordered.findIndex((player) => player.id === draggedId)
    const to = ordered.findIndex((player) => player.id === targetId)
    if (from < 0 || to < 0) {
      return
    }
    const [dragged] = ordered.splice(from, 1)
    ordered.splice(to, 0, dragged)
    dispatch(participantsReordered(updateParticipantOrder(ordered, state)))
  }

export const shuffleParticipants = (): TournamentCommand => (dispatch, getState) => {
  const state = getState().tournament
  if (!canChangeFirstPhaseSeeding(state)) {
    return
  }
  const ordered = [...state.players]
  for (let index = ordered.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[ordered[index], ordered[swapIndex]] = [ordered[swapIndex], ordered[index]]
  }
  dispatch(participantsReordered(updateParticipantOrder(ordered, state)))
}
