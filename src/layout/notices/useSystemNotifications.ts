import { useEffect, useState } from 'react'
import { t } from '../../i18n'
import {
  announceOnce,
  canUseSystemNotifications,
  optInStorageKey,
} from '../../live/systemNotifications'
import type { DescribedNotice } from './noticeTexts'
import type { OrganiserNoticesState } from './useOrganiserNotices'

const readOptIn = () => {
  try {
    return window.localStorage.getItem(optInStorageKey) === '1'
  } catch {
    return false
  }
}

const storeOptIn = (isOn: boolean) => {
  try {
    window.localStorage.setItem(optInStorageKey, isOn ? '1' : '0')
  } catch {
    // Without storage the choice cannot be kept; notifications then stay off.
  }
}

const showNotification = (notice: DescribedNotice, onOpen: (matchId: string) => void) => {
  try {
    // The tag lets the system replace a repeat instead of stacking it.
    const notification = new Notification(t('noticeSystemTitle'), {
      body: notice.text,
      tag: notice.id,
    })
    notification.onclick = () => {
      window.focus()
      onOpen(notice.matchId)
      notification.close()
    }
  } catch {
    // Some browsers only notify through a service worker; the popup on the page remains.
  }
}

/** System notifications for new notices, only after the organiser asked for them. */
export const useSystemNotifications = (
  notices: OrganiserNoticesState,
  onOpen: (matchId: string) => void,
) => {
  const isSupported = canUseSystemNotifications(window)
  const [permission, setPermission] = useState(() =>
    isSupported ? Notification.permission : 'denied',
  )
  const [isOptedIn, setIsOptedIn] = useState(readOptIn)
  const freshIds = notices.fresh.map((notice) => notice.id).join(' ')

  useEffect(() => {
    if (!isSupported || freshIds === '') {
      return
    }
    const byKey = new Map(notices.fresh.map((notice) => [notices.keyOf(notice.id), notice]))
    void announceOnce({
      ids: [...byKey.keys()],
      memory: notices.memory,
      locks: navigator.locks,
      isAttended: () => document.hasFocus(),
      show: (key) => {
        const notice = byKey.get(key)
        // Read at this moment: another tab may have switched them off.
        if (notice && readOptIn() && Notification.permission === 'granted') {
          showNotification(notice, onOpen)
        }
      },
    })
    // Only a change of the new notices is a reason to announce.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [freshIds, isSupported])

  const setOptIn = (isOn: boolean) => {
    storeOptIn(isOn)
    setIsOptedIn(isOn)
  }

  /** Browsers only ask for the permission in answer to a tap. */
  const enable = async () => {
    const answer = await Notification.requestPermission()
    setPermission(answer)
    setOptIn(answer === 'granted')
  }

  return {
    isSupported,
    isBlocked: permission === 'denied',
    isOn: isOptedIn && permission === 'granted',
    enable,
    disable: () => setOptIn(false),
  }
}

export type SystemNotifications = ReturnType<typeof useSystemNotifications>
