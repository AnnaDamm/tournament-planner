import { useEffect, useRef, useState } from 'react'
import {
  getCountdownThreshold,
  getThresholdToAnnounce,
  type CountdownThreshold,
} from '../../domain/schedule/roundCountdown'

const MS_PER_SECOND = 1000

/**
 * The current time, refreshed on every whole second while the countdown is active, or null
 * while it is not (so a countdown that starts later never shows a stale time). Ticks follow
 * the second boundaries instead of a drifting interval.
 */
export const useNow = (active: boolean) => {
  const [now, setNow] = useState<number | null>(() => (active ? Date.now() : null))
  useEffect(() => {
    if (!active) {
      return
    }
    let timer = 0
    const tick = () => {
      const current = Date.now()
      setNow(current)
      timer = window.setTimeout(tick, MS_PER_SECOND - (current % MS_PER_SECOND))
    }
    // The first tick is immediate and replaces the time from before the activation.
    timer = window.setTimeout(tick, 0)
    return () => {
      window.clearTimeout(timer)
      setNow(null)
    }
  }, [active])
  return active ? now : null
}

/**
 * The threshold to announce in a polite live region: only the moment a stricter one is reached
 * while the countdown is shown. The first value of a countdown, even when it is already past a
 * threshold, and a time extension stay silent.
 */
export const useAnnouncedThreshold = (remainingMs: number | null) => {
  const hasTime = remainingMs !== null
  const threshold = hasTime ? getCountdownThreshold(remainingMs) : null
  // undefined: no countdown yet, the next value only initialises.
  const previousRef = useRef<CountdownThreshold | null | undefined>(undefined)
  const [announced, setAnnounced] = useState<CountdownThreshold | null>(null)
  useEffect(() => {
    if (!hasTime) {
      previousRef.current = undefined
      setAnnounced(null)
      return
    }
    const previous = previousRef.current
    previousRef.current = threshold
    setAnnounced(previous === undefined ? null : getThresholdToAnnounce(previous, threshold))
  }, [hasTime, threshold])
  return announced
}
