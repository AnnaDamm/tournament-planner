import { useEffect, useState } from 'react'
import type { PlayerView } from '../../live/playerView'
import { createAlertMemory, takeNewAlerts, titleWithBadge, vibrate } from './alertSignals'
import type { MatchProgress } from './matchTexts'
import { getPhoneAlerts } from './phoneAlerts'

type Input = {
  /** Null while no matches are shown. */
  view: PlayerView | null
  progressOf: (matchId: string) => MatchProgress
  tournamentName: string | undefined
  /** Unread messages of the organiser, which are signalled and counted like alerts. */
  messageIds: string[]
}

/** The alerts of the phone page, with vibration for new ones and the count in the tab title. */
export const usePhoneAlerts = (input: Input) => {
  const { view, progressOf, tournamentName, messageIds } = input
  const [memory] = useState(() => createAlertMemory(() => window.localStorage))
  const alerts = view ? getPhoneAlerts(view, progressOf) : []
  const alertKeys = alerts.map((alert) => alert.key)
  const messageKeys = messageIds.map((id) => `message/${id}`)
  const keys = JSON.stringify([...alertKeys, ...messageKeys])
  const hasView = view !== null
  const count = alerts.length + messageIds.length

  useEffect(() => {
    // Without matches nothing is known, so what was remembered has to stay.
    if (hasView && takeNewAlerts(memory, JSON.parse(keys) as string[])) {
      vibrate(navigator)
    }
  }, [memory, hasView, keys])

  useEffect(() => {
    const title = tournamentName ? `${tournamentName} — Tourny` : 'Tourny'
    document.title = titleWithBadge(title, count)
  }, [tournamentName, count])

  return alerts
}
