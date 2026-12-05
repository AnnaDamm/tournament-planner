import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'

/** Explains why the add button is disabled (referenced by its aria-describedby). */
export function SeedingLockedNote({ visible }: { visible: boolean }) {
  if (!visible) {
    return null
  }
  return (
    <p id="seeding-locked-note" className={classNames(sharedStyles, styles, 'setting-status')}>
      {t('seedingLocked')}
    </p>
  )
}
