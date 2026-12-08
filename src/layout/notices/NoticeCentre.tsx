import styles from './Notices.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bell } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { t, tf } from '../../i18n'
import { scrollToTarget } from '../../shared/scrollToTarget'
import { useAppSelector } from '../../storeHooks'
import { NoticeInboxDialog } from './NoticeInboxDialog'
import { NoticeToasts } from './NoticeToasts'
import { useOrganiserNotices } from './useOrganiserNotices'
import { useSystemNotifications } from './useSystemNotifications'

/** Shows a match on the rounds page and moves the focus to its report button. */
const useOpenMatch = () => {
  const navigate = useNavigate()
  const { pathname, search, hash } = useLocation()
  return (matchId: string) => {
    if (pathname !== '/rounds') {
      navigate({ pathname: '/rounds', search, hash })
    }
    scrollToTarget(`match-${matchId}`, () => {
      document.getElementById(`report-badge-${matchId}`)?.focus({ preventScroll: true })
    })
  }
}

export function NoticeCentre() {
  const [isOpen, setIsOpen] = useState(false)
  const bellRef = useRef<HTMLButtonElement>(null)
  const notices = useOrganiserNotices()
  const openMatch = useOpenMatch()
  const system = useSystemNotifications(notices, openMatch)
  const isEnabled = useAppSelector((state) => state.tournament.selfReportingEnabled === true)
  const { open, news, fresh, unreadCount, has, add } = notices
  const count = open.length + unreadCount

  // A tournament that never used self-reporting keeps its header as it was.
  if (!isEnabled && open.length === 0 && news.length === 0) {
    return null
  }

  const label = count > 0 ? tf('noticeInboxCount', { count }) : t('noticeInbox')
  const popupConflicts = open.filter((notice) => !has('hidden', notice.id))
  const popupNews = fresh.filter(
    (notice) => news.some(({ id }) => id === notice.id) && !has('hidden', notice.id),
  )
  const closeInbox = () => {
    const seen = news.map((notice) => notice.id)
    add('read', seen)
    add('hidden', seen)
    setIsOpen(false)
  }

  return (
    <>
      <button
        ref={bellRef}
        type="button"
        className={classNames(sharedStyles, styles, 'icon-btn notice-trigger')}
        aria-haspopup="dialog"
        aria-label={label}
        title={label}
        onClick={() => setIsOpen(true)}
      >
        <Bell size={18} aria-hidden="true" />
        {count > 0 && (
          <span className={classNames(styles, 'notice-count')} aria-hidden="true">
            {count}
          </span>
        )}
      </button>
      {createPortal(
        <>
          <NoticeToasts
            conflicts={popupConflicts}
            news={popupNews}
            onOpen={openMatch}
            onClose={(id) => add('hidden', [id])}
            onFocusLost={() => bellRef.current?.focus()}
          />
          {isOpen && (
            <NoticeInboxDialog
              conflicts={open}
              news={news}
              isUnread={(id) => !has('read', id)}
              system={system}
              onOpen={openMatch}
              onClose={closeInbox}
            />
          )}
        </>,
        document.body,
      )}
    </>
  )
}
