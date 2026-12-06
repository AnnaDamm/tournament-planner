import { tf } from '../../i18n'
import type { MatchFormat } from '../../domain/types'
import type { PrintMatch } from './printSheetData'

export type FormatTerms = {
  /** The sport's plural word for the games of a match, such as "sets" or "frames". */
  games: string
  /** The singular word, such as "set" or "frame". */
  game: string
}

const getGamesWord = (count: number, terms: FormatTerms) => (count === 1 ? terms.game : terms.games)

const getRuleText = (format: MatchFormat, terms: FormatTerms) => {
  if (format.fixedGames !== undefined) {
    return tf('printPlayExactly', {
      count: format.fixedGames,
      games: getGamesWord(format.fixedGames, terms),
    })
  }
  return tf('printFirstTo', {
    count: format.winningGames,
    games: getGamesWord(format.winningGames, terms),
  })
}

/** "First to 2 sets, 21 points", the rules of one match for the sheet and the pairing list. */
export const describeMatchFormat = (match: PrintMatch, terms: FormatTerms) => {
  if (match.entry !== 'games') {
    return ''
  }
  const { format } = match
  let text = getRuleText(format, terms)
  if (format.gamePoints !== undefined) {
    text = tf('printWithPoints', { format: text, points: format.gamePoints })
  }
  if (format.noDraws) {
    text = tf('printNoDraws', { format: text })
  }
  return text
}
