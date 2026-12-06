import { getMatchFormat } from '../../domain/format'
import { hasEnteredScore } from '../../domain/scoring/games'
import type { ScoringRules } from '../../domain/scoring/types'
import type { Match, MatchFormat, Round } from '../../domain/types'
import { getSideLabel, type SideLabelContext } from '../rounds/sideLabel'

export type PrintMatch = {
  id: string
  label?: string
  group?: string
  court?: number
  /** ISO time: when the match started, otherwise when it is expected to start. */
  startTime?: string
  sideA: string
  sideB: string
  format: MatchFormat
  entry: ScoringRules['entry']
  /** How many empty score boxes per side a score sheet needs; 0 when only a winner is entered. */
  gameCount: number
  allowsDraw: boolean
  /** Scores, an outcome or a walkover are already entered: a score sheet is no longer needed. */
  hasResult: boolean
}

export type PrintRound = {
  roundNumber: number
  matches: PrintMatch[]
  byeName?: string
  restNames: string[]
}

const getBoxCount = (rules: ScoringRules, format: MatchFormat) => {
  switch (rules.entry) {
    case 'games':
      return rules.getMaxGameCount(format)
    case 'single':
      return 1
    default:
      return 0
  }
}

const getStartTime = (match: Match) => match.startedAt || match.predictedStart

/** Compares optional ISO times; a missing time sorts after every known one. */
const compareStartTimes = (first: string | undefined, second: string | undefined) => {
  if (first === second) {
    return 0
  }
  if (first === undefined) {
    return 1
  }
  if (second === undefined) {
    return -1
  }
  return first < second ? -1 : 1
}

/** Earliest start first, then by court; the sort is stable, so equal matches keep their order. */
const comparePrintOrder = (first: PrintMatch, second: PrintMatch) => {
  const byTime = compareStartTimes(first.startTime, second.startTime)
  if (byTime !== 0) {
    return byTime
  }
  return (first.court ?? Infinity) - (second.court ?? Infinity)
}

const toPrintMatch = (
  round: Round,
  match: Match,
  rules: ScoringRules,
  labels: SideLabelContext,
): PrintMatch => {
  const format = getMatchFormat(round, match)
  return {
    id: match.id,
    label: match.label,
    group: match.group,
    court: match.court,
    startTime: getStartTime(match),
    sideA: getSideLabel(match, 'a', labels),
    sideB: getSideLabel(match, 'b', labels),
    format,
    entry: rules.entry,
    gameCount: getBoxCount(rules, format),
    allowsDraw: rules.allowsDraw(format),
    hasResult: hasEnteredScore(match) || Boolean(match.outcome) || Boolean(match.walkover),
  }
}

/** Everything the printed pairing list and score sheets of one round show, in print order. */
export const getPrintRound = (
  round: Round,
  rules: ScoringRules,
  labels: SideLabelContext,
): PrintRound => {
  const matches = round.matches
    .map((match) => toPrintMatch(round, match, rules, labels))
    .sort(comparePrintOrder)
  return {
    roundNumber: round.number,
    matches,
    byeName: round.bye ? labels.name(round.bye) : undefined,
    restNames: (round.rest ?? []).map(labels.name),
  }
}
