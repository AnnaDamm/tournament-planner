import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { CheckInBar } from './CheckInBar'
import { SeedingLockedNote } from './SeedingLockedNote'
import { t } from '../../i18n'

type Props = {
  participantLabel: string
  count: number
  showLockedNote: boolean
  /** Organisers only: viewers cannot check anyone in. */
  showCheckIn: boolean
  hasDuplicateNames: boolean
}

/** The participants heading with the count, the locked-seeding note and the duplicate warning. */
export function ParticipantsHeader({
  participantLabel,
  count,
  showLockedNote,
  showCheckIn,
  hasDuplicateNames,
}: Props) {
  return (
    <>
      <div className={classNames(sharedStyles, styles, 'section-head ranking-participants-head')}>
        <h2>{participantLabel === t('teams') ? t('allTeams') : t('all')}</h2>
        <span>
          {count} {t('registered')}
        </span>
      </div>
      {showLockedNote && <SeedingLockedNote />}
      {showCheckIn && <CheckInBar />}
      {hasDuplicateNames && (
        <p className={classNames(sharedStyles, styles, 'duplicate-warning')} role="alert">
          {t('duplicateWarning')}
        </p>
      )}
    </>
  )
}
