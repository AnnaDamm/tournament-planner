import styles from './SettingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { ArrowLeft, Download, Upload } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { t } from '../../i18n'
import type { TournamentSettings } from '../../tournamentTypes'
import { clampFormat } from '../../domain/format'
import { settingsSections } from './sections'
import { lockSportToStored, mergeSettingsDraft } from './mergeSettingsDraft'
import { saveTournamentSettings } from '../../tournamentCommands'
import { useAppDispatch } from '../../storeHooks'
import type { TournamentSnapshot } from '../../tournamentTypes'
import { ImportConfirmDialog } from './ImportConfirmDialog'
import { useImportFlow } from './useImportFlow'
import { isOwnCancel } from './isOwnCancel'
import { useDialogSurfaceClick } from '../../shared/lightDismiss'
import { returnFocusTo } from '../../shared/returnFocus'
import { useSettingsSource, type StoredSettingsTarget } from './useSettingsSource'

/** Only the open tournament can be replaced by an import or deleted with all the others. */
type OpenTournamentActions = {
  parseImport: (file: File) => Promise<TournamentSnapshot | null>
  /** Stores the snapshot as another tournament; returns its id, or null when it was not stored. */
  importAsNew: (snapshot: TournamentSnapshot) => string | null
  openTournament: (id: string) => boolean
  replaceCurrent: (snapshot: TournamentSnapshot) => void
  onDeleteAll: () => void
}

type Props = {
  onExport: () => void
  /** Present for the open tournament. */
  openActions?: OpenTournamentActions
  /** Present when the settings of another, only stored tournament are edited. */
  stored?: StoredSettingsTarget
}

// Never called: the import UI is not shown without the open tournament's actions.
const noImport: Omit<OpenTournamentActions, 'onDeleteAll'> = {
  parseImport: async () => null,
  importAsNew: () => null,
  openTournament: () => false,
  replaceCurrent: () => undefined,
}

const readFocusedControl = () => {
  const focused = document.activeElement
  return focused instanceof HTMLElement && focused !== document.body ? focused : null
}

const sections = settingsSections.toSorted((first, second) => first.order - second.order)

// oxlint-disable-next-line eslint/max-lines-per-function
export function SettingsPage({ onExport, openActions, stored }: Props) {
  const dispatch = useAppDispatch()
  const { settings, rounds, sportLock, players } = useSettingsSource(stored)
  const navigate = useNavigate()
  const location = useLocation()
  const hasStored = Boolean(stored)
  // A page opened directly (bookmark, shared link) has no earlier app page to go back to.
  const close = useCallback(() => {
    if (location.key !== 'default') {
      navigate(-1)
      return
    }
    const parent = hasStored ? '/tournaments' : '/table'
    navigate({ pathname: parent, search: location.search, hash: location.hash }, { replace: true })
  }, [navigate, location.key, location.search, location.hash, hasStored])
  const dialogRef = useRef<HTMLDialogElement>(null)
  // Read while rendering: once the route has changed, the old page and its focus are already gone.
  // The router removes this page with its open dialog, which does not return the focus by itself.
  const [opener] = useState(readFocusedControl)
  const importInputRef = useRef<HTMLInputElement>(null)
  const sportLocked = sportLock !== 'unlocked'
  const [saveFailed, setSaveFailed] = useState(false)
  const [draft, setDraft] = useState<TournamentSettings>(settings)
  const [baseline, setBaseline] = useState<TournamentSettings>(settings)
  const [changedUnderneath, setChangedUnderneath] = useState(false)
  const started = rounds.some((round) => round.startedAt)
  // The lock can change without the settings changing, so the shown sport follows it.
  const shownDraft = lockSportToStored(draft, settings, sportLocked)
  const importFlow = useImportFlow(openActions ?? noImport)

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
    return () => {
      if (dialog.open) {
        dialog.close()
      }
      returnFocusTo(opener)
      // A list that this route leads back to may only be on the page a moment later.
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) {
          returnFocusTo(opener)
        }
      })
    }
  }, [opener])

  // The drawer's dialog covers the viewport, so the dimmed area beside it is the dialog itself.
  useDialogSurfaceClick(dialogRef, close)

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (!isOwnCancel(event)) {
      return
    }
    event.preventDefault()
    close()
  }

  const handleSave = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    const toSave = {
      ...shownDraft,
      tournamentName: shownDraft.tournamentName.trim() || 'Tourny',
      scoring: { ...shownDraft.scoring, format: clampFormat(shownDraft.scoring.format) },
      phases: shownDraft.phases.map((phase) =>
        phase.format ? { ...phase, format: clampFormat(phase.format) } : phase,
      ),
    }
    if (stored) {
      // Stay open when storing failed, so the edits are not lost.
      const savedToLibrary = stored.onSave(toSave)
      setSaveFailed(!savedToLibrary)
      if (!savedToLibrary) {
        return
      }
    } else {
      dispatch(saveTournamentSettings(toSave))
    }
    close()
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
            {stored && (
              <p className={classNames(sharedStyles, styles, 'settings-target-name')}>
                {stored.snapshot.tournamentName}
              </p>
            )}
          </div>
          <button
            className={classNames(sharedStyles, styles, 'icon-btn settings-drawer-close')}
            type="button"
            aria-label={t('back')}
            title={t('back')}
            onClick={() => close()}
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
            <Component
              key={id}
              draft={shownDraft}
              setDraft={setDraft}
              started={started}
              players={players}
              rounds={rounds}
              sportLock={sportLock}
            />
          ))}
          <div className={classNames(sharedStyles, styles, 'dialog-actions settings-form-actions')}>
            <button
              className={classNames(sharedStyles, styles, 'button ghost')}
              type="button"
              onClick={() => close()}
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
            {openActions && (
              <>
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
              </>
            )}
          </div>
          {saveFailed && (
            <p className={classNames(sharedStyles, styles, 'setting-status error')} role="alert">
              {t('settingsStoredSaveError')}
            </p>
          )}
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
        {openActions && (
          <button
            className={classNames(sharedStyles, styles, 'button danger delete-all-button')}
            type="button"
            onClick={openActions.onDeleteAll}
            title={t('deleteAll')}
          >
            {t('deleteAll')}
          </button>
        )}
      </section>
    </dialog>
  )
}
