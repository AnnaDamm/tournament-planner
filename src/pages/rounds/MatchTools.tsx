import styles from './MatchRow.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { GitCompareArrows, Settings2 } from 'lucide-react'
import { getAllPlayers } from '../../domain/selfReport/sides'
import { t } from '../../i18n'
import { MessageButton } from '../../shared/messaging/MessageButton'
import { isUnknownParticipantId } from '../../tournament'
import type { Match } from '../../tournamentTypes'
import { WalkoverMenu } from './WalkoverMenu'

type Props = {
  match: Match
  nameA: string
  nameB: string
  canEditFormat: boolean
  canAwardWalkover: boolean
  canMessage: boolean
  keyboardMoveActive: boolean
  onCompare: (firstId: string, secondId: string) => void
  onMatchSettings: (matchId: string) => void
  onAwardWalkover: (side: 'a' | 'b') => void
}

/** The compare and settings buttons of a match. */
export function MatchTools({
  match,
  nameA,
  nameB,
  canEditFormat,
  canAwardWalkover,
  canMessage,
  keyboardMoveActive,
  onCompare,
  onMatchSettings,
  onAwardWalkover,
}: Props) {
  return (
    <span className={classNames(sharedStyles, styles, 'match-tools')}>
      {!isUnknownParticipantId(match.a) &&
        !isUnknownParticipantId(match.b) &&
        !match.lineupA &&
        !match.lineupB && (
          <button
            className={classNames(sharedStyles, styles, 'compare-button')}
            type="button"
            tabIndex={keyboardMoveActive ? -1 : undefined}
            inert={keyboardMoveActive}
            aria-label={`${t('comparePlayers')}: ${nameA} ${t('versus')} ${nameB}`}
            title={`${t('comparePlayers')}: ${nameA} ${t('versus')} ${nameB}`}
            onClick={() => onCompare(match.a, match.b)}
          >
            <GitCompareArrows size={16} aria-hidden="true" />
          </button>
        )}
      {canAwardWalkover && (
        <WalkoverMenu
          matchId={match.id}
          nameA={nameA}
          nameB={nameB}
          keyboardMoveActive={keyboardMoveActive}
          onAward={onAwardWalkover}
        />
      )}
      {canMessage && (
        <MessageButton
          participantIds={getAllPlayers(match).filter((id) => !isUnknownParticipantId(id))}
          court={match.court}
          recipientName={`${nameA} ${t('versus')} ${nameB}`}
          className={classNames(sharedStyles, styles, 'compare-button')}
          tabIndex={keyboardMoveActive ? -1 : undefined}
          inert={keyboardMoveActive}
        />
      )}
      {canEditFormat && (
        <button
          className={classNames(sharedStyles, styles, 'compare-button')}
          type="button"
          tabIndex={keyboardMoveActive ? -1 : undefined}
          inert={keyboardMoveActive}
          aria-label={`${t('phasesMatchSettings')}: ${nameA} ${t('versus')} ${nameB}`}
          title={`${t('phasesMatchSettings')}: ${nameA} ${t('versus')} ${nameB}`}
          onClick={() => onMatchSettings(match.id)}
        >
          <Settings2 size={16} aria-hidden="true" />
        </button>
      )}
    </span>
  )
}
