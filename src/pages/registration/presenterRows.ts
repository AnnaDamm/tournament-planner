import { t, tf } from '../../i18n'
import type { RegistrationRowData } from './registrationRows'

const isWaiting = (row: RegistrationRowData) => !row.isWithdrawn && row.status.kind !== 'registered'

/**
 * The next participant without a phone, looking after the current one first and then from the
 * top. Withdrawn participants are skipped. Null when nobody else is left.
 */
export const getNextUnregisteredId = (rows: RegistrationRowData[], currentId: string | null) => {
  const currentIndex = rows.findIndex((row) => row.id === currentId)
  const following = rows.slice(currentIndex + 1)
  const preceding = rows.slice(0, Math.max(currentIndex, 0))
  const next = [...following, ...preceding].find(isWaiting)
  return next?.id ?? null
}

/** The text of one entry in the participant list of the presenter. */
export const describeParticipantOption = ({ name, isWithdrawn, status }: RegistrationRowData) => {
  if (isWithdrawn) {
    return tf('registrationPresenterOptionWithdrawn', { name })
  }
  if (status.kind === 'registered') {
    return `${name} – ${t('registrationPresenterOptionRegistered')}`
  }
  return name
}
