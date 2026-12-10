import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Flag, Undo2, X } from 'lucide-react'
import { TeamMembersButton } from './TeamMembersButton'
import { MessageButton } from '../../shared/messaging/MessageButton'
import { t } from '../../i18n'
import type { Participant } from '../../tournamentTypes'
import { deleteParticipant, toggleParticipantWithdrawal } from '../../tournamentCommands'
import { useAppDispatch } from '../../storeHooks'

type Props = {
  player: Participant
  canDelete: boolean
  /** Why the participant cannot be deleted. */
  blockedHint: string
  onOpenMembers: (team: Participant) => void
}

/** Team members, withdrawal and delete buttons of one table row. */
export function PlayerActionsCell({ player, canDelete, blockedHint, onOpenMembers }: Props) {
  const dispatch = useAppDispatch()
  const withdrawLabel = player.withdrawn ? t('undoWithdrawal') : t('withdraw')
  // Every row has these buttons, so the name tells them apart for screen readers.
  const withdrawName = `${withdrawLabel}: ${player.name}`
  const deleteLabel = canDelete
    ? `${t('delete')}: ${player.name}`
    : `${t('delete')}: ${player.name}. ${blockedHint}`
  return (
    <td className={classNames(sharedStyles, styles, 'player-actions')} data-label={t('actions')}>
      <TeamMembersButton player={player} onOpen={onOpenMembers} />
      <MessageButton
        participantIds={[player.id]}
        recipientName={player.name}
        className={classNames(sharedStyles, styles, 'status-btn')}
      />
      <button
        className={classNames(sharedStyles, styles, 'status-btn')}
        onClick={() => dispatch(toggleParticipantWithdrawal(player.id))}
        title={withdrawLabel}
        aria-label={withdrawName}
      >
        {player.withdrawn ? (
          <Undo2 size={16} aria-hidden="true" />
        ) : (
          <Flag size={16} aria-hidden="true" />
        )}
      </button>
      <button
        className={classNames(sharedStyles, styles, 'delete-btn')}
        type="button"
        aria-disabled={canDelete ? undefined : true}
        onClick={canDelete ? () => dispatch(deleteParticipant(player.id)) : undefined}
        title={canDelete ? t('delete') : blockedHint}
        aria-label={deleteLabel}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </td>
  )
}
