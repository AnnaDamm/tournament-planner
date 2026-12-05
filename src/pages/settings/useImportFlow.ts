import { useState } from 'react'
import { tf, t } from '../../i18n'
import type { TournamentSnapshot } from '../../tournamentTypes'
import type { ImportChoice } from './ImportConfirmDialog'

type ImportHandlers = {
  parseImport: (file: File) => Promise<TournamentSnapshot | null>
  importAsNew: (snapshot: TournamentSnapshot) => boolean
  replaceCurrent: (snapshot: TournamentSnapshot) => void
}

/** Parses a chosen file, then waits for the organiser's choice before touching any tournament. */
export function useImportFlow({ parseImport, importAsNew, replaceCurrent }: ImportHandlers) {
  const [pending, setPending] = useState<TournamentSnapshot | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const chooseFile = async (file: File | undefined) => {
    if (!file) {
      return
    }
    setNotice('')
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
    if (importAsNew(pending)) {
      setNotice(tf('libraryCreated', { name: pending.tournamentName }))
    } else {
      setError(t('libraryImportStorageError'))
    }
  }

  return { pending, error, notice, chooseFile, choose, cancel: () => setPending(null) }
}
