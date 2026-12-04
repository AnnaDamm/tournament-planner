import styles from './AppLayout.module.css'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import type { ReactNode } from 'react'

type Props = {
  label: string
  children: ReactNode
}

// Wraps a header icon control (button or link) with its hover/focus tooltip.
export function HeaderTooltip({ label, children }: Props) {
  return (
    <div className={classNames(sharedStyles, styles, 'header-tooltip')}>
      {children}
      <div className={classNames(sharedStyles, styles, 'tooltip-popover')} aria-hidden="true">
        {label}
      </div>
    </div>
  )
}
