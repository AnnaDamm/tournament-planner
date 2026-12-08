type Location = Pick<globalThis.Location, 'pathname' | 'search' | 'hash'>
type History = Pick<globalThis.History, 'replaceState' | 'state'>

/**
 * The pairing code of a scanned link. It leaves the address bar at once, so it is neither kept in
 * the browser history nor passed on with the address.
 */
export const takePairingToken = (location: Location, history: History) => {
  const token = new URLSearchParams(location.hash.slice(1)).get('pair')
  if (token === null) {
    return null
  }
  history.replaceState(history.state, '', `${location.pathname}${location.search}`)
  return token || null
}

/** Whether the address is the players' page of an app served under `baseUrl`. */
export const isPlayerPath = (pathname: string, baseUrl: string) =>
  pathname.replace(/\/$/, '') === `${baseUrl.replace(/\/$/, '')}/player`
