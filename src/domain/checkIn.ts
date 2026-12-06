import type { Participant, TournamentSettings, TournamentSnapshot } from './types'
import { canChangeFirstPhaseSeeding } from './phases/firstPhaseSeeding'

type CheckInSnapshot = Pick<
  TournamentSnapshot,
  | 'phases'
  | 'players'
  | 'rounds'
  | 'scoring'
  | 'tieBreakers'
  | 'ratingDirection'
  | 'checkInBeforeStart'
>

/** The least number of participants a tournament needs to start. */
const MIN_STARTING_PARTICIPANTS = 2

export const isCheckInEnabled = (settings: Pick<TournamentSettings, 'checkInBeforeStart'>) =>
  settings.checkInBeforeStart === true

const isActive = (player: Participant) => !player.withdrawn

/**
 * Whether people can still be checked in: the setting is on and the tournament has not started,
 * which is the same moment the first phase can still be rebuilt.
 */
export const isCheckInOpen = (snapshot: CheckInSnapshot) =>
  isCheckInEnabled(snapshot) &&
  !snapshot.rounds.some((round) => round.startedAt) &&
  canChangeFirstPhaseSeeding(snapshot)

/** How many of the active participants are checked in. */
export const getCheckInCounts = (players: Participant[]) => {
  const active = players.filter(isActive)
  return { checkedIn: active.filter((player) => player.checkedIn).length, total: active.length }
}

export type CheckInStartPlan = {
  /** Active participants who are not checked in, in table order. */
  notCheckedInIds: string[]
  /** False when withdrawing them would leave fewer than two participants. */
  canWithdraw: boolean
}

/** Who would be withdrawn when the tournament starts now. Empty when check-in is not open. */
export const getCheckInStartPlan = (snapshot: CheckInSnapshot): CheckInStartPlan => {
  if (!isCheckInOpen(snapshot)) {
    return { notCheckedInIds: [], canWithdraw: true }
  }
  const active = snapshot.players.filter(isActive)
  const notCheckedIn = active.filter((player) => !player.checkedIn)
  return {
    notCheckedInIds: notCheckedIn.map((player) => player.id),
    canWithdraw: active.length - notCheckedIn.length >= MIN_STARTING_PARTICIPANTS,
  }
}
