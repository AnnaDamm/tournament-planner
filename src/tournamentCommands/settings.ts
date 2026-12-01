import { normalizeTeamSettings } from '../domain/teams/settings'
import { mergePhasesOnSave } from '../domain/phases/scope'
import { createEvaluationContext } from '../tournament'
import { settingsSaved } from '../tournamentSlice'
import type { TournamentSettings } from '../tournamentTypes'
import { updateRoundsForCourtCount } from '../tournamentActions'
import type { TournamentCommand } from './types'

export const saveTournamentSettings =
  (settings: TournamentSettings): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    // Started phases stay as they are; the others keep their entrants and start time.
    const phases = mergePhasesOnSave(state.phases, settings.phases, state.rounds)
    const saved = {
      ...settings,
      phases,
      // The way teams are formed is fixed once a round started; redrawing every round needs
      // Swiss phases only.
      teams: state.rounds.some((round) => round.startedAt)
        ? state.teams
        : normalizeTeamSettings(settings.teams, phases),
    }
    const { rules } = createEvaluationContext(saved)
    dispatch(
      settingsSaved({
        settings: saved,
        rounds: updateRoundsForCourtCount(rules, state.rounds, saved.courtCount),
      }),
    )
  }
