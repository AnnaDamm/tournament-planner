import styles from './RoundSection.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { CalendarClock, Clock } from 'lucide-react'
import { t, tf } from '../../i18n'
import { formatStartTime } from './formatStartTime'
import type { Round } from '../../tournamentTypes'
import type { RoundProgress } from '../../domain/phases/roundProgress'

type Props = {
  round: Round
  /** 2 for a single phase; 3 below a phase heading. */
  headingLevel: 2 | 3
  /** "Round x of y" of phases with a planned number of rounds. */
  progress?: RoundProgress
}

/** The heading of a round with its number and start time. */
export function RoundTitleLine({ round, headingLevel, progress }: Props) {
  const Heading = `h${headingLevel}` as 'h2' | 'h3'
  const startTime = round.startedAt || round.predictedStart
  // Rounds are numbered across phases; the progress counts within the phase.
  const displayedNumber = progress?.position ?? round.number
  return (
    <div className={classNames(sharedStyles, styles, 'round-title-line')}>
      <Heading id={`round-${round.number}-title`}>
        <span className={classNames(sharedStyles, styles, 'sr-only')}>
          {t('round')} {displayedNumber}
          {progress && ` ${tf('swissRoundOf', { total: progress.total })}`}
          {round.title && ' – '}
        </span>
        {round.title && (
          <span className={classNames(sharedStyles, styles, 'round-title')}>
            {tf(round.title.key, round.title.params)}
          </span>
        )}
      </Heading>
      <span className={classNames(sharedStyles, styles, 'round-kicker')}>
        <span aria-hidden="true">
          {t('round')} {String(displayedNumber).padStart(2, '0')}
          {progress && ` ${tf('swissRoundOf', { total: progress.total })}`}
        </span>
        {!round.notNeeded && startTime && (
          <time
            className={classNames(sharedStyles, styles, 'round-started')}
            dateTime={startTime}
            title={t(round.startedAt ? 'startedAt' : 'expectedStart')}
          >
            {round.startedAt ? (
              <Clock size={12} aria-hidden="true" />
            ) : (
              <CalendarClock size={12} aria-hidden="true" />
            )}{' '}
            {formatStartTime(startTime)}
          </time>
        )}
      </span>
    </div>
  )
}
