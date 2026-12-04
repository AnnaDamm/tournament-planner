import type { ReactNode } from 'react'
import styles from './RoundsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import { phaseViews } from '../phaseViews/registry'
import { getPhaseName } from '../phaseViews/phaseName'
import type { Round } from '../../tournamentTypes'
import type { RootState } from '../../store'

type PhaseState = RootState['tournament']['phases'][number]

export type ListItem = { key: string; roundIndex?: number; node: ReactNode }

/** Flat list of phase blocks (heading + phase view) and rounds, in tournament order. */
export const buildRoundListItems = (
  phases: PhaseState[],
  rounds: Round[],
  renderedRounds: ReactNode[],
): ListItem[] => {
  if (phases.length < 2) {
    const SinglePhaseView = phases[0] && phaseViews[phases[0].mode]?.RoundsView
    const roundItems = renderedRounds.map<ListItem>((node, roundIndex) => ({
      key: String(rounds[roundIndex].number),
      roundIndex,
      node,
    }))
    if (!SinglePhaseView || rounds.length === 0) {
      return roundItems
    }
    const viewItem: ListItem = {
      key: 'phase-view',
      node: <SinglePhaseView key="phase-view" phaseId={phases[0].id} />,
    }
    return [viewItem, ...roundItems]
  }
  return phases.flatMap<ListItem>((phase, phaseIndex) => {
    const phaseRounds = rounds.flatMap((round, roundIndex) =>
      round.phaseId === phase.id ||
      (phaseIndex === 0 && !phases.some((item) => item.id === round.phaseId))
        ? [roundIndex]
        : [],
    )
    if (phaseRounds.length === 0 && !phase.startedAt) {
      return []
    }
    const RoundsView = phaseViews[phase.mode]?.RoundsView
    return [
      {
        key: `phase-${phase.id}`,
        node: (
          <div key={`phase-${phase.id}`}>
            <h2 className={classNames(sharedStyles, styles, 'phase-heading')}>
              {tf('phasesHeading', { number: phaseIndex + 1, name: getPhaseName(phase) })}
            </h2>
            {RoundsView && <RoundsView phaseId={phase.id} />}
            {phaseRounds.length === 0 && (
              <p className={classNames(sharedStyles, styles, 'setting-status')}>
                {t('phasesNoRounds')}
              </p>
            )}
          </div>
        ),
      },
      ...phaseRounds.map<ListItem>((roundIndex) => ({
        key: String(rounds[roundIndex].number),
        roundIndex,
        node: renderedRounds[roundIndex],
      })),
    ]
  })
}
