import styles from './MatchRow.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'
import type { ScoringRules } from '../../domain/scoring/types'

type Props = {
  result: ReturnType<ScoringRules['getResult']> | null
}

/** The games won by each side, or "VS" while there is no result. */
export function MatchScore({ result }: Props) {
  if (!result) {
    return (
      <span className={classNames(sharedStyles, styles, 'versus')} aria-hidden="true">
        VS
      </span>
    )
  }
  return (
    <span
      className={classNames(sharedStyles, styles, 'match-score')}
      aria-label={`${result.gamesA}:${result.gamesB}${result.outcome === 'draw' ? `, ${t('draw')}` : ''}${result.walkover ? `, ${t('walkoverShort')}` : ''}`}
    >
      {result.gamesA} : {result.gamesB}
      {result.walkover && (
        <small className={classNames(sharedStyles, styles, 'match-draw')} aria-hidden="true">
          {t('walkoverShort')}
        </small>
      )}
      {result.outcome === 'draw' && (
        <small className={classNames(sharedStyles, styles, 'match-draw')} aria-hidden="true">
          {t('draw')}
        </small>
      )}
    </span>
  )
}
