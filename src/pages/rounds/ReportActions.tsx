import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useState } from 'react'
import { Lock, LockOpen, Trash2 } from 'lucide-react'
import type { MatchReport } from '../../domain/types'
import { t } from '../../i18n'
import type { ReportOverride } from '../../tournamentCommands'

type Props = {
  report: MatchReport | undefined
  onOverride: (type: ReportOverride) => void
}

/** Lock or unlock, and discard. Discarding asks once more because it cannot be undone. */
export function ReportActions({ report, onOverride }: Props) {
  const [isConfirming, setIsConfirming] = useState(false)
  const isLocked = report?.locked === true
  const LockIcon = isLocked ? LockOpen : Lock
  const lockLabel = t(isLocked ? 'reportUnlock' : 'reportLock')
  const discardLabel = t(isConfirming ? 'reportDiscardConfirm' : 'reportDiscard')
  const toggleLock = () => {
    setIsConfirming(false)
    onOverride(isLocked ? 'unlock' : 'lock')
  }
  const discard = () => {
    if (!isConfirming) {
      setIsConfirming(true)
      return
    }
    setIsConfirming(false)
    onOverride('discard')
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
