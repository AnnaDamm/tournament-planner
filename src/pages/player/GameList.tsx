import { t } from '../../i18n'
import { getTerm } from '../../i18n/useTerm'
import { countGameFields, emptyGame, type DraftGame } from './resultDraft'
import type { ResultFieldsProps } from './resultFieldsProps'
import { ScoreFields } from './ScoreFields'
import { WinnerFields } from './WinnerFields'

/** One block of fields per game the format asks for. */
export function GameList(props: ResultFieldsProps) {
  const { pairing, scoring, side, opponent, draft, error, errorId, onChange } = props
  const count = countGameFields(pairing, draft, side)
  const games = Array.from({ length: count }, (_, index) => draft.games[index] ?? emptyGame)
  const isSingle = pairing.rules.entry === 'single'
  const hasPoints = isSingle || pairing.rules.usesGamePoints
  const Fields = hasPoints ? ScoreFields : WinnerFields
  const legendOf = (index: number) =>
    isSingle ? t('phoneResult') : `${getTerm(scoring.sport, 'gameScore')} ${index + 1}`
  const changeGame = (index: number, game: DraftGame) =>
    onChange({ ...draft, games: games.with(index, game) })

  return games.map((game, index) => (
    <div key={index} data-game={index}>
      <Fields
        legend={legendOf(index)}
        game={game}
        opponent={opponent}
        isLast={index === count - 1}
        errorId={error?.gameIndex === index ? errorId : undefined}
        onChange={(next) => changeGame(index, next)}
      />
    </div>
  ))
}
