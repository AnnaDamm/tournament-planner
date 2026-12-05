import type { ScoringRules } from './types'

/*
 * A walkover differs from a bye: a bye is credited with the default format of the tournament
 * (gamePoints from the settings; football and outcome-only sports credit 0), while a walkover is
 * generated from the format of the match itself (its own gamePoints) and football credits 3:0.
 * A walkover is a real match with a loser, a bye is no match.
 */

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
