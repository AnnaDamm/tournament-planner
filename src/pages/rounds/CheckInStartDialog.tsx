import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { t, tf } from '../../i18n'
import { Dialog } from '../../shared/Dialog'

type Props = {
  names: string[]
  /** False when withdrawing everyone would leave fewer than two participants. */
  canWithdraw: boolean
  onConfirm: () => void
  /** Starts without withdrawing anyone; offered when withdrawing would leave fewer than two. */
  onStartWithEveryone: () => void
  /** Called whenever the dialog closes (cancel, escape, backdrop or after confirming). */
  onClose: () => void
}

/** Mount it only while asking; it opens itself as a modal and focuses the safe action. */
export function CheckInStartDialog({
  names,
  canWithdraw,
  onConfirm,
  onStartWithEveryone,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }
    if (!dialog.open) {
      dialog.showModal()
    }
    cancelRef.current?.focus()
    const handleClose = () => onCloseRef.current()
    dialog.addEventListener('close', handleClose)
    return () => dialog.removeEventListener('close', handleClose)
  }, [])

  const namesKey = names.length === 1 ? 'checkInStartNameOne' : 'checkInStartNames'
  const namesText = tf(namesKey, { count: names.length, names: names.join(', ') })
  return (
    <Dialog
      dialogRef={dialogRef}
      labelledBy="check-in-start-title"
      describedBy="check-in-start-description"
    >
      <div className={classNames(sharedStyles, 'dialog-head')}>
        <div>
          <h2 id="check-in-start-title">{t('checkInStartTitle')}</h2>
          <p id="check-in-start-description">
            {namesText} {canWithdraw ? t('checkInStartQuestion') : t('checkInStartTooFew')}
          </p>
        </div>
        <button
          className={classNames(sharedStyles, 'icon-btn')}
          type="button"
          aria-label={t('close')}
          title={t('close')}
          onClick={() => dialogRef.current?.close()}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className={classNames(sharedStyles, 'dialog-actions')}>
        <button
          ref={cancelRef}
          className={classNames(sharedStyles, 'button ghost')}
          type="button"
          onClick={() => dialogRef.current?.close()}
        >
          {t('cancel')}
        </button>
        <button
          className={classNames(sharedStyles, 'button primary')}
          type="button"
          onClick={() => {
            if (canWithdraw) {
              onConfirm()
            } else {
              onStartWithEveryone()
            }
            dialogRef.current?.close()
          }}
        >
          {canWithdraw ? t('checkInStartConfirm') : t('checkInStartAll')}
        </button>
      </div>
    </Dialog>
  )
}
