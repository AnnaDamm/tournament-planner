import { useParams } from 'react-router-dom'
import { StoredSettings } from './StoredSettings'

/** The settings of a tournament from the library, without making it the open tournament. */
export function StoredSettingsPage() {
  const { id = '' } = useParams()
  // Keyed, so another tournament in the address starts with its own state.
  return <StoredSettings key={id} id={id} />
}
