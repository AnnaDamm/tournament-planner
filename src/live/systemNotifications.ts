import type { NoticeMemory } from './noticeMemory'

export const optInStorageKey = 'tourny-system-notifications'
const lockName = 'tourny-notify'
const loopbackNames = ['localhost', '127.0.0.1', '[::1]']

type Environment = {
  Notification?: unknown
  isSecureContext?: boolean
  location: { hostname: string }
}

/** Only the organiser's own computer: phones reach the app over plain HTTP, which has no such API. */
export const canUseSystemNotifications = (environment: Environment) =>
  environment.Notification !== undefined &&
  environment.isSecureContext === true &&
  loopbackNames.includes(environment.location.hostname)

type Announcement = {
  ids: string[]
  memory: Pick<NoticeMemory, 'has' | 'add'>
  locks: Pick<LockManager, 'request'> | undefined
  /** The organiser is looking at this tab, so the popup on the page is enough. */
  isAttended: () => boolean
  show: (id: string) => void
}

/**
 * Hands every notice to at most one system notification across all tabs: the first tab claims it,
 * and an attended tab claims without showing anything.
 */
export const announceOnce = async ({ ids, memory, locks, isAttended, show }: Announcement) => {
  const claim = () => {
    const fresh = ids.filter((id) => !memory.has('notified', id))
    memory.add('notified', fresh)
    if (!isAttended()) {
      fresh.forEach((id) => show(id))
    }
  }
  if (!locks) {
    claim()
    return
  }
  await locks.request(lockName, claim)
}
