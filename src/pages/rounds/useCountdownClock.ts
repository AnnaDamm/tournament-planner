import { useEffect, useRef, useState } from 'react'
import {
  getCountdownThreshold,
  getThresholdToAnnounce,
  type CountdownThreshold,
} from '../../domain/schedule/roundCountdown'

/** The current time, refreshed every second while the countdown is shown. */
export const useNow = (active: boolean) => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) {
      return
    }
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [active])
  return now
}

/**
 * The threshold to announce in a polite live region: only the moment a stricter one is reached
 * while the page is open. A countdown that is already past a threshold when it appears, and a
 * time extension, stay silent.
 */
export const useAnnouncedThreshold = (remainingMs: number | null) => {
  const threshold = remainingMs === null ? null : getCountdownThreshold(remainingMs)
  const previousRef = useRef(threshold)
  const [announced, setAnnounced] = useState<CountdownThreshold | null>(null)
  useEffect(() => {
    const next = getThresholdToAnnounce(previousRef.current, threshold)
    previousRef.current = threshold
    setAnnounced(next)
  }, [threshold])
  return announced
}
