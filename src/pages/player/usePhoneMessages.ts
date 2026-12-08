import { useEffect, useState } from 'react'
import { createReadMemory, getPendingReceipts, getUnreadMessages } from '../../live/messageReceipts'
import type { PlayerRegistration } from '../../live/playerSession'
import type { PlayerView } from '../../live/playerView'
import type { PhoneServices } from './phoneServices'

/** How long a phone waits before it confirms again what the organiser has not noted. */
const resendDelayMs = 15_000

type Input = {
  services: PhoneServices
  registration: PlayerRegistration | null
  /** Null while no matches are shown. */
  view: PlayerView | null
}

/** The unread messages of the organiser, and the receipts for them. */
export const usePhoneMessages = ({ services, registration, view }: Input) => {
  const [memory] = useState(() => createReadMemory(() => window.localStorage))
  const [readIds, setReadIds] = useState(() => memory.list())
  const messages = view?.messages ?? []
  const pending = JSON.stringify(getPendingReceipts(messages, readIds))

  // Another tab of this phone may mark a message as read.
  useEffect(() => {
    const refresh = () => setReadIds(memory.list())
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [memory])

  useEffect(() => {
    const receipts = JSON.parse(pending) as ReturnType<typeof getPendingReceipts>
    if (!registration || receipts.length === 0) {
      return
    }
    const sendAll = async () => {
      for (const receipt of receipts) {
        // One after the other: without a connection the rest would fail as well.
        if (!(await services.api.sendReceipt(registration, receipt))) {
          return
        }
      }
    }
    void sendAll()
    const timer = window.setInterval(() => void sendAll(), resendDelayMs)
    return () => window.clearInterval(timer)
    // The registration object is renewed with every state; its device is what matters.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [services, registration?.deviceId, pending])

  const markRead = (messageId: string) => {
    memory.add(messageId)
    setReadIds(memory.list())
  }

  return { unread: getUnreadMessages(messages, readIds), markRead }
}
