import styles from './PlayerMatches.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useId, useRef } from 'react'
import { t, type MessageKey } from '../../i18n'
import type { Pairing, PlayerAction } from '../../domain/selfReport/machineTypes'
import type { MatchSide, ReportEntry } from '../../domain/types'
import { ResultSummary } from './ResultSummary'
import { StepHeading } from './StepHeading'

/** A tap that follows the previous one this fast was meant for the button before. */
const doubleTapMs = 500

const reviewTexts: Record<PlayerAction, { help: MessageKey; send: MessageKey }> = {
  report: { help: 'phoneReviewReport', send: 'phoneSendResult' },
  confirm: { help: 'phoneReviewConfirm', send: 'phoneSendConfirm' },
  accept: { help: 'phoneReviewAccept', send: 'phoneSendAccept' },
  reject: { help: 'phoneReviewReject', send: 'phoneSendReject' },
}

type Props = {
  action: PlayerAction
  pairing: Pairing
  entry: ReportEntry
  side: MatchSide
  onSend: () => void
  onBack: () => void
}

/** The last look before something is sent. */
export function ReviewStep({ action, pairing, entry, side, onSend, onBack }: Props) {
  const headingId = useId()
  const openedAt = useRef(0)
  const { help, send } = reviewTexts[action]

  useEffect(() => {
    openedAt.current = performance.now()
  }, [])

  const handleSend = () => {
    if (performance.now() - openedAt.current >= doubleTapMs) {
      onSend()
    }
  }

  return (
    <section className={classNames(styles, 'phone-form')} aria-labelledby={headingId}>
      <StepHeading id={headingId}>{t('phoneReviewTitle')}</StepHeading>
      <p>{t(help)}</p>
      <ResultSummary title={t('phoneResult')} pairing={pairing} entry={entry} side={side} />
      <div className={classNames(styles, 'phone-buttons')}>
        <button
          type="button"
          className={classNames(sharedStyles, 'button primary')}
          onClick={handleSend}
        >
          {t(send)}
        </button>
        <button type="button" className={classNames(sharedStyles, 'button ghost')} onClick={onBack}>
          {t('phoneBack')}
        </button>
      </div>
    </section>
  )
}
