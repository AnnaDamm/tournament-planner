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

/**
 * The tournament of a sign-up link (`#signup=<tournament id>`). It is no secret, so it stays in
 * the address bar and a reload shows the sign-up page again.
 */
export const readSignupTarget = (location: Pick<globalThis.Location, 'hash'>) => {
  // URLSearchParams decodes the id.
  const target = new URLSearchParams(location.hash.slice(1)).get('signup')
  return target || null
}

/** Removes the sign-up link from the address once it has been used. */
export const forgetSignupTarget = (location: Location, history: History) => {
  history.replaceState(history.state, '', `${location.pathname}${location.search}`)
}

/** Whether the address is the players' page of an app served under `baseUrl`. */
export const isPlayerPath = (pathname: string, baseUrl: string) =>
  pathname.replace(/\/$/, '') === `${baseUrl.replace(/\/$/, '')}/player`
