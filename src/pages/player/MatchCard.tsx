import styles from './PlayerMatches.module.css'
import { classNames } from '../../styles/classNames'
import { useId, useLayoutEffect, useRef } from 'react'
import { tf } from '../../i18n'
import type { PlayerAction } from '../../domain/selfReport/machineTypes'
import type { ReportEntry } from '../../domain/types'
import type { PlayerMatch, PlayerScoring } from '../../live/playerView'
import { reportBasis } from '../../live/submissionRules'
import { actionButtons } from './actionButtons'
import { MatchActions } from './MatchActions'
import { MatchFacts } from './MatchFacts'
import { situationOf, toPairing } from './matchModel'
import { describeStatus, opponentName, type MatchProgress } from './matchTexts'
import { ReportedValues } from './ReportedValues'

type Props = {
  match: PlayerMatch
  scoring: PlayerScoring
  progress: MatchProgress
  onSend: (match: PlayerMatch, action: PlayerAction, entry: ReportEntry) => void
  /** The card disappeared while it had the focus. */
  onGone: () => void
}

/** One match that is not finished, with everything the player can do about it. */
export function MatchCard({ match, scoring, progress, onSend, onGone }: Props) {
  const cardRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const headingId = useId()
  const goneRef = useRef(onGone)
  const situation = situationOf(match, scoring)
  const pairing = toPairing(match, scoring)
  const { submission } = progress

  useLayoutEffect(() => {
    goneRef.current = onGone
  })
  useLayoutEffect(() => {
    const card = cardRef.current
    return () => {
      if (card?.contains(document.activeElement)) {
        goneRef.current()
      }
    }
  }, [])

  return (
    <article ref={cardRef} className={classNames(styles, 'phone-card')} aria-labelledby={headingId}>
      <h3 id={headingId} ref={headingRef} tabIndex={-1}>
        {tf('phoneAgainst', { name: opponentName(match) })}
      </h3>
      <MatchFacts match={match} />
      <div className={classNames(styles, `phone-status is-${situation}`)}>
        {describeStatus(match, scoring, progress).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <ReportedValues match={match} pairing={pairing} submission={submission} />
      <MatchActions
        // News about the report starts over: what was being entered may no longer fit.
        key={`${situation} ${reportBasis(match)}`}
        match={match}
        pairing={pairing}
        scoring={scoring}
        buttons={actionButtons(match, situation, submission)}
        onSend={(action, entry) => onSend(match, action, entry)}
        onLeave={() => headingRef.current?.focus()}
      />
    </article>
  )
}
