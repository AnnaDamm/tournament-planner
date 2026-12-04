import styles from './RoundsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { ArrowRight, Plus } from 'lucide-react'
import { t, tf } from '../../i18n'
import { getPhaseName } from '../phaseViews/phaseName'
import { createRound, startNextPhase } from '../../tournamentCommands'
import { useAppDispatch, useAppSelector } from '../../storeHooks'
import { selectStartablePhase } from '../../tournamentSelectors'

type Props = {
  readOnly: boolean
  manualRounds: boolean
  keyboardMoveActive: boolean
}

/** Buttons below the round list: start the next phase, add a manual round. */
export function RoundListActions({ readOnly, manualRounds, keyboardMoveActive }: Props) {
  const dispatch = useAppDispatch()
  const startablePhase = useAppSelector(selectStartablePhase)
  return (
    <div className={classNames(sharedStyles, styles, 'round-list-actions')}>
      {!readOnly && startablePhase && (
        <button
          className={classNames(sharedStyles, styles, 'button primary')}
          inert={keyboardMoveActive}
          onClick={() => dispatch(startNextPhase())}
        >
          <ArrowRight size={16} aria-hidden="true" />{' '}
          {tf('phasesStartNext', { name: getPhaseName(startablePhase) })}
        </button>
      )}
      {!readOnly && manualRounds && (
        <button
          className={classNames(sharedStyles, styles, 'button primary')}
          inert={keyboardMoveActive}
          onClick={() => dispatch(createRound())}
          title={t('create')}
        >
          <Plus size={16} aria-hidden="true" /> {t('create')}
        </button>
      )}
    </div>
  )
}
