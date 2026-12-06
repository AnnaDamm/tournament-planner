import { tf } from '../../i18n'
import type { MatchFormat } from '../../domain/types'
import type { PrintMatch } from './printSheetData'

type FormatTerms = {
  /** The sport's plural word for the games of a match, such as "sets" or "frames". */
  games: string
}

const getRuleText = (format: MatchFormat, terms: FormatTerms) => {
  if (format.fixedGames !== undefined) {
    return tf('printPlayExactly', { count: format.fixedGames, games: terms.games })
  }
  return tf('printFirstTo', { count: format.winningGames, games: terms.games })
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
