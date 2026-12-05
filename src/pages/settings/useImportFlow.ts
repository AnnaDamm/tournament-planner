import { useCallback, useState } from 'react'
import { tf, t } from '../../i18n'
import type { TournamentSnapshot } from '../../tournamentTypes'
import type { ImportChoice } from './ImportConfirmDialog'

type ImportHandlers = {
  parseImport: (file: File) => Promise<TournamentSnapshot | null>
  importAsNew: (snapshot: TournamentSnapshot) => string | null
  openTournament: (id: string) => boolean
  replaceCurrent: (snapshot: TournamentSnapshot) => void
}

/** Parses a chosen file, then waits for the organiser's choice before touching any tournament. */
export function useImportFlow({
  parseImport,
  importAsNew,
  openTournament,
  replaceCurrent,
}: ImportHandlers) {
  const [pending, setPending] = useState<TournamentSnapshot | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [importedId, setImportedId] = useState<string | null>(null)

  const chooseFile = async (file: File | undefined) => {
    if (!file) {
      return
    }
    setNotice('')
    setImportedId(null)
    const snapshot = await parseImport(file)
    setError(snapshot ? '' : t('importError'))
    setPending(snapshot)
  }

  const choose = (choice: ImportChoice) => {
    if (!pending) {
      return
    }
    if (choice === 'replace') {
      replaceCurrent(pending)
      setNotice(tf('importReplaced', { name: pending.tournamentName }))
      return
    }
    const id = importAsNew(pending)
    if (!id) {
      setError(t('libraryImportStorageError'))
      return
    }
    setImportedId(id)
    setNotice(tf('libraryCreated', { name: pending.tournamentName }))
  }

  const openImported = () => {
    if (importedId) {
      openTournament(importedId)
    }
  }

  const cancel = useCallback(() => setPending(null), [])

  return {
    pending,
    error,
    notice,
    canOpenImported: importedId !== null,
    chooseFile,
    choose,
    openImported,
    cancel,
  }
}
