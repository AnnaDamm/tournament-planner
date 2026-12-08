/**
 * True while an input method (for example for Japanese) is converting text. Enter and Escape
 * then belong to the input method and must not trigger an action. Safari reports the Enter that
 * ends a composition with isComposing already false, but with keyCode 229.
 */
export const isImeComposing = (event: { nativeEvent: KeyboardEvent }) =>
  event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229
