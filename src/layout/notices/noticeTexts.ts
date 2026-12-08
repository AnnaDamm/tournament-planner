import { getSidePlayers } from '../../domain/selfReport/sides'
import type { NoticeKind, OrganiserInboxNotice } from '../../domain/selfReport/organiserNotices'
import type { MatchSide, TournamentSnapshot } from '../../domain/types'
import { t, tf, type MessageKey } from '../../i18n'

const noticeKeys: Record<NoticeKind, MessageKey> = {
  confirmed: 'noticeConfirmed',
  accepted: 'noticeAccepted',
  overdue: 'noticeOverdue',
  conflict: 'noticeConflict',
  blocked: 'noticeBlocked',
}

/** "A vs B", or a placeholder when the match was removed since. */
const describeMatch = ({ rounds, players }: TournamentSnapshot, matchId: string) => {
  const match = rounds.flatMap((round) => round.matches).find((item) => item.id === matchId)
  if (!match) {
    return t('noticeMatchGone')
  }
  const names = new Map(players.map((player) => [player.id, player.name]))
  const sideName = (side: MatchSide) =>
    getSidePlayers(match, side)
      .map((id) => names.get(id) ?? t('unknown'))
      .join(' & ')
  return `${sideName('a')} ${t('versus')} ${sideName('b')}`
}

export type DescribedNotice = OrganiserInboxNotice & { match: string; text: string }

export const describeNotice = (
  snapshot: TournamentSnapshot,
  notice: OrganiserInboxNotice,
): DescribedNotice => {
  const match = describeMatch(snapshot, notice.matchId)
  return { ...notice, match, text: tf(noticeKeys[notice.kind], { match }) }
}
