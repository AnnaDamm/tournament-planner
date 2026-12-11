import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import type { KeyboardEvent } from 'react'
import { t } from '../../i18n'
import type { Phase } from '../../tournamentTypes'
import { getPhaseName } from '../phaseViews/phaseName'

type Props = {
  phases: Phase[]
  phaseId: string
  onPhaseChange: (phaseId: string) => void
}

/** The phase selector above the table (tabs with arrow key navigation). */
export function PhaseTabs({ phases, phaseId, onPhaseChange }: Props) {
  const handleTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: phases.length - 1 }[
      event.key
    ]
    if (target === undefined) {
      return
    }
    event.preventDefault()
    const next = phases[(target + phases.length) % phases.length]
    onPhaseChange(next.id)
    document.getElementById(`ranking-phase-tab-${next.id}`)?.focus()
  }
  return (
    <div
      className={classNames(sharedStyles, styles, 'phase-tabs')}
      role="tablist"
      aria-label={t('phasesSelector')}
    >
      {phases.map((item, index) => (
        <button
          key={item.id}
          id={`ranking-phase-tab-${item.id}`}
          className={classNames(sharedStyles, styles, 'phase-tab')}
          type="button"
          role="tab"
          aria-selected={item.id === phaseId}
          aria-controls="ranking-phase-panel"
          tabIndex={item.id === phaseId ? 0 : -1}
          onClick={() => onPhaseChange(item.id)}
          onKeyDown={(event) => handleTabKey(event, index)}
        >
          {getPhaseName(item, phases)}
        </button>
      ))}
    </div>
  )
}
