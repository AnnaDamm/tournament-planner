import type { ScoringRules } from './types'

/**
 * The rules with walkovers on top: a match with `walkover` has the result the rules generate for
 * the awarded side (the minimum winning score), every other match is evaluated as before. It
 * counts like a played win in standings and tie-breakers; only the games and points differ.
 */
export const withWalkoverResults = (rules: ScoringRules): ScoringRules => ({
  ...rules,
  getResult: (match, format) => {
    if (!match.walkover) {
      return rules.getResult(match, format)
    }
    return { ...rules.getWalkoverResult(match, match.walkover, format), walkover: true }
  },
})
