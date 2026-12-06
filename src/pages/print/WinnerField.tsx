import styles from './PrintPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'
import type { PrintMatch } from './printSheetData'

const classes = (names: string) => classNames(sharedStyles, styles, names)

/** Check boxes to tick the winner (or a draw where the format allows one). */
export function WinnerField({ match }: { match: PrintMatch }) {
  const options = [match.sideA, match.sideB]
  if (match.allowsDraw) {
    options.push(t('printDraw'))
  }
  return (
    <p className={classes('sheet-winner')}>
      <strong>{t('printWinner')}:</strong>
      {options.map((option, index) => (
        <span key={`${index}-${option}`} className={classes('sheet-winner-option')}>
          <span className={classes('sheet-box')} aria-hidden="true" /> {option}
        </span>
      ))}
    </p>
  )
}
