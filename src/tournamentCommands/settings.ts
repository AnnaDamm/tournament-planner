import { rerollRoundInSnapshot } from '../domain/phases/phaseState'
import { mergePhasesOnSave } from '../domain/phases/scope'
import { dissolveTeams, hasDrawnTeams } from '../domain/teams/draw'
import { canRedrawEachRound, normalizeTeamSettings } from '../domain/teams/settings'
import { isSportLocked } from '../domain/sports/lock'
import { createEvaluationContext } from '../tournament'
import { settingsSaved } from '../tournamentSlice'
import type { RootState } from '../store'
import type { TournamentSettings } from '../tournamentTypes'
import { updateRoundsForCourtCount } from '../tournamentActions'
import { finishRoundChange } from './rounds'
import type { TournamentCommand } from './types'

type State = RootState['tournament']

const withLockedSport = (settings: TournamentSettings, state: State) => {
  const { rules: _rules, ...scoring } = settings.scoring
  const { sport, rules } = state.scoring
  return { ...scoring, sport, ...(rules ? { rules } : {}) }
}

export const saveTournamentSettings =
  (settings: TournamentSettings): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    const started = state.rounds.some((round) => round.startedAt)
    const redrawing = state.participantType === 'teams' && state.teams.mode === 'drawEachRound'
    // Started phases stay as they are; the others keep their entrants and start time.
    let phases = mergePhasesOnSave(state.phases, settings.phases, state.rounds)
    // Teams redrawn every round need Swiss phases only; a started tournament keeps them.
    if (started && redrawing && !canRedrawEachRound(phases)) {
      phases = state.phases
    }
    const saved = {
      ...settings,
      // Generated rounds keep formats of the sport they were created with: no change then.
      scoring: isSportLocked(state.rounds) ? withLockedSport(settings, state) : settings.scoring,
      phases,
      // The way teams are formed is fixed once a round started; redrawing every round needs
      // Swiss phases only.
      teams: started ? state.teams : normalizeTeamSettings(settings.teams, phases),
    }
    // Teams drawn every round work on individual people: drawn or fixed teams are dissolved
    // (members become the people) while no round has started.
    const dissolve =
      saved.participantType === 'teams' &&
      saved.teams.mode === 'drawEachRound' &&
      hasDrawnTeams(state.players)
    const players = dissolve ? dissolveTeams(state.players) : state.players
    const { rules } = createEvaluationContext(saved)
    let rounds = updateRoundsForCourtCount(rules, state.rounds, saved.courtCount)
    if (dissolve) {
      const next = { ...state, ...saved, players, rounds }
      const [first] = rounds
      if (first && first.matches.length > 0) {
        rounds = finishRoundChange(next, rerollRoundInSnapshot(next, first.number))
      }
    }
    dispatch(settingsSaved({ settings: saved, rounds, ...(dissolve ? { players } : {}) }))
  }
