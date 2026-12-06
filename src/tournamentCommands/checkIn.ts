import type { AppDispatch, RootState } from '../store'
import { getCheckInStartPlan, isCheckInOpen } from '../domain/checkIn'
import { regeneratesFirstPhase } from '../domain/phases/firstPhaseSeeding'
import { participantsCheckedIn, participantsUpdated } from '../tournamentSlice'
import { runInLatestUndoStep, undoCheckpointed } from '../undoHistory'
import { getWithdrawalToggleChange, reseedRounds } from './participants'
import type { TournamentCommand } from './types'

type State = RootState['tournament']

export const toggleParticipantCheckIn =
  (id: string): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    const player = state.players.find((item) => item.id === id)
    if (!player || player.withdrawn || !isCheckInOpen(state)) {
      return
    }
    dispatch(participantsCheckedIn({ ids: [id], checkedIn: !player.checkedIn }))
  }

const setCheckInOfAll =
  (checkedIn: boolean): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    if (!isCheckInOpen(state)) {
      return
    }
    const ids = state.players.filter((player) => !player.withdrawn).map((player) => player.id)
    dispatch(participantsCheckedIn({ ids, checkedIn }))
  }

export const checkInAllParticipants = () => setCheckInOfAll(true)

export const resetCheckIn = () => setCheckInOfAll(false)

/**
 * The tournament with the given participants withdrawn one after the other, through the same
 * rules as a single withdrawal (a generated bracket is rebuilt, walkovers are awarded).
 */
const withdrawAll = (state: State, ids: string[]) => {
  const withdrawn = ids.reduce((current, id) => {
    const change = getWithdrawalToggleChange(current, id)
    return { ...current, ...change }
  }, state)
  // A planned first round (Swiss) is paired again without the people who left.
  const alreadyRebuilt = regeneratesFirstPhase(state) || withdrawn.rounds.length === 0
  const rounds = alreadyRebuilt ? withdrawn.rounds : reseedRounds(withdrawn, withdrawn.players)
  return { players: withdrawn.players, rounds }
}

/**
 * Withdraws everyone who is not checked in as one undo step. Does nothing when everyone is
 * checked in, check-in is not open or fewer than two participants would stay. True when it
 * withdrew someone, so the caller can fold the start into the same undo step.
 */
export const withdrawNotCheckedIn = (dispatch: AppDispatch, getState: () => RootState): boolean => {
  const state = getState().tournament
  const { notCheckedInIds, canWithdraw } = getCheckInStartPlan(state)
  if (notCheckedInIds.length === 0 || !canWithdraw) {
    return false
  }
  dispatch(undoCheckpointed({ kind: 'checkInWithdrawn', subject: notCheckedInIds.length }))
  dispatch(participantsUpdated(withdrawAll(state, notCheckedInIds)))
  return true
}

/**
 * Starts after withdrawing the participants who are not checked in, after the organiser agreed.
 * The withdrawals and the start form one undo step.
 */
export const startAfterCheckInWithdrawals =
  (start: TournamentCommand): TournamentCommand =>
  (dispatch, getState) => {
    if (withdrawNotCheckedIn(dispatch, getState)) {
      runInLatestUndoStep(dispatch, () => dispatch(start))
      return
    }
    dispatch(start)
  }

/**
 * Starts right away, or hands the participants who are not checked in to onConfirmationNeeded
 * so the organiser can decide first.
 */
export const startUnlessCheckInIncomplete =
  (
    start: TournamentCommand,
    onConfirmationNeeded: (notCheckedInIds: string[]) => void,
  ): TournamentCommand =>
  (dispatch, getState) => {
    const { notCheckedInIds } = getCheckInStartPlan(getState().tournament)
    if (notCheckedInIds.length === 0) {
      dispatch(start)
      return
    }
    onConfirmationNeeded(notCheckedInIds)
  }
