import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useId, useRef, useState } from 'react'
import { Unlink } from 'lucide-react'
import { t } from '../../i18n'
import type { PlayerRegistration } from '../../live/playerSession'
import { Dialog } from '../../shared/Dialog'
import type { PhoneServices } from './phoneServices'

type Props = {
  services: PhoneServices
  registration: PlayerRegistration
  onUnregistered: () => void
}

/** The unregister button with its confirmation. */
export function UnregisterPhone({ services, registration, onUnregistered }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const helpId = useId()
  const [hasFailed, setHasFailed] = useState(false)
  const [isBusy, setIsBusy] = useState(false)

  const open = () => {
    setHasFailed(false)
    dialogRef.current?.showModal()
  }
  const forget = () => {
    dialogRef.current?.close()
    services.store.remove(registration.deviceId)
    onUnregistered()
  }
  const unregister = async () => {
    setIsBusy(true)
    const isRevoked = await services.api.unpair(registration)
    setIsBusy(false)
    if (isRevoked) {
      forget()
    } else {
      setHasFailed(true)
    }
  }

  return (
    <>
      <button type="button" className={classNames(sharedStyles, 'button ghost')} onClick={open}>
        <Unlink size={16} aria-hidden="true" /> {t('phoneUnregister')}
      </button>
      <Dialog dialogRef={dialogRef} labelledBy={titleId} describedBy={helpId}>
        <div className={classNames(sharedStyles, 'dialog-head')}>
          <h2 id={titleId}>{t('phoneUnregisterTitle')}</h2>
        </div>
        <p id={helpId}>{t('phoneUnregisterHelp')}</p>
        {/* Always rendered so screen readers announce the failure. */}
        <output>{hasFailed && <p>{t('phoneUnregisterFailed')}</p>}</output>
        <div className={classNames(sharedStyles, 'dialog-actions')}>
          <button
            type="button"
            className={classNames(sharedStyles, 'button ghost')}
            onClick={() => dialogRef.current?.close()}
          >
            {t('cancel')}
          </button>
          {hasFailed && (
            <button
              type="button"
              className={classNames(sharedStyles, 'button ghost')}
              onClick={forget}
            >
              {t('phoneForget')}
            </button>
          )}
          <button
            type="button"
            className={classNames(sharedStyles, 'button danger')}
            // Stays focusable while the host is asked.
            aria-disabled={isBusy}
            onClick={() => !isBusy && void unregister()}
          >
            {t('phoneUnregister')}
          </button>
        </div>
      </Dialog>
    </>
  )
}
