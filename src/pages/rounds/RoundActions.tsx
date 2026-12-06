import styles from './RoundActions.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { ArrowDown, Calculator, ListPlus, Play, RefreshCw, Settings2, X } from 'lucide-react'
import { RoundPrintMenu } from './RoundPrintMenu'
import { t } from '../../i18n'
import { hasEnteredScore, isUnknownParticipantId } from '../../tournament'
import { canDeleteRound } from '../../domain/phases/roundDeletion'
import type { PhaseCapabilities } from '../../domain/phases/types'
import type { Round } from '../../tournamentTypes'

type Props = {
  round: Round
  canCalculatePairings: boolean
  capabilities: PhaseCapabilities
  onSettings: () => void
  onStart: () => void
  onFillUnknown: () => void
  onReroll: () => void
  onRerollBye: () => void
  onDelete: () => void
  keyboardMoveActive?: boolean
}

/** Which of the round's action buttons are offered. */
const getVisibleActions = (
  round: Round,
  capabilities: PhaseCapabilities,
  canCalculatePairings: boolean,
) => {
  const needsPairing = round.matches.length === 0
  const isUnstarted = round.matches.every((match) => !hasEnteredScore(match))
  // An unpaired round offers "calculate pairings"; a paired, unstarted one a re-roll.
  const calculatesPairings = needsPairing && canCalculatePairings
  const hasUnknownSide = round.matches.some(
    (match) => isUnknownParticipantId(match.a) || isUnknownParticipantId(match.b),
  )
  return {
    rerollKey: calculatesPairings ? ('calculatePairings' as const) : ('reroll' as const),
    showStart: !round.startedAt && !needsPairing,
    showFillUnknown: capabilities.fillUnknown && hasUnknownSide,
    showReroll: capabilities.reroll && (calculatesPairings || isUnstarted),
    showRerollBye: Boolean(capabilities.rerollBye && round.bye && isUnstarted),
    showPrint: round.matches.length > 0,
    showDelete: canDeleteRound(round, capabilities),
  }
}

export function RoundActions({
  round,
  canCalculatePairings,
  capabilities,
  onSettings,
  onStart,
  onFillUnknown,
  onReroll,
  onRerollBye,
  onDelete,
  keyboardMoveActive = false,
}: Props) {
  const visible = getVisibleActions(round, capabilities, canCalculatePairings)
  const { rerollKey } = visible
  return (
    <div className={classNames(sharedStyles, styles, 'round-actions')} inert={keyboardMoveActive}>
      <button
        className={classNames(sharedStyles, styles, 'button ghost')}
        type="button"
        aria-label={t('roundSettings')}
        title={t('roundSettings')}
        onClick={onSettings}
      >
        <Settings2 size={16} aria-hidden="true" />
      </button>
      {visible.showStart && (
        <button
          className={classNames(sharedStyles, styles, 'button ghost')}
          type="button"
          aria-label={t('startRound')}
          title={t('startRound')}
          onClick={onStart}
        >
          <Play size={14} aria-hidden="true" />
        </button>
      )}
      {visible.showFillUnknown && (
        <button
          className={classNames(sharedStyles, styles, 'button ghost')}
          type="button"
          aria-label={t('fillMore')}
          title={t('fillMore')}
          onClick={onFillUnknown}
        >
          <ListPlus size={16} aria-hidden="true" />
        </button>
      )}
      {visible.showReroll && (
        <div className={classNames(sharedStyles, styles, 'header-tooltip')}>
          <button
            className={classNames(sharedStyles, styles, 'button ghost')}
            type="button"
            aria-label={t(rerollKey)}
            title={t(rerollKey)}
            onClick={onReroll}
          >
            <span
              className={classNames(sharedStyles, styles, 'pairing-calculate-icon')}
              aria-hidden="true"
            >
              <Calculator size={16} />
              <ArrowDown
                className={classNames(sharedStyles, styles, 'pairing-calculate-arrow')}
                size={9}
              />
            </span>
          </button>
          <div className={classNames(sharedStyles, styles, 'tooltip-popover')} aria-hidden="true">
            {t(rerollKey)}
          </div>
        </div>
      )}
      {visible.showRerollBye && (
        <div className={classNames(sharedStyles, styles, 'header-tooltip')}>
          <button
            className={classNames(sharedStyles, styles, 'button ghost')}
            type="button"
            aria-label={t('rerollBye')}
            title={t('rerollBye')}
            onClick={onRerollBye}
          >
            <RefreshCw size={16} aria-hidden="true" />
          </button>
          <div className={classNames(sharedStyles, styles, 'tooltip-popover')} aria-hidden="true">
            {t('rerollBye')}
          </div>
        </div>
      )}
      {visible.showPrint && <RoundPrintMenu roundNumber={round.number} />}
      {visible.showDelete && (
        <button
          className={classNames(sharedStyles, styles, 'button danger')}
          type="button"
          aria-label={t('deleteRound')}
          title={t('deleteRound')}
          onClick={onDelete}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
