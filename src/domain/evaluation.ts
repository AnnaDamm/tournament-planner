import { getMatchFormat } from './format'
import type { ScoringRules } from './scoring/types'
import { resolveScoringRules } from './sports/registry'
import type { TieBreakerId } from './idTypes'
import { getRatingDirection, type RatingDirection } from './rating'
import type { Match, MatchFormat, Round, TournamentSettings } from './types'

export type EvaluationContext = {
  rules: ScoringRules
  scoring: TournamentSettings['scoring']
  tieBreakers: TieBreakerId[]
  /** Which end of the ratings is strong; only the rating tie-breaker reads it. */
  ratingDirection: RatingDirection
  defaultFormat: MatchFormat
  /**
   * The bye of this round counts although no later round of the evaluated phase exists: the
   * next phase has started (or is being started), so the phase is final.
   */
  countedByeRound?: number
}

/** Everything needed to evaluate results and rankings, optionally for one phase. */
export const createEvaluationContext = (
  settings: Pick<TournamentSettings, 'scoring' | 'tieBreakers' | 'phases' | 'ratingDirection'>,
  phaseId?: string,
): EvaluationContext => {
  const phase = phaseId ? settings.phases.find((item) => item.id === phaseId) : undefined
  return {
    rules: resolveScoringRules(settings.scoring),
    scoring: settings.scoring,
    tieBreakers: phase?.tieBreakers ?? settings.tieBreakers,
    ratingDirection: getRatingDirection(settings),
    defaultFormat: settings.scoring.format,
  }
}

/** The result of a match evaluated with the effective format of its round. */
export const getRoundMatchResult = (
  ctx: Pick<EvaluationContext, 'rules'>,
  round: Round,
  match: Match,
) => ctx.rules.getResult(match, getMatchFormat(round, match))
