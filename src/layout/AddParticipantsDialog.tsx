import styles from './AppDialogs.module.css'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { useMemo, useState, type ChangeEvent } from 'react'
import { UserPlus, X } from 'lucide-react'
import { Dialog } from '../shared/Dialog'
import { CsvImportPreview } from './CsvImportPreview'
import { t } from '../i18n'
import { addParticipantEntries } from '../tournamentCommands'
import { useAppDispatch, useAppSelector } from '../storeHooks'
import { useTournamentDialogRefs, useTournamentDraft } from '../context/TournamentContext'
import {
  selectCanAddParticipants,
  selectIsWaitingForTeamDraw,
  selectParticipantsAreTeams,
  selectPlayers,
} from '../tournamentSelectors'
import { decodeCsvBytes } from '../domain/csv/csv'
import { parseNameLines, parseParticipantCsv } from '../domain/csv/participantImport'
import { isImeComposing } from '../shared/ime'

/** The dialog that adds participants from lines of names or from CSV text or a CSV file. */
export function AddParticipantsDialog() {
  const dispatch = useAppDispatch()
  const participantsAreTeams = useAppSelector(selectParticipantsAreTeams)
  const waitingForTeamDraw = useAppSelector(selectIsWaitingForTeamDraw)
  const canAdd = useAppSelector(selectCanAddParticipants)
  const players = useAppSelector(selectPlayers)
  const { bulkRef, bulkInputRef } = useTournamentDialogRefs()
  const { draft, setDraft } = useTournamentDraft()
  const [readAsCsv, setReadAsCsv] = useState(false)
  const [fileFailed, setFileFailed] = useState(false)
  const preview = useMemo(() => (readAsCsv ? parseParticipantCsv(draft) : null), [readAsCsv, draft])
  const existingNames = useMemo(() => players.map((player) => player.name), [players])
  const entries = preview ? preview.entries : parseNameLines(draft)

  const onAdd = () => {
    if (!canAdd) {
      return
    }
    dispatch(addParticipantEntries(entries))
    setDraft('')
    setReadAsCsv(false)
    bulkRef.current?.close()
  }
  const onFileChosen = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target
    const file = input.files?.[0]
    if (!file) {
      return
    }
    try {
      setDraft(decodeCsvBytes(await file.arrayBuffer()))
      setReadAsCsv(true)
      setFileFailed(false)
    } catch {
      setFileFailed(true)
    }
    // Choosing the same file again must trigger another change event.
    input.value = ''
  }
  return (
    <Dialog
      dialogRef={bulkRef}
      labelledBy="add-participants-title"
      describedBy="add-participants-help"
    >
      <div className={classNames(sharedStyles, styles, 'dialog-head')}>
        <div>
          <h2 id="add-participants-title">{participantsAreTeams ? t('addTeam') : t('add')}</h2>
          <p id="add-participants-help">{t('onePerLine')}</p>
        </div>
        <button
          className={classNames(sharedStyles, styles, 'icon-btn')}
          type="button"
          aria-label={t('close')}
          title={t('close')}
          onClick={() => bulkRef.current?.close()}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {!canAdd && <output id="add-participants-locked">{t('seedingLocked')}</output>}
      <textarea
        ref={bulkInputRef}
        aria-label={participantsAreTeams ? t('teamNames') : t('playerNames')}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (isImeComposing(event)) {
            return
          }
          if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault()
            onAdd()
          }
        }}
        placeholder={'North Stars\nRiver Club\n...'}
      />
      <div className={classNames(sharedStyles, styles, 'csv-tools')}>
        <label htmlFor="csv-import-file">
          {t('csvImportFile')}
          <input
            id="csv-import-file"
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
            disabled={!canAdd}
            aria-describedby={
              canAdd ? 'csv-import-file-help' : 'csv-import-file-help add-participants-locked'
            }
            onChange={onFileChosen}
          />
        </label>
        <p id="csv-import-file-help">{t('csvImportFileHelp')}</p>
        <label htmlFor="csv-read-as-csv">
          <input
            id="csv-read-as-csv"
            type="checkbox"
            checked={readAsCsv}
            aria-describedby="csv-read-as-csv-help"
            onChange={(event) => setReadAsCsv(event.target.checked)}
          />
          {t('csvReadAsCsv')}
        </label>
        <p id="csv-read-as-csv-help">{t('csvReadAsCsvHelp')}</p>
        {fileFailed && <p role="alert">{t('csvFileError')}</p>}
      </div>
      <CsvImportPreview
        preview={preview}
        existingNames={existingNames}
        participantsAreTeams={participantsAreTeams}
        waitingForTeamDraw={waitingForTeamDraw}
      />
      <div className={classNames(sharedStyles, styles, 'dialog-actions')}>
        <button
          className={classNames(sharedStyles, styles, 'button ghost')}
          type="button"
          title={t('cancel')}
          onClick={() => bulkRef.current?.close()}
        >
          {t('cancel')}
        </button>
        <button
          className={classNames(sharedStyles, styles, 'button primary')}
          type="button"
          onClick={onAdd}
          disabled={!canAdd}
          aria-describedby={canAdd ? undefined : 'add-participants-locked'}
          title={canAdd ? t('addButton') : t('seedingLocked')}
        >
          <UserPlus size={16} aria-hidden="true" /> {t('addButton')}
        </button>
      </div>
    </Dialog>
  )
}
