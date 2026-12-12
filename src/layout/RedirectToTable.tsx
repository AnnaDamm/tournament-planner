import { Navigate, useLocation } from 'react-router-dom'

/**
 * Sends the page to the table and keeps the query and the hash of the address. The read-only,
 * large view and rotation modes live in the query (`?readonly=1&focus=1&rotate=1`), so an
 * address without a page, such as the root of a display URL, must not lose them.
 */
export function RedirectToTable() {
  const { search, hash } = useLocation()
  return <Navigate to={{ pathname: '/table', search, hash }} replace />
}
