import { useLayoutEffect, useRef, type RefObject } from 'react'

/** Calls `onGone` when the focus is inside an element that is about to disappear. */
export const handOnFocus = (
  element: Pick<Node, 'contains'> | null,
  focused: Node | null,
  onGone: () => void,
) => {
  if (element?.contains(focused)) {
    onGone()
  }
}

/** Calls `onGone` when the element disappears while it has the focus. */
export const useFocusFallback = (elementRef: RefObject<HTMLElement | null>, onGone: () => void) => {
  const goneRef = useRef(onGone)
  useLayoutEffect(() => {
    goneRef.current = onGone
  })
  useLayoutEffect(() => {
    const element = elementRef.current
    return () => handOnFocus(element, document.activeElement, () => goneRef.current())
  }, [elementRef])
}
