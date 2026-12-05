import styles from './SettingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { t, tf } from '../../i18n'
import { Dialog } from '../../shared/Dialog'

export type ImportChoice = 'new' | 'replace'

type Props = {
  currentName: string
  importedName: string
  onChoose: (choice: ImportChoice) => void
  /** Called whenever the dialog closes (choice, cancel, escape or backdrop). Keep it stable. */
  onClose: () => void
}

/** Mount it only while asking; it opens itself as a modal and focuses the safe default. */
export function ImportConfirmDialog({ currentName, importedName, onChoose, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const defaultRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }
    if (!dialog.open) {
      dialog.showModal()
    }
    defaultRef.current?.focus()
  }, [])

  // onClose must be stable (useCallback) so the listener is not re-added on every render.
  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.addEventListener('close', onClose)
    return () => dialog?.removeEventListener('close', onClose)
  }, [onClose])

  const choose = (choice: ImportChoice) => {
    onChoose(choice)
    dialogRef.current?.close()
  }

  return (
    <Dialog
      dialogRef={dialogRef}
      labelledBy="import-confirm-title"
      describedBy="import-confirm-description"
      className={classNames(sharedStyles, styles, 'import-confirm-dialog')}
    >
      <div className={classNames(sharedStyles, styles, 'dialog-head')}>
        <div>
          <h2 id="import-confirm-title">{tf('importConfirmTitle', { imported: importedName })}</h2>
          <p id="import-confirm-description">
            {tf('importConfirmDescription', { current: currentName, imported: importedName })}
          </p>
        </div>
        <button
          className={classNames(sharedStyles, styles, 'icon-btn')}
          type="button"
          aria-label={t('close')}
          title={t('close')}
          onClick={() => dialogRef.current?.close()}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className={classNames(sharedStyles, styles, 'dialog-actions')}>
        <button
          className={classNames(sharedStyles, styles, 'button ghost')}
          type="button"
          onClick={() => dialogRef.current?.close()}
        >
          {t('cancel')}
        </button>
        <button
          className={classNames(sharedStyles, styles, 'button danger')}
          type="button"
          onClick={() => choose('replace')}
        >
          {t('importReplace')}
        </button>
        <button
          ref={defaultRef}
          className={classNames(sharedStyles, styles, 'button primary')}
          type="button"
          onClick={() => choose('new')}
        >
          {t('importAsNew')}
        </button>
      </div>
    </Dialog>
  )
}
