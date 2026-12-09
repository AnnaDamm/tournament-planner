import styles from './PlayerMessageDialog.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../../i18n'
import type { OrganiserApi } from '../../live/organiserApi'
import { useAppDispatch, useAppSelector } from '../../storeHooks'
import { sendPlayerMessage } from '../../tournamentCommands'
import { lightDismissProps, useBackdropClickFallback } from '../lightDismiss'
import type { MessageRequest } from './MessagingContext'
import { MessageForm } from './MessageForm'
import { MessageHistory } from './MessageHistory'
import { MessageRecipients } from './MessageRecipients'
import { getRecipients } from './recipients'
import { useOnlineDevices } from './useOnlineDevices'

type Props = {
  api: OrganiserApi
  request: MessageRequest
  onClose: () => void
}

export function PlayerMessageDialog({ api, request, onClose }: Props) {
  const dispatch = useAppDispatch()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const players = useAppSelector((state) => state.tournament.players)
  const section = useAppSelector((state) => state.tournament.selfReport)
  const onlineDeviceIds = useOnlineDevices(api)
  const [excludedIds, setExcludedIds] = useState<string[]>([])
  const recipients = getRecipients({ players, selfReport: section }, request.participantIds)
  const registered = recipients.filter((recipient) => recipient.deviceId)
  const chosenIds = registered
    .map((recipient) => recipient.id)
    .filter((id) => !excludedIds.includes(id))
  const close = () => dialogRef.current?.close()

  useEffect(() => {
    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal()
    }
  }, [])
  useBackdropClickFallback(dialogRef, close)

  const toggle = (participantId: string) => {
    const isExcluded = excludedIds.includes(participantId)
    const others = excludedIds.filter((id) => id !== participantId)
    setExcludedIds(isExcluded ? others : [...others, participantId])
  }

  return (
    <dialog
      ref={dialogRef}
      className={classNames(sharedStyles, styles, 'dialog message-dialog')}
      aria-labelledby="player-message-title"
      onClose={onClose}
      {...lightDismissProps}
    >
      <div className={classNames(sharedStyles, 'dialog-head')}>
        <h2 id="player-message-title">{t('messageTitle')}</h2>
        <button
          className={classNames(sharedStyles, 'icon-btn')}
          type="button"
          onClick={close}
          aria-label={t('close')}
          title={t('close')}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <MessageRecipients
        recipients={recipients}
        chosenIds={chosenIds}
        onlineDeviceIds={onlineDeviceIds}
        onToggle={toggle}
      />
      {registered.length === 0 ? (
        <p>
          {t('messageNobodyRegistered')}{' '}
          <Link to="/registration" onClick={close}>
            {t('messageOpenRegistration')}
          </Link>
        </p>
      ) : (
        <MessageForm
          court={request.court}
          hasRecipients={chosenIds.length > 0}
          onSend={(text) => dispatch(sendPlayerMessage(chosenIds, text))}
        />
      )}
      <MessageHistory recipients={recipients} section={section} onlineDeviceIds={onlineDeviceIds} />
    </dialog>
  )
}
