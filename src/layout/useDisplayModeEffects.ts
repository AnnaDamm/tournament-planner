import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

// Documented: the cursor hides after five seconds without a pointer move in full screen.
const cursorIdleDelayMs = 5_000

// Syncs fullscreen/focus-mode classes on <html>, the idle cursor hiding and the scroll state.
export function useDisplayModeEffects(readonlyFocusMode: boolean) {
  const fullscreenIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    const cursorHiddenClass = 'fullscreen-cursor-hidden'
    const headerOverlayActiveClass = 'header-overlay-active'
    const focusModeActiveClass = 'focus-mode-active'
    const topMenuScrolledClass = 'top-menu-scrolled'
    const fullscreenHeaderVisibleClass = 'fullscreen-header-visible'
    const fullscreenHeader = document.querySelector<HTMLElement>('header')
    const isFullscreenMode = () => {
      const screenSize = window.screen
      return (
        Boolean(document.fullscreenElement) ||
        Boolean(
          screenSize &&
          window.innerWidth === screenSize.width &&
          window.innerHeight === screenSize.height,
        )
      )
    }
    const clearIdleTimer = () => {
      if (fullscreenIdleTimerRef.current) {
        clearTimeout(fullscreenIdleTimerRef.current)
      }
      fullscreenIdleTimerRef.current = null
    }
    const setCursorHidden = (hidden: boolean) =>
      document.documentElement.classList.toggle(cursorHiddenClass, hidden)
    const setHeaderVisible = (visible: boolean) =>
      document.documentElement.classList.toggle(fullscreenHeaderVisibleClass, visible)
    const scheduleCursorHide = () => {
      clearIdleTimer()
      if (!isFullscreenMode()) {
        return
      }
      fullscreenIdleTimerRef.current = setTimeout(() => setCursorHidden(true), cursorIdleDelayMs)
    }
    const handleDisplayModeChange = () => {
      clearIdleTimer()
      const isFullscreen = isFullscreenMode()
      const isHeaderOverlayActive = readonlyFocusMode || isFullscreen
      document.documentElement.classList.toggle(headerOverlayActiveClass, isHeaderOverlayActive)
      document.documentElement.classList.toggle(focusModeActiveClass, readonlyFocusMode)
      setHeaderVisible(false)
      setCursorHidden(false)
      if (isFullscreen) {
        scheduleCursorHide()
      }
    }
    const handlePointerActivity = (event: PointerEvent) => {
      const isFullscreen = isFullscreenMode()
      if (isFullscreen) {
        setCursorHidden(false)
        scheduleCursorHide()
      }
      if (!isFullscreen) {
        return
      }
      const headerHeight = fullscreenHeader?.offsetHeight ?? 92
      if (event.clientY <= 100) {
        setHeaderVisible(true)
      } else if (event.clientY > headerHeight) {
        setHeaderVisible(false)
      }
    }
    const syncTopMenuScrollState = () =>
      document.documentElement.classList.toggle(topMenuScrolledClass, window.scrollY > 0)

    document.addEventListener('fullscreenchange', handleDisplayModeChange)
    window.addEventListener('resize', handleDisplayModeChange)
    window.addEventListener('pointermove', handlePointerActivity)
    window.addEventListener('scroll', syncTopMenuScrollState, { passive: true })
    handleDisplayModeChange()
    syncTopMenuScrollState()

    return () => {
      clearIdleTimer()
      document.documentElement.classList.remove(headerOverlayActiveClass)
      document.documentElement.classList.remove(focusModeActiveClass)
      document.documentElement.classList.remove(topMenuScrolledClass)
      setHeaderVisible(false)
      setCursorHidden(false)
      document.removeEventListener('fullscreenchange', handleDisplayModeChange)
      window.removeEventListener('resize', handleDisplayModeChange)
      window.removeEventListener('pointermove', handlePointerActivity)
      window.removeEventListener('scroll', syncTopMenuScrollState)
    }
  }, [readonlyFocusMode])
}

// Alternates between the table and rounds views every 30 seconds while rotation mode is on.
export function useViewRotation(readonlyRotationMode: boolean) {
  const navigate = useNavigate()
  const location = useLocation()
  useEffect(() => {
    if (!readonlyRotationMode) {
      return
    }
    const interval = window.setInterval(() => {
      const nextPath = location.pathname === '/rounds' ? '/table' : '/rounds'
      navigate({ pathname: nextPath, search: location.search, hash: location.hash })
    }, 30_000)
    return () => window.clearInterval(interval)
  }, [location.hash, location.pathname, location.search, navigate, readonlyRotationMode])
}
