import { useCallback, useEffect, useState } from 'react'
import { listTournaments, subscribeToLibrary } from '../../storage'

/**
 * The saved tournaments. The library lives in localStorage, so the list is read again after every
 * change of it, in this tab and in other tabs (a rename of the open tournament is stored, and
 * announced, too). It is state that is replaced on purpose: a value read from storage while
 * rendering would not follow changes the component cannot see.
 */
export function useLibraryList() {
  const [library, setLibrary] = useState(listTournaments)
  const refreshLibrary = useCallback(() => setLibrary(listTournaments()), [])

  useEffect(() => subscribeToLibrary(refreshLibrary), [refreshLibrary])

  return { library, refreshLibrary }
}
