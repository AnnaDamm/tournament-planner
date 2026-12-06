import { useEffect, type RefObject } from 'react'

/**
 * Browsers with `closedby` close a modal dialog on a click outside of it by themselves, after
 * firing the cancel event. Only older browsers need the click listener below.
 */
const supportsClosedBy = () => 'closedBy' in HTMLDialogElement.prototype

/** Spread onto a modal `<dialog>` that closes when the backdrop is clicked. */
export const lightDismissProps = { closedby: 'any' } as Record<string, string>

/**
 * Fallback for browsers without `closedby`: calls `onBackdropClick` when the backdrop of the
 * dialog is clicked. Does nothing where `closedby="any"` already handles the click.
 */
export function useBackdropClickFallback(
  dialogRef: RefObject<HTMLDialogElement | null>,
  onBackdropClick: () => void,
) {
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || supportsClosedBy()) {
      return
    }
    const handleClick = (event: MouseEvent) => {
      if (event.target === dialog) {
        onBackdropClick()
      }
    }
    dialog.addEventListener('click', handleClick)
    return () => dialog.removeEventListener('click', handleClick)
  }, [dialogRef, onBackdropClick])
}
