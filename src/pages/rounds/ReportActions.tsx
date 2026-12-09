import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useState } from 'react'
import { Lock, LockOpen, Trash2 } from 'lucide-react'
import { hasFinalLock } from '../../domain/selfReport/finalLock'
import type { MatchReport } from '../../domain/types'
import { t } from '../../i18n'
import type { ReportOverride } from '../../tournamentCommands'

type Props = {
  report: MatchReport | undefined
  onOverride: (type: ReportOverride) => void
}

/**
 * Lock or unlock, and discard. Discarding asks once more because it cannot be undone. A conflict
 * is final: there is nothing to lock, unlock or discard, the organiser enters the result.
 */
export function ReportActions({ report, onOverride }: Props) {
  // The report the question was asked for, so that a newer one is not discarded unasked.
  const [reportToDiscard, setReportToDiscard] = useState<MatchReport>()
  const isConfirming = report !== undefined && report === reportToDiscard
  // The lock that comes with a conflict is not the organiser's and cannot be lifted.
  const isLocked = report?.lockedByOrganiser === true
  const LockIcon = isLocked ? LockOpen : Lock
  const lockLabel = t(isLocked ? 'reportUnlock' : 'reportLock')
  const discardLabel = t(isConfirming ? 'reportDiscardConfirm' : 'reportDiscard')
  const toggleLock = () => {
    setReportToDiscard(undefined)
    onOverride(isLocked ? 'unlock' : 'lock')
  }
  const discard = () => {
    if (!isConfirming) {
      setReportToDiscard(report)
      return
    }
    setReportToDiscard(undefined)
    onOverride('discard')
  }
  if (hasFinalLock(report)) {
    return null
  }
  return (
    <div className={classNames(sharedStyles, 'dialog-actions')}>
      {report?.first && (
        <button
          className={classNames(sharedStyles, isConfirming ? 'button danger' : 'button ghost')}
          type="button"
          onClick={discard}
        >
          <Trash2 size={16} aria-hidden="true" /> {discardLabel}
        </button>
      )}
      <button
        className={classNames(sharedStyles, 'button primary')}
        type="button"
        onClick={toggleLock}
      >
        <LockIcon size={16} aria-hidden="true" /> {lockLabel}
      </button>
    </div>
  )
}
