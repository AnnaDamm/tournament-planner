import styles from './Notices.module.css'
import { classNames } from '../../styles/classNames'
import { tf } from '../../i18n'
import { Toast } from './NoticeToast'
import type { DescribedNotice } from './noticeTexts'

const MAX_TOASTS = 3

type Props = {
  conflicts: DescribedNotice[]
  news: DescribedNotice[]
  onOpen: (matchId: string) => void
  onClose: (id: string) => void
  onFocusLost: () => void
}

/** Popups for what needs attention. The region is always there, so changes are announced. */
export function NoticeToasts({ conflicts, news, onOpen, onClose, onFocusLost }: Props) {
  const shown = [...conflicts, ...news].slice(0, MAX_TOASTS)
  const hiddenCount = conflicts.length + news.length - shown.length
  return (
    <output className={classNames(styles, 'notice-toasts')} aria-live="polite">
      {shown.map((notice) => (
        <Toast
          key={notice.id}
          notice={notice}
          isSticky={conflicts.includes(notice)}
          onOpen={onOpen}
          onClose={onClose}
          onFocusLost={onFocusLost}
        />
      ))}
      {hiddenCount > 0 && (
        <p className={classNames(styles, 'notice-more')}>
          {tf('noticeMore', { count: hiddenCount })}
        </p>
      )}
    </output>
  )
}
