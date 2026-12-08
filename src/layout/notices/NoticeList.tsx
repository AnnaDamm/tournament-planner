import styles from './Notices.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import { formatStartTime } from '../../pages/rounds/formatStartTime'
import type { DescribedNotice } from './noticeTexts'

type ListProps = {
  notices: DescribedNotice[]
  isUnread: (id: string) => boolean
  onOpen: (matchId: string) => void
}

export function NoticeList({ notices, isUnread, onOpen }: ListProps) {
  return (
    <ul className={classNames(styles, 'notice-list')}>
      {notices.map((notice) => (
        <li key={notice.id} className={classNames(styles, `notice-item notice-${notice.kind}`)}>
          <div>
            <p>
              {isUnread(notice.id) && <strong>{t('noticeNew')} </strong>}
              {notice.text}
            </p>
            {notice.at && <time dateTime={notice.at}>{formatStartTime(notice.at)}</time>}
          </div>
          <button
            type="button"
            className={classNames(sharedStyles, 'button ghost')}
            aria-label={tf('noticeOpenMatchFor', { match: notice.match })}
            onClick={() => onOpen(notice.matchId)}
          >
            {t('noticeOpenMatch')}
          </button>
        </li>
      ))}
    </ul>
  )
}
