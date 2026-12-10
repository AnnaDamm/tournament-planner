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
  participantRatingChanged,
  participantRenamed,
  participantWithdrawalToggled,
  participantsReordered,
  participantsUpdated,
} from '../tournamentSlice'
import { createParticipant } from '../tournamentActions'
import { createId } from '../domain/ids'
import { areParticipantsTeams } from '../domain/teams/draw'
import type { ImportedParticipant } from '../domain/csv/participantImport'
import { undoCheckpointed } from '../undoHistory'
import { getRatingDirection, normalizeRating, sortByRating } from '../domain/rating'
import { forgetDismissedWalkovers, revertWithdrawalWalkovers } from '../domain/walkover'
import { introducesConflict } from '../domain/phases/resolutionConflicts'
import { finishRoundChange } from './rounds'
import { revokeRemovedParticipantDevices } from './selfReport'
import type { Participant } from '../tournamentTypes'
import type { TournamentCommand } from './types'

export const reseedRounds = (state: RootState['tournament'], players: Participant[]) => {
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

/** The participant of an import; only teams keep the members. */
const createImportedParticipant = (
  entry: ImportedParticipant,
  keepMembers: boolean,
): Participant => {
  const named = createParticipant(entry.name)
  const participant = entry.rating === undefined ? named : { ...named, rating: entry.rating }
  if (!keepMembers || entry.members.length === 0) {
    return participant
  }
  return { ...participant, members: entry.members.map((name) => ({ id: createId(), name })) }
}

export const addParticipantEntries =
  (entries: ImportedParticipant[]): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    // New participants cannot join a bracket or groups that are already running.
    if (entries.length === 0 || !canAddParticipants(state)) {
      return
    }
    // People entered for a later draw have no members yet, like the dialog says.
    const keepMembers = areParticipantsTeams(state)
    const added = entries.map((entry) => createImportedParticipant(entry, keepMembers))
    dispatch(participantsUpdated(withParticipantChange(state, [...state.players, ...added])))
  }

export const addParticipants = (names: string[]): TournamentCommand =>
  addParticipantEntries(names.map((name) => ({ name, members: [] })))

export const deleteParticipant =
  (id: string): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    if (!canDeleteParticipantNow(state, id)) {
      return
    }
    const name = state.players.find((player) => player.id === id)?.name
    dispatch(undoCheckpointed({ kind: 'participantDeleted', subject: name }))
    if (regeneratesFirstPhase(state)) {
      // The generated bracket is rebuilt without them.
      const players = state.players.filter((player) => player.id !== id)
      dispatch(participantsUpdated(withParticipantChange(state, players)))
    } else {
      dispatch(participantDeleted(id))
    }
    dispatch(revokeRemovedParticipantDevices())
  }

/** Renames a participant; the name is trimmed, and an empty name keeps the old one. */
export const renameParticipant =
  (id: string, name: string): TournamentCommand =>
  (dispatch) => {
    const trimmed = name.trim()
    if (!trimmed) {
      return
    }
    dispatch(participantRenamed({ id, name: trimmed }))
  }

/**
 * The rounds after the participant withdrew (finishRoundChange awards their open matches as
 * walkovers) or came back (their automatic walkovers are taken back). The same array when
 * nothing changes.
 */
const getRoundsAfterWithdrawalToggle = (
  state: RootState['tournament'],
  players: Participant[],
  id: string,
) => {
  const withdrew = players.some((player) => player.id === id && player.withdrawn)
  const next = { ...state, players }
  if (withdrew) {
    // A fresh withdrawal awards again what was cleared before.
    const rounds = finishRoundChange(next, forgetDismissedWalkovers(state.rounds, id))
    return rounds.every((round, index) => round === state.rounds[index]) ? state.rounds : rounds
  }
  const reverted = revertWithdrawalWalkovers(state.rounds, id)
  if (reverted.every((round, index) => round === state.rounds[index])) {
    return state.rounds
  }
  const rounds = finishRoundChange(next, reverted)
  // Taking a walkover back must not change the sides of a later match that already has scores.
  // Then the participant is still reinstated (a plain toggle) and the walkovers stay; the
  // organiser clears them by hand after clearing the dependent result.
  return introducesConflict(state, rounds) ? state.rounds : rounds
}

/** The participants and rounds after a participant withdrew or came back. */
export const getWithdrawalToggleChange = (state: RootState['tournament'], id: string) => {
  const players = state.players.map((player) =>
    player.id === id ? { ...player, withdrawn: !player.withdrawn } : player,
  )
  if (regeneratesFirstPhase(state)) {
    return withParticipantChange(state, players)
  }
  return { players, rounds: getRoundsAfterWithdrawalToggle(state, players, id) }
}

export const toggleParticipantWithdrawal =
  (id: string): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    const change = getWithdrawalToggleChange(state, id)
    const toggled = change.players.find((player) => player.id === id)
    if (toggled?.withdrawn) {
      dispatch(undoCheckpointed({ kind: 'participantWithdrawn', subject: toggled.name }))
    }
    if (regeneratesFirstPhase(state) || change.rounds !== state.rounds) {
      dispatch(participantsUpdated(change))
      return
    }
    dispatch(participantWithdrawalToggled(id))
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
    dispatch(undoCheckpointed({ kind: 'participantsReseeded' }))
    dispatch(participantsReordered(updateParticipantOrder(ordered, state)))
  }

/** Sets or clears (undefined) the rating of a participant; it does not touch the seeding. */
export const setParticipantRating =
  (id: string, rating: number | undefined): TournamentCommand =>
  (dispatch) => {
    dispatch(participantRatingChanged({ id, rating: normalizeRating(rating) }))
  }

/** Seeds the table by rating (best first, unrated last); only while the seeding can change. */
export const seedByRating = (): TournamentCommand => (dispatch, getState) => {
  const state = getState().tournament
  if (!canChangeFirstPhaseSeeding(state)) {
    return
  }
  const ordered = sortByRating(state.players, getRatingDirection(state))
  const unchanged = ordered.every((player, index) => player === state.players[index])
  if (unchanged) {
    return
  }
  dispatch(undoCheckpointed({ kind: 'participantsSeededByRating' }))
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
  dispatch(undoCheckpointed({ kind: 'participantsReseeded' }))
  dispatch(participantsReordered(updateParticipantOrder(ordered, state)))
}
