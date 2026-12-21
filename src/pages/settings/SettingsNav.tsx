import styles from './SettingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import type { MouseEvent } from 'react'
import { t, type MessageKey } from '../../i18n'
import { settingsCardAnchor } from './sections/SettingsCard'

export type SettingsNavEntry = { id: string; titleKey: MessageKey }

/** Moves the focus to the heading of the card, which also scrolls it into view. */
const goToCard = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
  // A plain link would add a history entry, which the back button of the page would then undo.
  event.preventDefault()
  const heading = document.getElementById(settingsCardAnchor(id))?.querySelector('h2')
  heading?.focus()
}

/** Anchor links to the cards: a sticky column on wide screens, a row of links on narrow ones. */
export function SettingsNav({ entries }: { entries: SettingsNavEntry[] }) {
  return (
    <nav
      className={classNames(sharedStyles, styles, 'settings-nav')}
      aria-label={t('settingsSectionsNav')}
    >
      <ul>
        {entries.map(({ id, titleKey }) => (
          <li key={id}>
            <a href={`#${settingsCardAnchor(id)}`} onClick={(event) => goToCard(event, id)}>
              {t(titleKey)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
