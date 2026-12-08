import { useState } from 'react'
import { describeStatusChanges, type RegistrationRowData } from './registrationRows'

const signatureOf = (rows: RegistrationRowData[]) =>
  JSON.stringify(rows.map(({ id, status }) => [id, status]))

/** The text of the live region: the latest registrations and revocations. */
export const useStatusAnnouncement = (rows: RegistrationRowData[]) => {
  const [seen, setSeen] = useState({ rows, message: '' })
  if (signatureOf(seen.rows) !== signatureOf(rows)) {
    // Adjusting state while rendering, so the change is compared exactly once.
    setSeen({ rows, message: describeStatusChanges(seen.rows, rows) })
  }
  return seen.message
}
