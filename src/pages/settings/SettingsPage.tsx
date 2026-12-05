import styles from './SettingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { ArrowLeft, Download, Upload } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { t } from '../../i18n'
import type { TournamentSettings } from '../../tournamentTypes'
import { clampFormat } from '../../domain/format'
import { settingsSections } from './sections'
import { lockSportToStored, mergeSettingsDraft } from './mergeSettingsDraft'
import { saveTournamentSettings } from '../../tournamentCommands'
import { selectRounds, selectSportLock, selectTournamentSettings } from '../../tournamentSelectors'
import { useAppDispatch, useAppSelector } from '../../storeHooks'
import type { TournamentSnapshot } from '../../tournamentTypes'
import { ImportConfirmDialog } from './ImportConfirmDialog'
import { useImportFlow } from './useImportFlow'
import { isOwnCancel } from './isOwnCancel'

type Props = {
  onExport: () => void
  parseImport: (file: File) => Promise<TournamentSnapshot | null>
  /** Stores the snapshot as another tournament; returns its id, or null when it was not stored. */
  importAsNew: (snapshot: TournamentSnapshot) => string | null
  openTournament: (id: string) => boolean
  replaceCurrent: (snapshot: TournamentSnapshot) => void
  onDeleteAll: () => void
}

const sections = [...settingsSections].sort((first, second) => first.order - second.order)

// oxlint-disable-next-line eslint/max-lines-per-function
export function SettingsPage({
  onExport,
  parseImport,
  importAsNew,
  openTournament,
  replaceCurrent,
  onDeleteAll,
}: Props) {
  const dispatch = useAppDispatch()
  const settings = useAppSelector(selectTournamentSettings)
  const navigate = useNavigate()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const importInputRef = useRef<HTMLInputElement>(null)
  const rounds = useAppSelector(selectRounds)
  const sportLocked = useAppSelector(selectSportLock) !== 'unlocked'
  const [draft, setDraft] = useState<TournamentSettings>(settings)
  const [baseline, setBaseline] = useState<TournamentSettings>(settings)
  const [changedUnderneath, setChangedUnderneath] = useState(false)
  const started = rounds.some((round) => round.startedAt)
  // The lock can change without the settings changing, so the shown sport follows it.
  const shownDraft = lockSportToStored(draft, settings, sportLocked)
  const importFlow = useImportFlow({
    parseImport,
    importAsNew,
    openTournament,
    replaceCurrent,
  })

  if (settings !== baseline) {
    // Stored settings changed (import, another tab, scheduled start). Adjusting state
    // while rendering avoids a flash of stale values; unsaved edits are kept.
    const merged = mergeSettingsDraft(draft, baseline, settings, { sportLocked })
    setBaseline(settings)
    setDraft(merged.draft)
    if (merged.keptUserEdits) {
      setChangedUnderneath(true)
    }
  } else if (shownDraft !== draft) {
    // The lock appeared without a settings change: keep the stored sport in the draft itself,
    // so later scoring edits apply to what is shown and saved.
    setDraft(shownDraft)
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }
    if (!dialog.open) {
      dialog.showModal()
    }
    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target === dialog) {
        navigate(-1)
      }
    }
    dialog.addEventListener('click', handleBackdropClick)
    return () => {
      dialog.removeEventListener('click', handleBackdropClick)
      if (dialog.open) {
        dialog.close()
      }
    }
  }, [navigate])

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (!isOwnCancel(event)) {
      return
    }
    event.preventDefault()
    navigate(-1)
  }

  const handleSave = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    dispatch(
      saveTournamentSettings({
        ...shownDraft,
        tournamentName: shownDraft.tournamentName.trim() || 'Tourny',
        scoring: { ...shownDraft.scoring, format: clampFormat(shownDraft.scoring.format) },
        phases: shownDraft.phases.map((phase) =>
          phase.format ? { ...phase, format: clampFormat(phase.format) } : phase,
        ),
      }),
    )
    navigate(-1)
  }

  return (
    <dialog
      ref={dialogRef}
      className={classNames(sharedStyles, styles, 'settings-modal')}
      aria-labelledby="settings-title"
      onCancel={handleCancel}
    >
      <section className={classNames(sharedStyles, styles, 'settings-drawer')}>
        <div className={classNames(sharedStyles, styles, 'settings-drawer-head')}>
          <div>
            <h1 id="settings-title">{t('settings')}</h1>
          </div>
          <button
            className={classNames(sharedStyles, styles, 'icon-btn settings-drawer-close')}
            type="button"
            aria-label={t('back')}
            title={t('back')}
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
        </div>
        <form
          className={classNames(sharedStyles, styles, 'round-card settings-card')}
          onSubmit={handleSave}
        >
          {/* Always rendered so screen readers announce the text once it is filled in. */}
          <output className={classNames(sharedStyles, styles, 'setting-status')}>
            {changedUnderneath ? t('settingsChangedUnderneath') : ''}
          </output>
          {sections.map(({ id, Component }) => (
            <Component key={id} draft={shownDraft} setDraft={setDraft} started={started} />
          ))}
          <div className={classNames(sharedStyles, styles, 'dialog-actions settings-form-actions')}>
            <button
              className={classNames(sharedStyles, styles, 'button ghost')}
              type="button"
              onClick={() => navigate(-1)}
              title={t('cancel')}
            >
              {t('cancel')}
            </button>
            <button
              className={classNames(sharedStyles, styles, 'button primary')}
              type="submit"
              title={t('save')}
            >
              {t('save')}
            </button>
          </div>
          <div className={classNames(sharedStyles, styles, 'settings-actions')}>
            <button
              className={classNames(sharedStyles, styles, 'button ghost')}
              type="button"
              onClick={onExport}
              title={t('exportData')}
            >
              <Download size={16} aria-hidden="true" /> {t('exportData')}
            </button>
            <button
              className={classNames(sharedStyles, styles, 'button ghost')}
              type="button"
              title={t('importData')}
              onClick={() => importInputRef.current?.click()}
            >
              <Upload size={16} aria-hidden="true" /> {t('importData')}
            </button>
            <input
              ref={importInputRef}
              aria-label={t('importData')}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (event) => {
                await importFlow.chooseFile(event.target.files?.[0])
                event.target.value = ''
              }}
            />
          </div>
          {importFlow.error && (
            <p className={classNames(sharedStyles, styles, 'setting-status error')} role="alert">
              {importFlow.error}
            </p>
          )}
          {/* Always rendered so screen readers announce the text once it is filled in. */}
          <output className={classNames(sharedStyles, styles, 'setting-status')}>
            {importFlow.notice}
            {importFlow.canOpenImported && (
              <>
                {' '}
                <button
                  className={classNames(sharedStyles, styles, 'button ghost')}
                  type="button"
                  onClick={importFlow.openImported}
                >
                  {t('importOpen')}
                </button>
              </>
            )}
          </output>
        </form>
        {importFlow.pending && (
          <ImportConfirmDialog
            currentName={settings.tournamentName}
            importedName={importFlow.pending.tournamentName}
            onChoose={importFlow.choose}
            onClose={importFlow.cancel}
          />
        )}
        <button
          className={classNames(sharedStyles, styles, 'button danger delete-all-button')}
          type="button"
          onClick={onDeleteAll}
          title={t('deleteAll')}
        >
          {t('deleteAll')}
        </button>
      </section>
    </dialog>
  )
}
