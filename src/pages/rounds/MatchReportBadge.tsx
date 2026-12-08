import styles from './MatchReportBadge.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Lock, MessageSquareText } from 'lucide-react'
import { t, tf } from '../../i18n'
import { getLocalMasterConfig } from '../../liveSharing'
import { useAppSelector } from '../../storeHooks'
import {
  describeReportStatus,
  getReportStatus,
  hasReportAccess,
  reportStatusKeys,
} from './reportStatus'

type Props = {
  matchId: string
  /** "A vs B", so that screen readers can tell the buttons of the matches apart. */
  matchName: string
  keyboardMoveActive: boolean
  onOpen: (matchId: string) => void
}

/** The report status of a match; opens the report dialog. */
export function MatchReportBadge({ matchId, matchName, keyboardMoveActive, onOpen }: Props) {
  const hasServer = Boolean(getLocalMasterConfig())
  const isShown = useAppSelector((state) => hasReportAccess(state.tournament, matchId, hasServer))
  const report = useAppSelector((state) => state.tournament.selfReport?.reports[matchId])
  if (!isShown) {
    return null
  }
  const status = getReportStatus(report)
  const label = tf('reportOpen', { status: describeReportStatus(report), match: matchName })
  const Icon = report?.locked ? Lock : MessageSquareText
  return (
    <button
      type="button"
      id={`report-badge-${matchId}`}
      className={classNames(sharedStyles, styles, `report-badge report-${status}`)}
      tabIndex={keyboardMoveActive ? -1 : undefined}
      inert={keyboardMoveActive}
      aria-haspopup="dialog"
      aria-label={label}
      title={label}
      onClick={() => onOpen(matchId)}
    >
      <Icon size={12} aria-hidden="true" /> {t(reportStatusKeys[status])}
    </button>
  )
}
