import { createElement, type ReactNode } from 'react'
import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'
import type { PhaseInfo } from './phaseInfo'

type Props = {
  phaseInfo: PhaseInfo
  /** Heading with count, locked note and duplicate warning belonging to the participant table. */
  participantsHeader: ReactNode
  participantTable: ReactNode
}

/**
 * The phase panel. Phases with their own standings show them first and the participant table
 * with its controls after them, both inside the one tab panel. A later phase that has not started
 * has no participants yet, so it only says so instead of an empty table with "0 registered".
 */
export function PhasePanel({ phaseInfo, participantsHeader, participantTable }: Props) {
  const { phase, standingsView, panelRole, panelLabelledBy, phaseNotStarted } = phaseInfo
  if (phaseNotStarted) {
    return (
      <div role={panelRole} id="ranking-phase-panel" aria-labelledby={panelLabelledBy}>
        <p className={classNames(sharedStyles, styles, 'setting-status')}>
          {t('phasesNotStarted')}
        </p>
      </div>
    )
  }
  const hasStandings = Boolean(standingsView && phase)
  const standings =
    standingsView && phase ? createElement(standingsView, { phaseId: phase.id }) : null
  return (
    <div role={panelRole} id="ranking-phase-panel" aria-labelledby={panelLabelledBy}>
      {hasStandings && (
        <>
          <div
            className={classNames(sharedStyles, styles, 'section-head ranking-participants-head')}
          >
            <h2>{t('phaseStandings')}</h2>
          </div>
          <div className={classNames(sharedStyles, styles, 'table-wrap')}>{standings}</div>
          <div className={classNames(styles, 'ranking-participants-after-standings')}>
            {participantsHeader}
          </div>
        </>
      )}
      <div className={classNames(sharedStyles, styles, 'table-wrap')}>{participantTable}</div>
    </div>
  )
}
