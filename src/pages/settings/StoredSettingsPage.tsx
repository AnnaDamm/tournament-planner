import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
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

/** The settings of a tournament from the library, without making it the open tournament. */
export function StoredSettingsPage() {
  const { id = '' } = useParams()
  const [version, setVersion] = useState(0)
  useEffect(() => subscribeToLibrary(() => setVersion((value) => value + 1)), [])
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const snapshot = useMemo(() => getStoredSnapshot(id), [id, version])
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const isOpenTournament = useMemo(() => listTournaments().activeId === id, [id, version])

  const save = useCallback(
    (settings: TournamentSettings) => {
      // Read again: another tab may have changed the tournament since this page was opened.
      const current = getStoredSnapshot(id)
      return current
        ? updateStoredTournament(id, applySettingsToSnapshot(current, settings))
        : false
    },
    [id],
  )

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
