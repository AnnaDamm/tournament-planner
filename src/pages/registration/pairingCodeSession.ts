import type { OrganiserApi, PairingTarget } from '../../live/organiserApi'

type Api = Pick<OrganiserApi, 'createPairingCode' | 'cancelPairingCode'>

/** The codes of one dialog: once it is closed, none of them stays usable. */
export const createPairingCodeSession = (api: Api, target: PairingTarget) => {
  let isClosed = false
  // Without the host there is no code left to cancel.
  const cancel = () => {
    api.cancelPairingCode(target).catch(() => undefined)
  }
  return {
    open: () => {
      isClosed = false
    },
    request: async () => {
      const code = await api.createPairingCode(target)
      // The dialog closed while the host was still making the code.
      if (isClosed) {
        cancel()
      }
      return code
    },
    close: () => {
      isClosed = true
      cancel()
    },
  }
}
