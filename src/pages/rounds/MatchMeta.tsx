import styles from './MatchRow.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { CalendarClock, Clock } from 'lucide-react'
import { t, tf } from '../../i18n'
import type { Match } from '../../tournamentTypes'
import { formatStartTime } from './formatStartTime'

type Props = {
  match: Match
}

/** Label, group and start time of a match; nothing when it has none of them. */
export function MatchMeta({ match }: Props) {
  const startTime = match.startedAt || match.predictedStart
  if (!(startTime || match.label || match.group)) {
    return null
  }
  return (
    <span className={classNames(sharedStyles, styles, 'match-meta')}>
      {(match.label || match.group) && (
        <span className={classNames(sharedStyles, styles, 'match-badges')}>
          {match.label && (
            <span className={classNames(sharedStyles, styles, 'match-badge')}>{match.label}</span>
          )}
          {match.group && (
            <span className={classNames(sharedStyles, styles, 'match-badge')}>
              {tf('phasesGroupBadge', { group: match.group })}
            </span>
          )}
        </span>
      )}
      {startTime && (
        <time
          className={classNames(sharedStyles, styles, 'match-start')}
          dateTime={startTime}
          title={t(match.startedAt ? 'startedAt' : 'expectedStart')}
        >
          {match.startedAt ? (
            <Clock size={12} aria-hidden="true" />
          ) : (
            <CalendarClock size={12} aria-hidden="true" />
          )}{' '}
          {formatStartTime(startTime)}
        </time>
      )}
    </span>
  )
}
