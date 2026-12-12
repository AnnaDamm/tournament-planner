// Switching or deleting the open tournament remounts the whole app, so a notice about it has to
// outlive the page that announces it. It lives here, outside of any component.
let pendingNotice: string | null = null

/** Keeps the notice for the page that is mounted after the next remount. */
export const rememberNoticeForRemount = (message: string) => {
  pendingNotice = message
}

/** Returns the remembered notice once; null when there is none. */
export const takeRememberedNotice = () => {
  const message = pendingNotice
  pendingNotice = null
  return message
}
