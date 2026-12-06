import { addRoundExtraMinutes } from '../domain/schedule/roundCountdown'
import { roundSettingsChanged } from '../tournamentSlice'
import type { TournamentCommand } from './types'

/** Gives one round more time on its countdown. */
export const extendRoundTime =
  (number: number, minutes: number): TournamentCommand =>
  (dispatch, getState) => {
    const { rounds } = getState().tournament
    dispatch(roundSettingsChanged(addRoundExtraMinutes(rounds, number, minutes)))
  }
