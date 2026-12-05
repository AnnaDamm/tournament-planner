import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { applySettingsToSnapshot } from '../../tournamentCommands'
import {
  getStoredSnapshot,
  listTournaments,
  subscribeToLibrary,
  updateStoredTournament,
} from '../../storage'
import { downloadTournament } from '../../tournamentExport'
import type { TournamentSettings } from '../../tournamentTypes'
import { SettingsPage } from './SettingsPage'

const readLibraryEntry = (id: string) => ({
  snapshot: getStoredSnapshot(id),
  isOpenTournament: listTournaments().activeId === id,
})

export function StoredSettings({ id }: { id: string }) {
  const [entry, setEntry] = useState(() => readLibraryEntry(id))
  useEffect(() => subscribeToLibrary(() => setEntry(readLibraryEntry(id))), [id])

  const save = useCallback(
    (settings: TournamentSettings) => {
      const current = readLibraryEntry(id)
      if (current.isOpenTournament || !current.snapshot) {
        // Another tab opened it meanwhile: its tab owns the data now, so nothing is written here.
        setEntry(current)
        return false
      }
      return updateStoredTournament(id, applySettingsToSnapshot(current.snapshot, settings))
    },
    [id],
  )

  const { snapshot, isOpenTournament } = entry
  if (isOpenTournament) {
    return <Navigate to="/settings" replace />
  }
  if (!snapshot) {
    return <Navigate to="/tournaments" replace />
  }
  return (
    <SettingsPage
      onExport={() => downloadTournament(snapshot)}
      stored={{ snapshot, onSave: save }}
    />
  )
}
