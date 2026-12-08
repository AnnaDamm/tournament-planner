import { useLayoutEffect, useRef, type RefObject } from 'react'

/** Calls `onGone` when the element disappears while it has the focus. */
export const useFocusFallback = (elementRef: RefObject<HTMLElement | null>, onGone: () => void) => {
  const goneRef = useRef(onGone)
  useLayoutEffect(() => {
    goneRef.current = onGone
  })
  useLayoutEffect(() => {
    const element = elementRef.current
    return () => {
      if (element?.contains(document.activeElement)) {
        goneRef.current()
      }
    }
  }, [elementRef])
}
