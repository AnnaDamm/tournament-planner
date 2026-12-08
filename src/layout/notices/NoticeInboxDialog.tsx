import styles from './Notices.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { t } from '../../i18n'
import { lightDismissProps, useBackdropClickFallback } from '../../shared/lightDismiss'
import { NoticeList } from './NoticeList'
import type { DescribedNotice } from './noticeTexts'
import { SystemNotificationSetting } from './SystemNotificationSetting'
import type { SystemNotifications } from './useSystemNotifications'

type Props = {
  conflicts: DescribedNotice[]
  news: DescribedNotice[]
  isUnread: (id: string) => boolean
  system: SystemNotifications
  onOpen: (matchId: string) => void
  onClose: () => void
}

/** The organiser's inbox: open conflicts first, then what happened. */
export function NoticeInboxDialog(props: Props) {
  const { conflicts, news, isUnread, system, onOpen, onClose } = props
  const dialogRef = useRef<HTMLDialogElement>(null)
  const close = () => dialogRef.current?.close()

  useEffect(() => {
    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal()
    }
  }, [])
  useBackdropClickFallback(dialogRef, close)

  // Closed first, so that the focus can move on to the match.
  const openMatch = (matchId: string) => {
    close()
    onOpen(matchId)
  }

  return (
    <dialog
      ref={dialogRef}
      className={classNames(sharedStyles, styles, 'dialog notice-dialog')}
      aria-labelledby="notice-inbox-title"
      onClose={onClose}
      {...lightDismissProps}
    >
      <div className={classNames(sharedStyles, 'dialog-head')}>
        <h2 id="notice-inbox-title">{t('noticeInbox')}</h2>
        <button
          type="button"
          className={classNames(sharedStyles, 'icon-btn')}
          aria-label={t('close')}
          title={t('close')}
          onClick={close}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <section className={classNames(styles, 'notice-section')}>
        <h3>{t('noticeToHandle')}</h3>
        <p>{t(conflicts.length > 0 ? 'noticeToHandleHelp' : 'noticeNothingToHandle')}</p>
        <NoticeList notices={conflicts} isUnread={() => false} onOpen={openMatch} />
      </section>
      <section className={classNames(styles, 'notice-section')}>
        <h3>{t('noticeNews')}</h3>
        {news.length === 0 && <p>{t('noticeNoNews')}</p>}
        <NoticeList notices={news} isUnread={isUnread} onOpen={openMatch} />
      </section>
      {system.isSupported && <SystemNotificationSetting system={system} />}
    </dialog>
  )
}
