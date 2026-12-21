import styles from './SettingsCard.module.css'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import type { ReactNode } from 'react'

type Props = { id: string; title: string; children: ReactNode }

/** The id that the section navigation links to. */
export const settingsCardAnchor = (id: string) => `settings-section-${id}`

/** One card of the settings page: a landmark region named by its own heading. */
export function SettingsCard({ id, title, children }: Props) {
  const titleId = `${id}-title`
  return (
    <section
      id={settingsCardAnchor(id)}
      className={classNames(sharedStyles, styles, 'settings-section-card')}
      aria-labelledby={titleId}
    >
      <h2 id={titleId} tabIndex={-1}>
        {title}
      </h2>
      {children}
    </section>
  )
}
