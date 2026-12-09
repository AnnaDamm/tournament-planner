import { useMemo, useState, type ReactNode } from 'react'
import { createOrganiserApi } from '../../live/organiserApi'
import type { LocalMasterConfig } from '../../liveSharing'
import { MessagingContext, type MessageRequest } from './MessagingContext'
import { PlayerMessageDialog } from './PlayerMessageDialog'

type Props = {
  session: LocalMasterConfig | null
  children: ReactNode
}

/** Offers the message dialog to everything below it. */
export function PlayerMessaging({ session, children }: Props) {
  const [request, setRequest] = useState<MessageRequest | null>(null)
  const api = useMemo(() => (session ? createOrganiserApi(session) : null), [session])
  const messaging = useMemo(() => (session ? { open: setRequest } : null), [session])

  return (
    <MessagingContext value={messaging}>
      {children}
      {api && request && (
        <PlayerMessageDialog api={api} request={request} onClose={() => setRequest(null)} />
      )}
    </MessagingContext>
  )
}
