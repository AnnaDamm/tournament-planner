import { canRedrawEachRound } from '../../../domain/teams/settings'
import type { Phase, TournamentSettings } from '../../../domain/types'

type HintInput = {
  participantType: TournamentSettings['participantType']
  teamMode: TournamentSettings['teams']['mode']
  phases: Pick<Phase, 'mode'>[]
  /** Any round started. */
  started: boolean
}

/**
 * The message key that says why the edited phases cannot be saved as they are: teams drawn
 * every round need Swiss phases only. Saving would otherwise discard the edit (started
 * tournament) or switch the teams to "draw once" without a word.
 */
export const getTeamsPhaseHint = ({ participantType, teamMode, phases, started }: HintInput) => {
  if (participantType !== 'teams' || teamMode !== 'drawEachRound') {
    return null
  }
  if (canRedrawEachRound(phases)) {
    return null
  }
  return started ? 'teamsDrawEachRoundStartedNeedsSwiss' : 'teamsDrawEachRoundNeedsSwiss'
}
