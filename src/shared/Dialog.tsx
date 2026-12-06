import styles from './Dialog.module.css'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { type ReactNode, type RefObject } from 'react'
import { lightDismissProps, useBackdropClickFallback } from './lightDismiss'

type Props = {
  dialogRef: RefObject<HTMLDialogElement | null>
  children: ReactNode
  labelledBy: string
  describedBy?: string
  className?: string
}

export function Dialog({ dialogRef, children, labelledBy, describedBy, className }: Props) {
  useBackdropClickFallback(dialogRef, () => dialogRef.current?.close())

  return (
    <dialog
      ref={dialogRef}
      className={classNames(sharedStyles, styles, 'dialog', className)}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      {...lightDismissProps}
    >
      {children}
    </dialog>
  )
}
