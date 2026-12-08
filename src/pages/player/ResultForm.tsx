import styles from './PlayerMatches.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useId, useRef, useState, type FormEvent } from 'react'
import { t, tf } from '../../i18n'
import type { Pairing } from '../../domain/selfReport/machineTypes'
import type { MatchSide, ReportEntry } from '../../domain/types'
import type { PlayerScoring } from '../../live/playerView'
import { GameList } from './GameList'
import { OutcomeFields } from './OutcomeFields'
import { checkDraft, type Draft, type DraftError } from './resultDraft'
import { StepHeading } from './StepHeading'

type Props = {
  pairing: Pairing
  scoring: PlayerScoring
  side: MatchSide
  opponent: string
  initialDraft: Draft
  onCheck: (entry: ReportEntry, draft: Draft) => void
  onCancel: () => void
}

/** The entry of a result; nothing is sent before the player has checked it. */
export function ResultForm(props: Props) {
  const { pairing, side, initialDraft, onCheck, onCancel } = props
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLParagraphElement>(null)
  const headingId = useId()
  const errorId = useId()
  const [draft, setDraft] = useState(initialDraft)
  const [error, setError] = useState<DraftError | null>(null)

  const focusError = ({ gameIndex }: DraftError) => {
    const field = formRef.current?.querySelector<HTMLInputElement>(
      `[data-game="${gameIndex}"] input`,
    )
    const target = field ?? errorRef.current
    target?.focus()
  }

  const check = (event: FormEvent) => {
    event.preventDefault()
    const checked = checkDraft(pairing, draft, side)
    if ('error' in checked) {
      setError(checked.error)
      focusError(checked.error)
      return
    }
    onCheck(checked.entry, draft)
  }

  const change = (next: Draft) => {
    setDraft(next)
    setError(null)
  }

  const Fields = pairing.rules.entry === 'outcome' ? OutcomeFields : GameList
  const message = error && tf(error.message.key, error.message.params)

  return (
    <form
      ref={formRef}
      className={classNames(styles, 'phone-form')}
      aria-labelledby={headingId}
      noValidate
      onSubmit={check}
    >
      <StepHeading id={headingId}>{t('phoneEnterTitle')}</StepHeading>
      {pairing.rules.id === 'countdown' && <p>{t('phoneCountdownHelp')}</p>}
      <Fields {...props} draft={draft} error={error} errorId={errorId} onChange={change} />
      {/* Focusable for messages that belong to no single field. */}
      <p
        id={errorId}
        ref={errorRef}
        tabIndex={-1}
        role="alert"
        className={classNames(styles, 'phone-error')}
      >
        {message}
      </p>
      <div className={classNames(styles, 'phone-buttons')}>
        <button type="submit" className={classNames(sharedStyles, 'button primary')}>
          {t('phoneCheckResult')}
        </button>
        <button
          type="button"
          className={classNames(sharedStyles, 'button ghost')}
          onClick={onCancel}
        >
          {t('cancel')}
        </button>
      </div>
    </form>
  )
}
