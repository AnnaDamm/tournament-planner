import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { useEffect, useRef } from 'react'
import { t } from '../i18n'
import { Dialog } from './Dialog'

type Choice = 'discard' | 'keep'

type Props = {
  onDiscard: () => void
  /** Also called for Escape and a click on the backdrop. */
  onKeep: () => void
}

/**
 * Asks whether unsaved changes may be dropped. Mount it only while asking: it opens itself as a
 * modal and focuses the safe answer. Giving the focus back after "Keep editing" is up to
 * `useLeaveGuard`.
 */
export function LeaveConfirmDialog({ onDiscard, onKeep }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const keepRef = useRef<HTMLButtonElement>(null)
  const choiceRef = useRef<Choice>('keep')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }
    if (!dialog.open) {
      dialog.showModal()
    }
    keepRef.current?.focus()
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    const handleClose = () => {
      if (choiceRef.current === 'discard') {
        onDiscard()
      } else {
        onKeep()
      }
    }
    dialog?.addEventListener('close', handleClose)
    return () => dialog?.removeEventListener('close', handleClose)
  }, [onDiscard, onKeep])

  const choose = (choice: Choice) => {
    choiceRef.current = choice
    dialogRef.current?.close()
  }

  return (
    <Dialog
      dialogRef={dialogRef}
      labelledBy="leave-confirm-title"
      describedBy="leave-confirm-description"
    >
      <div className={classNames(sharedStyles, 'dialog-head')}>
        <div>
          <h2 id="leave-confirm-title">{t('leaveConfirmTitle')}</h2>
          <p id="leave-confirm-description">{t('leaveConfirmDescription')}</p>
        </div>
      </div>
      <div className={classNames(sharedStyles, 'dialog-actions')}>
        <button
          className={classNames(sharedStyles, 'button danger')}
          type="button"
          onClick={() => choose('discard')}
        >
          {t('leaveConfirmDiscard')}
        </button>
        <button
          ref={keepRef}
          className={classNames(sharedStyles, 'button primary')}
          type="button"
          onClick={() => choose('keep')}
        >
          {t('leaveConfirmKeep')}
        </button>
      </div>
    </Dialog>
  )
}
