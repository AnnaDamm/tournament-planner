import { countdownRules } from './countdownRule'
import { gamesOnlyRules } from './gamesOnlyRule'
import { outcomeOnlyRules } from './outcomeOnlyRule'
import { setsRules } from './setsRule'
import { singleScoreRules } from './singleScoreRule'
import { withWalkoverResults } from './walkover'
import type { ScoringRuleId, ScoringRules } from './types'

// Append-only: one import line and one entry line per rule.
export const scoringRules: Partial<Record<ScoringRuleId, ScoringRules>> = {
  sets: setsRules,
  gamesOnly: gamesOnlyRules,
  singleScore: singleScoreRules,
  outcomeOnly: outcomeOnlyRules,
  countdown: countdownRules,
}

const walkoverRulesCache = new Map<ScoringRules, ScoringRules>()

/** The rules of the id including walkover results; the same object on every call. */
export const getScoringRules = (id: ScoringRuleId): ScoringRules => {
  const rules = scoringRules[id] ?? setsRules
  const cached = walkoverRulesCache.get(rules)
  if (cached) {
    return cached
  }
  const wrapped = withWalkoverResults(rules)
  walkoverRulesCache.set(rules, wrapped)
  return wrapped
}
