import styles from './PrintPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import type { PrintMatch } from './printSheetData'

type Props = {
  match: PrintMatch
  /** The sport's word for one game ("Set", "Frame"). */
  gameLabel: string
}

const classes = (names: string) => classNames(sharedStyles, styles, names)

/** The rows of the score table: one per game, a total for several games, one for goals. */
const getRowLabels = (match: PrintMatch, gameLabel: string) => {
  if (match.entry === 'single') {
    return [gameLabel]
  }
  const labels = Array.from({ length: match.gameCount }, (_, index) =>
    tf('printGameNumber', { game: gameLabel, number: index + 1 }),
  )
  return match.gameCount > 1 ? [...labels, t('printTotal')] : labels
}

/** Empty boxes per game and side; the hidden texts name each box for screen readers. */
export function ScoreTable({ match, gameLabel }: Props) {
  const rowLabels = getRowLabels(match, gameLabel)
  if (rowLabels.length === 0) {
    return null
  }
  return (
    <table className={classes('sheet-table')}>
      <caption className={classes('sr-only')}>
        {tf('printSheetOf', { a: match.sideA, b: match.sideB })}
      </caption>
      <colgroup>
        <col className={classes('sheet-label-column')} />
        <col />
        <col />
      </colgroup>
      <thead>
        <tr>
          <th scope="col">
            <span className={classes('sr-only')}>{gameLabel}</span>
          </th>
          <th scope="col">{match.sideA}</th>
          <th scope="col">{match.sideB}</th>
        </tr>
      </thead>
      <tbody>
        {rowLabels.map((label) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>
              <span className={classes('sr-only')}>{match.sideA}</span>
            </td>
            <td>
              <span className={classes('sr-only')}>{match.sideB}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
