import styles from './RegistrationPresenter.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useId, useState, type FormEvent } from 'react'
import { ArrowRight, QrCode } from 'lucide-react'
import { t } from '../../i18n'
import { describeParticipantOption } from './presenterRows'
import type { RegistrationRowData } from './registrationRows'

type Props = {
  rows: RegistrationRowData[]
  shownId: string | null
  nextId: string | null
  isAutoAdvancing: boolean
  onAutoAdvanceChange: (isAutoAdvancing: boolean) => void
  onShow: (participantId: string) => void
}

/** Chooses whose code is shown. It lists names only, never codes. */
export function PresenterControls(props: Props) {
  const { rows, shownId, nextId, isAutoAdvancing, onAutoAdvanceChange, onShow } = props
  const selectId = useId()
  const [choice, setChoice] = useState({ shownId, participantId: shownId ?? '' })
  if (choice.shownId !== shownId) {
    // The list follows when the next participant is shown.
    setChoice({ shownId, participantId: shownId ?? '' })
  }
  const isChoiceListed = rows.some((row) => row.id === choice.participantId)
  const chosenId = isChoiceListed ? choice.participantId : ''

  const showChosen = (event: FormEvent) => {
    event.preventDefault()
    if (chosenId) {
      onShow(chosenId)
    }
  }

  return (
    <form className={classNames(styles, 'presenter-controls')} onSubmit={showChosen}>
      <label htmlFor={selectId}>{t('registrationPresenterParticipant')}</label>
      <select
        id={selectId}
        value={chosenId}
        onChange={(event) => setChoice({ shownId, participantId: event.target.value })}
      >
        <option value="">{t('registrationPresenterChoose')}</option>
        {rows.map((row) => (
          <option key={row.id} value={row.id}>
            {describeParticipantOption(row)}
          </option>
        ))}
      </select>
      <button
        type="submit"
        className={classNames(sharedStyles, 'button primary')}
        aria-disabled={!chosenId}
      >
        <QrCode size={16} aria-hidden="true" /> {t('registrationShowCode')}
      </button>
      <button
        type="button"
        className={classNames(sharedStyles, 'button ghost')}
        aria-disabled={!nextId}
        onClick={() => nextId && onShow(nextId)}
      >
        <ArrowRight size={16} aria-hidden="true" /> {t('registrationPresenterNext')}
      </button>
      <label className={classNames(styles, 'presenter-auto')}>
        <input
          type="checkbox"
          checked={isAutoAdvancing}
          onChange={(event) => onAutoAdvanceChange(event.target.checked)}
        />
        {t('registrationPresenterAuto')}
      </label>
    </form>
  )
}
