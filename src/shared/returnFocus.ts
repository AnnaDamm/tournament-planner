/** The part of an element that is needed to give it the focus again. */
export type FocusTarget = { isConnected: boolean; id: string; focus: () => void }

type LookUp = (id: string) => FocusTarget | null

const lookUpInDocument: LookUp = (id) => document.getElementById(id)

/**
 * Gives the focus back to the control that opened a dialog whose page the router removed (a
 * dialog that is removed while open does not return the focus by itself). The control may have
 * been replaced by a new element with the same id, for example a button of a list.
 */
export const returnFocusTo = (opener: FocusTarget | null, lookUp: LookUp = lookUpInDocument) => {
  if (!opener) {
    return
  }
  const target = opener.isConnected || opener.id === '' ? opener : lookUp(opener.id)
  if (target?.isConnected) {
    target.focus()
  }
}
