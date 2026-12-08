import { useEffect, useState } from 'react'
import { runPlayerConnection, type ConnectionState } from '../../live/playerConnection'
import { waitForRetry } from '../../live/waitForRetry'
import type { PhoneServices } from './phoneServices'

type Options = {
  /** While a code is redeemed the old key would only be reported as replaced. */
  isPaused: boolean
  /** The connection starts over whenever this changes. */
  revision: string
}

export const usePhoneConnection = (services: PhoneServices, { isPaused, revision }: Options) => {
  const [state, setState] = useState<ConnectionState>(() => ({
    registration: services.store.list()[0] ?? null,
    status: 'connecting',
    ended: null,
    view: null,
    isViewFresh: false,
  }))

  useEffect(() => {
    if (isPaused) {
      return
    }
    const controller = new AbortController()
    void runPlayerConnection({
      ...services,
      signal: controller.signal,
      onChange: setState,
      wait: waitForRetry,
      onRevoked: ({ tournamentId }) => services.sender.forget(tournamentId),
    })
    return () => controller.abort()
  }, [services, isPaused, revision])

  return state
}
