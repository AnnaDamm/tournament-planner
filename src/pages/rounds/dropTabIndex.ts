/** While a participant is moved by keyboard, only valid drop targets are reachable by Tab. */
export const getDropTabIndex = (keyboardMoveActive: boolean, canDrop: boolean) => {
  if (!keyboardMoveActive) {
    return undefined
  }
  return canDrop ? 0 : -1
}
