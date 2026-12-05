import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { Link, useLocation } from 'react-router-dom'
import { t, tf } from '../i18n'
import { getAutoStartKind, getPendingAutoStart } from '../domain/schedule/autoStartNotice'
import { formatStartDateTime, formatStartTime } from '../pages/rounds/formatStartTime'
import { useAppSelector } from '../storeHooks'
import { selectRounds, selectScheduledStart } from '../tournamentSelectors'

const getNoticeText = (pendingStart: string) => {
  const kind = getAutoStartKind(pendingStart, new Date())
  if (kind === 'waiting') {
    return t('autoStartWaiting')
  }
  const time = kind === 'today' ? formatStartTime(pendingStart) : formatStartDateTime(pendingStart)
  return tf('autoStartNotice', { time })
}

/** Tells the organiser that round 1 will start by itself, so it does not start by surprise. */
export function AutoStartNotice() {
  const location = useLocation()
  const scheduledStart = useAppSelector(selectScheduledStart)
  const rounds = useAppSelector(selectRounds)
  const pendingStart = getPendingAutoStart(scheduledStart, rounds)
  if (!pendingStart) {
    return null
  }
  const settingsLink = { pathname: '/settings', search: location.search, hash: location.hash }
  return (
    <output className={classNames(sharedStyles, 'setting-status')}>
      {getNoticeText(pendingStart)} <Link to={settingsLink}>{t('autoStartChange')}</Link>
    </output>
  )
}
