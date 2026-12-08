import type { GameScore, Match, ReportEntry } from '../types'
import type { Pairing } from './machineTypes'

const canonicalScore = (text: string) => {
  const trimmed = text.trim()
  const value = Number(trimmed)
  if (trimmed === '' || !Number.isFinite(value)) {
    return trimmed
  }
  return String(value)
}

const isEmptyGame = (game: GameScore) => game.a === '' && game.b === ''

const canonicalGames = (entry: ReportEntry) => {
  const singleGame = { a: entry.scoreA ?? '', b: entry.scoreB ?? '' }
  const entered = entry.sets?.length ? entry.sets : [singleGame]
  const games = entered.map(({ a, b }) => ({ a: canonicalScore(a), b: canonicalScore(b) }))
  const lastEntered = games.findLastIndex((game) => !isEmptyGame(game))
  return games.slice(0, lastEntered + 1)
}

/**
 * One spelling per result, so that two reports can be compared: only the fields the rules use,
 * numbers without leading zeros and no empty games at the end. Null when nothing is entered.
 */
export const canonicalEntry = (
  { rules }: Pairing,
  entry: ReportEntry | undefined,
): ReportEntry | null => {
  if (!entry) {
    return null
  }
  if (rules.entry === 'outcome') {
    return entry.outcome ? { outcome: entry.outcome } : null
  }
  const sets = canonicalGames(entry)
  return sets.length > 0 ? { sets } : null
}

/** Both entries must be canonical. */
export const isSameEntry = (first: ReportEntry, second: ReportEntry) => {
  const games = first.sets ?? []
  const otherGames = second.sets ?? []
  const hasSameGames =
    games.length === otherGames.length &&
    games.every((game, index) => game.a === otherGames[index].a && game.b === otherGames[index].b)
  return hasSameGames && first.outcome === second.outcome
}

/** The match as it looks with the canonical entry stored in it. */
export const withEntry = (match: Match, entry: ReportEntry): Match => {
  if (entry.outcome) {
    return { ...match, outcome: entry.outcome }
  }
  const sets = entry.sets ?? []
  return { ...match, sets, scoreA: sets[0]?.a ?? '', scoreB: sets[0]?.b ?? '' }
}

/**
 * Whether a canonical entry is a finished result under the rules of the match. Every game has to
 * count: an unfinished game or one after the deciding game is a typing mistake. The phone uses the
 * same check as the organiser.
 */
export const isValidEntry = ({ match, rules, format }: Pairing, entry: ReportEntry) => {
  const result = rules.getResult(withEntry(match, entry), format)
  if (!result) {
    return false
  }
  const games = entry.sets ?? []
  const hasGameError = games.some((game) => rules.getGameError?.(game, format))
  return !hasGameError && result.games.length === games.length
}
