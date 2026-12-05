import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'
import { useAppSelector } from '../../storeHooks'
import { selectCanAddParticipants, selectIsSeedingRandom } from '../../tournamentSelectors'

/** Explains why adding is blocked (referenced by the add button) or why the order does not matter. */
export function SeedingLockedNote() {
  const canAdd = useAppSelector(selectCanAddParticipants)
  const isRandom = useAppSelector(selectIsSeedingRandom)
  if (!canAdd) {
    return (
      <p id="seeding-locked-note" className={classNames(sharedStyles, styles, 'setting-status')}>
        {t('seedingLocked')}
      </p>
    )
  }
  if (isRandom) {
    return (
      <p className={classNames(sharedStyles, styles, 'setting-status')}>{t('seedingRandom')}</p>
    )
  }
  return null
}
