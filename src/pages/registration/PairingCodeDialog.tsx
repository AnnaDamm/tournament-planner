import styles from './RegistrationPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useId, useRef } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { t, tf } from '../../i18n'
import type { OrganiserApi } from '../../live/organiserApi'
import { Dialog } from '../../shared/Dialog'
import { PairingCodeView } from './PairingCodeView'
import type { RegistrationRowData } from './registrationRows'
import { usePairingCode } from './usePairingCode'
import { useScanDetection } from './useScanDetection'

type Props = {
  api: OrganiserApi
  tournamentId: string
  viewerUrl: string
  row: RegistrationRowData
  /** Called whenever the dialog closes (button, escape or backdrop). Keep it stable. */
  onClose: () => void
}

/** Mount it only while a code is shown; one participant's code is visible at a time. */
export function PairingCodeDialog({ api, tournamentId, viewerUrl, row, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const helpId = useId()
  const { state, renew } = usePairingCode(api, { tournamentId, participantId: row.id })
  const { isUsed, reset } = useScanDetection(row.status)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.addEventListener('close', onClose)
    return () => dialog?.removeEventListener('close', onClose)
  }, [onClose])

  const createNewCode = () => {
    reset()
    renew()
  }

  let content = <p>{t('registrationCodeLoading')}</p>
  if (state.kind === 'failed') {
    content = <p role="alert">{t('registrationCodeFailed')}</p>
  } else if (state.kind === 'ready') {
    content = <PairingCodeView code={state.code} viewerUrl={viewerUrl} name={row.name} />
  }

  return (
    <Dialog dialogRef={dialogRef} labelledBy={titleId} describedBy={helpId}>
      <div className={classNames(sharedStyles, 'dialog-head')}>
        <div>
          <h2 id={titleId}>{tf('registrationCodeTitle', { name: row.name })}</h2>
          <p id={helpId}>{t('registrationCodeHelp')}</p>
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
      <div className={classNames(styles, 'pairing-body')}>
        {/* The page behind a modal dialog is inert, so the dialog announces the scan itself. */}
        <output className={classNames(styles, 'pairing-success')}>
          {isUsed ? tf('registrationCodeUsed', { name: row.name }) : ''}
        </output>
        {!isUsed && content}
      </div>
      <div className={classNames(sharedStyles, 'dialog-actions')}>
        <button
          className={classNames(sharedStyles, 'button ghost')}
          type="button"
          onClick={createNewCode}
        >
          <RefreshCw size={16} aria-hidden="true" /> {t('registrationNewCode')}
        </button>
        <button
          className={classNames(sharedStyles, 'button primary')}
          type="button"
          onClick={() => dialogRef.current?.close()}
        >
          {t('close')}
        </button>
      </div>
    </Dialog>
  )
}
