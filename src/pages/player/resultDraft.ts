import { canonicalEntry, isValidEntry } from '../../domain/selfReport/entry'
import type { Pairing } from '../../domain/selfReport/machineTypes'
import type { GameScore, I18nText, MatchSide, ReportEntry } from '../../domain/types'
import { toRulesMatch } from './matchModel'

// The form speaks of "you" and the opponent; everything that is sent is in the order a, b.

export type DraftGame = { own: string; other: string }
export type DraftOutcome = 'win' | 'draw' | 'loss'
export type Draft = { games: DraftGame[]; outcome?: DraftOutcome }

export const emptyGame: DraftGame = { own: '', other: '' }

const opposite = (side: MatchSide): MatchSide => (side === 'a' ? 'b' : 'a')

const toGameScore = ({ own, other }: DraftGame, side: MatchSide): GameScore =>
  side === 'a' ? { a: own, b: other } : { a: other, b: own }

const toDraftGame = (game: GameScore, side: MatchSide): DraftGame => ({
  own: game[side],
  other: game[opposite(side)],
})

const toOutcome = (outcome: DraftOutcome, side: MatchSide) => {
  if (outcome === 'draw') {
    return 'draw'
  }
  return outcome === 'win' ? side : opposite(side)
}

const toDraftOutcome = (outcome: ReportEntry['outcome'], side: MatchSide) => {
  if (!outcome) {
    return undefined
  }
  if (outcome === 'draw') {
    return 'draw'
  }
  return outcome === side ? 'win' : 'loss'
}

export const toEntry = (draft: Draft, side: MatchSide): ReportEntry => {
  if (draft.outcome) {
    return { outcome: toOutcome(draft.outcome, side) }
  }
  return { sets: draft.games.map((game) => toGameScore(game, side)) }
}

export const toDraft = (entry: ReportEntry | undefined, side: MatchSide): Draft => {
  const single = { a: entry?.scoreA ?? '', b: entry?.scoreB ?? '' }
  const games = entry?.sets?.length ? entry.sets : [single]
  return {
    games: games.map((game) => toDraftGame(game, side)),
    outcome: toDraftOutcome(entry?.outcome, side),
  }
}

const isFilled = ({ own, other }: DraftGame) => own !== '' || other !== ''

/** As many games as the format asks for so far, and never fewer than were typed. */
export const countGameFields = (
  { match, rules, format }: Pairing,
  draft: Draft,
  side: MatchSide,
) => {
  const sets = toEntry({ games: draft.games }, side).sets
  const visible = rules.getVisibleGameCount({ ...match, sets }, format)
  const typed = draft.games.findLastIndex(isFilled) + 1
  return Math.max(visible, typed)
}

export type DraftError = {
  message: I18nText
  /** Which game the message is about; null for the result as a whole. */
  gameIndex: number | null
}

export type CheckedDraft = { entry: ReportEntry } | { error: DraftError }

const wholeNumber = /^\d+$/

const gameError = ({ rules, format }: Pairing, game: GameScore): I18nText | null => {
  if (!wholeNumber.test(game.a) || !wholeNumber.test(game.b)) {
    // Without points there are only winners to choose, so there is no number to ask for.
    const choosesWinners = rules.entry === 'games' && !rules.usesGamePoints
    return { key: choosesWinners ? 'phoneErrorGameSkipped' : 'phoneErrorBothScores' }
  }
  if (rules.entry === 'single' && format.noDraws && Number(game.a) === Number(game.b)) {
    return { key: 'phoneErrorNoDraw' }
  }
  const ruleError = rules.getGameError?.(game, format)
  if (ruleError) {
    return ruleError
  }
  return rules.isGameComplete(game, format) ? null : { key: 'phoneErrorNoGameWinner' }
}

const findGameError = (pairing: Pairing, games: GameScore[]): DraftError | null => {
  for (const [gameIndex, game] of games.entries()) {
    const message = gameError(pairing, game)
    if (message) {
      return { message, gameIndex }
    }
  }
  return null
}

const resultError = ({ match, rules, format }: Pairing, entry: ReportEntry): DraftError => {
  const result = rules.getResult({ ...match, ...toRulesMatch(match.id, entry) }, format)
  const key = result ? 'phoneErrorExtraGames' : 'phoneErrorNotFinished'
  return { message: { key }, gameIndex: null }
}

/** The entry to send, or what is wrong with the form. */
export const checkDraft = (pairing: Pairing, draft: Draft, side: MatchSide): CheckedDraft => {
  const entry = canonicalEntry(pairing, toEntry(draft, side))
  if (!entry) {
    const key = pairing.rules.entry === 'outcome' ? 'phoneErrorNoOutcome' : 'phoneErrorEmpty'
    return { error: { message: { key }, gameIndex: pairing.rules.entry === 'outcome' ? null : 0 } }
  }
  const wrongGame = findGameError(pairing, entry.sets ?? [])
  if (wrongGame) {
    return { error: wrongGame }
  }
  return isValidEntry(pairing, entry) ? { entry } : { error: resultError(pairing, entry) }
}

/** The outcome and the games of a result, seen from the player's side. */
export const describeFromSide = (pairing: Pairing, entry: ReportEntry, side: MatchSide) => {
  const { match, rules, format } = pairing
  const result = rules.getResult({ ...match, ...toRulesMatch(match.id, entry) }, format)
  const draft = toDraft(entry, side)
  const games = entry.outcome ? [] : draft.games.filter(isFilled)
  return { outcome: toDraftOutcome(result?.outcome, side), games }
}
