import { createElement, type ReactNode } from 'react'
import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'
import type { getPhaseInfo } from './phaseInfo'

type Props = {
  phaseInfo: ReturnType<typeof getPhaseInfo>
  participantTable: ReactNode
}

/** The phase standings, followed by the participant table for bracket modes. */
export function PhasePanel({ phaseInfo, participantTable }: Props) {
  const { phase, standingsView, showsParticipantTable, panelRole, panelLabelledBy } = phaseInfo
  const panelContent =
    standingsView && phase ? createElement(standingsView, { phaseId: phase.id }) : participantTable
  const showsSecondTable = Boolean(standingsView) && showsParticipantTable
  return (
    <>
      <div
        className={classNames(sharedStyles, styles, 'table-wrap')}
        role={panelRole}
        id="ranking-phase-panel"
        aria-labelledby={panelLabelledBy}
      >
        {panelContent}
      </div>
      {showsSecondTable && (
        <>
          <div
            className={classNames(sharedStyles, styles, 'section-head ranking-participants-head')}
          >
            <h2>{t('participantList')}</h2>
          </div>
          <div className={classNames(sharedStyles, styles, 'table-wrap')}>{participantTable}</div>
        </>
      )}
    </>
  )
}
