import { MAX_TEAM_SIZE } from '../teams/settings'
import type { Match } from '../types'
import { isFiniteNumber, isRecord } from './guards'
import { isV1Match } from './v1'

/** Upper bounds that keep a hand-edited or corrupt file from driving huge loops or allocations. */
export const MAX_COURTS = 64
export const MAX_PARTICIPANTS = 10_000
export const MAX_PHASES = 100
export const MAX_ROUNDS = 10_000
export const MAX_MATCHES_PER_ROUND = 10_000
export const MAX_GAMES_PER_MATCH = 99
export const MAX_MEMBERS = 64
export const MAX_GAME_POINTS = 1_000_000
export const MAX_MINUTES = 24 * 60

export const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')

export const isWholeNumberIn = (value: unknown, min: number, max: number): value is number =>
  isFiniteNumber(value) && Number.isInteger(value) && value >= min && value <= max

export const isOptional = (value: unknown, check: (value: unknown) => boolean) =>
  value === undefined || check(value)

const isMatchSource = (value: unknown): boolean => {
  if (!isRecord(value)) {
    return false
  }
  if (value.kind === 'winner' || value.kind === 'loser') {
    return typeof value.matchId === 'string'
  }
  if (value.kind === 'seed') {
    return isWholeNumberIn(value.seed, 1, MAX_PARTICIPANTS)
  }
  return (
    value.kind === 'groupRank' &&
    typeof value.group === 'string' &&
    isWholeNumberIn(value.rank, 1, MAX_PARTICIPANTS)
  )
}

const isPlaces = (value: unknown) =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every((place) => isWholeNumberIn(place, 1, MAX_PARTICIPANTS))

const matchBrackets = ['winners', 'losers', 'final', 'grandFinalReset', 'thirdPlace', 'placement']

// Out-of-range numbers are corrected by normalizeMatch; only the types are checked here.
const isFormatOverride = (value: unknown) =>
  isRecord(value) &&
  isOptional(value.winningGames, isFiniteNumber) &&
  isOptional(value.fixedGames, isFiniteNumber) &&
  isOptional(value.gamePoints, isFiniteNumber) &&
  isOptional(value.noDraws, (flag) => typeof flag === 'boolean')

/** The optional bracket, source, place and lineup fields of a stored match. */
const hasValidMatchExtras = (match: Record<string, unknown>) =>
  isOptional(match.outcome, (outcome) => ['a', 'b', 'draw'].includes(outcome as string)) &&
  isOptional(match.lineupA, isStringArray) &&
  isOptional(match.lineupB, isStringArray) &&
  isOptional(match.format, isFormatOverride) &&
  isOptional(match.label, (label) => typeof label === 'string') &&
  isOptional(match.group, (group) => typeof group === 'string') &&
  isOptional(match.bracket, (bracket) => matchBrackets.includes(bracket as string)) &&
  isOptional(match.places, isPlaces) &&
  isOptional(match.sourceA, isMatchSource) &&
  isOptional(match.sourceB, isMatchSource)

/** The structure of a stored match; values the app could never produce are fixed by normalizeMatch. */
export const isMatch = (value: unknown): value is Match =>
  isV1Match(value) && hasValidMatchExtras(value as unknown as Record<string, unknown>)

const clampWhole = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.floor(value)))

const normalizeFormatOverride = (format: Match['format']): Match['format'] => {
  if (!format) {
    return format
  }
  return {
    ...format,
    ...(format.winningGames === undefined
      ? {}
      : { winningGames: clampWhole(format.winningGames, 1, MAX_GAMES_PER_MATCH) }),
    ...(format.fixedGames === undefined
      ? {}
      : { fixedGames: clampWhole(format.fixedGames, 1, MAX_GAMES_PER_MATCH) }),
    ...(format.gamePoints === undefined
      ? {}
      : { gamePoints: clampWhole(format.gamePoints, 1, MAX_GAME_POINTS) }),
  }
}

/** Clamps or drops values that drive loops and allocations, instead of rejecting the whole file. */
export const normalizeMatch = (match: Match): Match => {
  const {
    court,
    sets,
    lineupA,
    lineupB,
    format,
    walkover,
    walkoverAuto,
    walkoverDismissed,
    ...rest
  } = match
  // Unknown walkover values are dropped; the match then simply counts as not decided by one.
  const validWalkover = walkover === 'a' || walkover === 'b'
  return {
    ...rest,
    ...(validWalkover ? { walkover } : {}),
    ...(validWalkover && walkoverAuto === true ? { walkoverAuto } : {}),
    // Dismissed only matters while no walkover is set.
    ...(!validWalkover && walkoverDismissed === true ? { walkoverDismissed } : {}),
    ...(court === undefined || court > MAX_COURTS ? {} : { court }),
    ...(sets === undefined ? {} : { sets: sets.slice(0, MAX_GAMES_PER_MATCH * 2) }),
    ...(lineupA === undefined ? {} : { lineupA: lineupA.slice(0, MAX_TEAM_SIZE) }),
    ...(lineupB === undefined ? {} : { lineupB: lineupB.slice(0, MAX_TEAM_SIZE) }),
    ...(format === undefined ? {} : { format: normalizeFormatOverride(format) }),
  }
}

const isRoundStanding = (value: unknown) =>
  isRecord(value) &&
  typeof value.participantId === 'string' &&
  ['wins', 'losses', 'scored', 'conceded', 'setsWon', 'setsLost'].every((key) =>
    isFiniteNumber(value[key]),
  ) &&
  isOptional(value.draws, isFiniteNumber)

export const areRoundStandings = (value: unknown) =>
  Array.isArray(value) && value.length <= MAX_PARTICIPANTS && value.every(isRoundStanding)
