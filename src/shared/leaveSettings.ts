import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** The settings of the open tournament or of one that is only stored in the library. */
export const isSettingsPath = (pathname: string) =>
  pathname === '/settings' || /^\/tournaments\/[^/]+\/settings$/.test(pathname)

// Set when the page is left on purpose (Cancel, Save, Back); the page then returns the focus to
// the control that opened it. Leaving through the navigation keeps the focus where the user went.
let leavingOnPurpose = false

/** Reads and clears the flag; called by the settings page when it is removed. */
export const takeLeavingOnPurpose = () => {
  const wasOnPurpose = leavingOnPurpose
  leavingOnPurpose = false
  return wasOnPurpose
}

/**
 * Leaves the settings page: back to the page before, or, for a page opened directly (bookmark,
 * shared link) that has no earlier app page, to the table or the library.
 */
export function useLeaveSettings() {
  const navigate = useNavigate()
  const location = useLocation()
  const { key, pathname, search, hash } = location
  return useCallback(() => {
    leavingOnPurpose = true
    if (key !== 'default') {
      navigate(-1)
      return
    }
    const parent = pathname === '/settings' ? '/table' : '/tournaments'
    navigate({ pathname: parent, search, hash }, { replace: true })
  }, [navigate, key, pathname, search, hash])
}
