import { useCallback } from 'react'
import { AppDialogs } from './AppDialogs'
import { AppRoutes } from './AppRoutes'
import { useTournament, useTournamentDialogRefs } from '../context/TournamentContext'
import { PlayerMessaging } from '../shared/messaging/PlayerMessaging'
import { useAppStore } from '../storeHooks'
import { downloadTournament } from '../tournamentExport'
import { ErrorBoundary } from './ErrorBoundary'
import { SelfReportInbox } from './SelfReportInbox'
import { StorageWarning } from './StorageWarning'
import { UndoShortcut } from './UndoShortcut'
import { UndoToast } from './UndoToast'

type Props = {
  onKeyboardMoveActiveChange: (active: boolean) => void
}

export function AppContent({ onKeyboardMoveActiveChange }: Props) {
  const { localMaster, readOnly } = useTournament()
  const { bulkRef, bulkInputRef, confirmRef } = useTournamentDialogRefs()
  const onAdd = useCallback(() => {
    const dialog = bulkRef.current
    if (!dialog) {
      return
    }
    dialog.showModal()
    window.setTimeout(() => {
      if (dialog.open) {
        bulkInputRef.current?.focus()
      }
    }, 0)
  }, [bulkInputRef, bulkRef])
  const store = useAppStore()
  const exportTournament = useCallback(
    () => downloadTournament(store.getState().tournament),
    [store],
  )
  const onDeleteAll = useCallback(() => confirmRef.current?.showModal(), [confirmRef])

  return (
    <>
      {!readOnly && <StorageWarning onExport={exportTournament} />}
      <ErrorBoundary>
        <PlayerMessaging session={readOnly ? null : localMaster}>
          <AppRoutes
            localMaster={localMaster}
            readOnly={readOnly}
            onAdd={onAdd}
            onDeleteAll={onDeleteAll}
            onKeyboardMoveActiveChange={onKeyboardMoveActiveChange}
          />
        </PlayerMessaging>
      </ErrorBoundary>
      {!readOnly && <AppDialogs />}
      {!readOnly && <UndoToast />}
      {!readOnly && <UndoShortcut />}
      {!readOnly && localMaster && <SelfReportInbox session={localMaster} />}
    </>
  )
}
