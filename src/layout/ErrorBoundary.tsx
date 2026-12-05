import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useTournament } from '../context/TournamentContext'
import { useAppStore } from '../storeHooks'
import { downloadTournament } from '../tournamentExport'
import { CatchingBoundary } from './CatchingBoundary'

/** Shows a recovery screen instead of a blank page when rendering fails below it. */
export function ErrorBoundary({ children }: { children: ReactNode }) {
  const store = useAppStore()
  const { readOnly } = useTournament()
  const { pathname } = useLocation()
  return (
    <CatchingBoundary
      resetKey={pathname}
      canOpenLibrary={!readOnly}
      onExport={() => downloadTournament(store.getState().tournament)}
    >
      {children}
    </CatchingBoundary>
  )
}
