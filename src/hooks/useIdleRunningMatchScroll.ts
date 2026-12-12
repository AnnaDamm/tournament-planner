import { useEffect } from 'react'

// Documented in the data and backups page: ten seconds without interaction.
const idleDelayMs = 10_000

const getScrollBehavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

/**
 * Viewer scrolling: an idle viewer is scrolled back to the running match (smoothly unless
 * reduced motion is requested).
 *
 * In the presenter view (`currentRoundFirst`) the current round is rendered first, so the page
 * jumps to the top on every mount (every view switch) and no idle scrolling happens, which
 * would otherwise push the round heading off screen.
 */
export function useIdleRunningMatchScroll(
  readOnly: boolean,
  matchId: string | undefined,
  currentRoundFirst = false,
) {
  useEffect(() => {
    if (readOnly && currentRoundFirst) {
      window.scrollTo({ top: 0, behavior: 'auto' })
    }
  }, [currentRoundFirst, readOnly])

  useEffect(() => {
    if (!readOnly || currentRoundFirst) {
      return
    }

    const scrollToRunningMatch = () => {
      if (!matchId) {
        return
      }
      const target = document.getElementById(`match-${matchId}`)
      if (!target) {
        return
      }
      const targetCenter = target.getBoundingClientRect().top + target.offsetHeight / 2
      window.scrollBy({
        top: targetCenter - window.innerHeight * 0.3,
        behavior: getScrollBehavior(),
      })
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
  }, [currentRoundFirst, matchId, readOnly])
}
