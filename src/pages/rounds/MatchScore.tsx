import styles from './MatchRow.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'
import type { ScoringRules } from '../../domain/scoring/types'

type Props = {
  result: ReturnType<ScoringRules['getResult']> | null
}

const getScoreLabel = (result: NonNullable<Props['result']>) => {
  const parts = [`${result.gamesA}:${result.gamesB}`]
  if (result.outcome === 'draw') {
    parts.push(t('draw'))
  }
  if (result.walkover) {
    parts.push(t('walkoverShort'))
  }
  return parts.join(', ')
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
      aria-label={getScoreLabel(result)}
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
