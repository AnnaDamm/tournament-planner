import { getPhaseMode } from '../phases/registry'
import { hasEnteredScore } from '../scoring/games'
import type { Participant, TournamentSnapshot } from '../types'
import { drawTeams, hasDrawnTeams } from './draw'

// Kept apart from draw.ts: it needs the phase registry, which reaches draw.ts again through
// the Swiss phase and the lineups (an import cycle otherwise).

type DrawState = Pick<
  TournamentSnapshot,
  'participantType' | 'teams' | 'players' | 'rounds' | 'phases'
>

/** Drawing or undoing is possible until the first score; later rounds were planned with the old teams. */
export const canChangeDrawnTeams = (state: Pick<DrawState, 'rounds' | 'phases'>) =>
  !state.rounds.some((round) => round.matches.some((match) => hasEnteredScore(match))) &&
  (state.rounds.length === 0 ||
    // One planned Swiss round can be planned again; a built bracket references the teams.
    (state.rounds.length === 1 &&
      getPhaseMode(state.phases[0]?.mode)?.capabilities.manualRounds === true))

/**
 * The people of a "draw once" tournament turned into teams, when planning the first round
 * and the teams were not drawn yet; null when nothing has to be drawn.
 */
export const getAutoDrawnPlayers = (state: DrawState): Participant[] | null =>
  state.participantType === 'teams' &&
  state.teams.mode === 'drawOnce' &&
  !hasDrawnTeams(state.players) &&
  state.players.filter((player) => !player.withdrawn).length >= 2 &&
  canChangeDrawnTeams(state)
    ? drawTeams(state.players, state.teams.teamSize)
    : null
