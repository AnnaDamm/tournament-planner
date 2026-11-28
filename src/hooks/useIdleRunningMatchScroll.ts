import { useEffect, useRef } from 'react'

const idleDelayMs = 5_000

const getScrollBehavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

/**
 * Viewer/presenter scrolling. Once per mount (so every view switch) the page jumps to the
 * current round without animation; afterwards an idle viewer is scrolled back to the running
 * match (smoothly unless reduced motion is requested). In the presenter view the current round
 * is rendered first, so the initial jump goes to the top of the page.
 */
export function useIdleRunningMatchScroll(
  readOnly: boolean,
  matchId: string | undefined,
  currentRoundFirst = false,
) {
  const initialScrollDone = useRef(false)

  useEffect(() => {
    if (!readOnly || initialScrollDone.current) return
    if (currentRoundFirst) {
      initialScrollDone.current = true
      window.scrollTo({ top: 0, behavior: 'auto' })
      return
    }
    if (!matchId) return
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(`match-${matchId}`)
      if (!target) return
      initialScrollDone.current = true
      window.scrollBy({ top: getTargetOffset(target), behavior: 'auto' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [currentRoundFirst, matchId, readOnly])

  useEffect(() => {
    if (!readOnly) return

    const scrollToRunningMatch = () => {
      if (!matchId) return
      const target = document.getElementById(`match-${matchId}`)
      if (!target) return
      window.scrollBy({ top: getTargetOffset(target), behavior: getScrollBehavior() })
    }
    let idleTimer = window.setTimeout(scrollToRunningMatch, idleDelayMs)
    const resetIdleTimer = () => {
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(scrollToRunningMatch, idleDelayMs)
    }
    window.addEventListener('pointerdown', resetIdleTimer)
    window.addEventListener('pointermove', resetIdleTimer)
    window.addEventListener('keydown', resetIdleTimer)
    window.addEventListener('touchstart', resetIdleTimer)
    window.addEventListener('wheel', resetIdleTimer)
    return () => {
      window.clearTimeout(idleTimer)
      window.removeEventListener('pointerdown', resetIdleTimer)
      window.removeEventListener('pointermove', resetIdleTimer)
      window.removeEventListener('keydown', resetIdleTimer)
      window.removeEventListener('touchstart', resetIdleTimer)
      window.removeEventListener('wheel', resetIdleTimer)
    }
  }, [matchId, readOnly])
}

const getTargetOffset = (target: HTMLElement) =>
  target.getBoundingClientRect().top + target.offsetHeight / 2 - window.innerHeight * 0.3
