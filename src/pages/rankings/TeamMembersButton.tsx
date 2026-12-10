import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Users } from 'lucide-react'
import { t } from '../../i18n'
import type { Participant } from '../../tournamentTypes'
import { useAppSelector } from '../../storeHooks'
import { selectParticipantsAreTeams } from '../../tournamentSelectors'

type Props = {
  player: Participant
  onOpen: (player: Participant) => void
}

/** Opens the members editor of a team row (not for people before or without a team draw). */
export function TeamMembersButton({ player, onOpen }: Props) {
  const participantsAreTeams = useAppSelector(selectParticipantsAreTeams)
  if (!participantsAreTeams) {
    return null
  }
  const label = `${t('teamsEditMembers')}: ${player.name}`
  return (
    <button
      className={classNames(sharedStyles, styles, 'status-btn')}
      type="button"
      onClick={() => onOpen(player)}
      title={label}
      aria-label={label}
    >
      <Users size={16} aria-hidden="true" />
    </button>
  )
}
