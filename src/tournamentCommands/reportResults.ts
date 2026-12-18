import type { InboxOutcome } from '../domain/selfReport/inboxEvents'
import { withParticipantChange } from '../domain/phases/firstPhaseSeeding'
import { participantsUpdated, selfReportUpdated } from '../tournamentSlice'
import type { Match, Participant } from '../tournamentTypes'
import { updateRoundMatch } from './rounds'
import type { TournamentCommand } from './types'

/** Stores a result the players agreed on exactly like a score the organiser types in. */
const storeReportedResult =
  (match: Match): TournamentCommand =>
  (dispatch, getState) => {
    const { rounds } = getState().tournament
    const index = rounds.findIndex((round) => round.matches.some((item) => item.id === match.id))
    if (index >= 0) {
      // The state machine has already checked that the result is not blocked.
      dispatch(updateRoundMatch(index, match, true))
    }
  }

/** Adds a participant who signed up by QR code, like "Add participants" does. */
const addSignedUpParticipant =
  (participant: Participant): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    const players = [...state.players, participant]
    dispatch(participantsUpdated(withParticipantChange(state, players)))
  }

export const applyInboxOutcome =
  ({ selfReport, result, signup }: InboxOutcome): TournamentCommand =>
  (dispatch) => {
    if (signup?.participant) {
      dispatch(addSignedUpParticipant(signup.participant))
    }
    // The report first: the stored result is then recognised as the agreed one.
    if (selfReport) {
      dispatch(selfReportUpdated(selfReport))
    }
    if (result) {
      dispatch(storeReportedResult(result))
    }
  }
