import styles from './PhasesPanel.module.css'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { Pencil } from 'lucide-react'
import { useRef, useState } from 'react'
import { t } from '../../../i18n'
import type { Participant, Round } from '../../../domain/types'
import { useAppSelector } from '../../../storeHooks'
import { selectPhases } from '../../../tournamentSelectors'
import { getPhaseName } from '../../phaseViews/phaseName'
import { PhasesEditor } from './PhasesEditor'

type Props = {
  players: Participant[]
  rounds: Round[]
}

/**
 * The phases of the tournament at the top of the rounds page: a short list that opens an editor
 * with the phase cards. Only the organiser sees it, viewers never get edit controls.
 */
export function PhasesPanel({ players, rounds }: Props) {
  const phases = useAppSelector(selectPhases)
  const [editing, setEditing] = useState(false)
  const editButtonRef = useRef<HTMLButtonElement>(null)

  const close = () => {
    setEditing(false)
    // The button is rendered again after this update.
    requestAnimationFrame(() => editButtonRef.current?.focus())
  }

  if (editing) {
    return <PhasesEditor storedPhases={phases} players={players} rounds={rounds} onClose={close} />
  }

  return (
    <div
      className={classNames(sharedStyles, styles, 'phases-section round-card')}
      role="group"
      aria-labelledby="phases-title"
    >
      <h2 id="phases-title">{t('phasesTitle')}</h2>
      <ol className={classNames(sharedStyles, styles, 'phases-summary')}>
        {phases.map((phase) => (
          <li key={phase.id}>{getPhaseName(phase, phases)}</li>
        ))}
      </ol>
      <div>
        <button
          ref={editButtonRef}
          className={classNames(sharedStyles, styles, 'button ghost')}
          type="button"
          title={t('phasesEdit')}
          onClick={() => setEditing(true)}
        >
          <Pencil size={16} aria-hidden="true" /> {t('phasesEdit')}
        </button>
      </div>
    </div>
  )
}
