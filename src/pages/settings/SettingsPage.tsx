import styles from './SettingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { ArrowLeft } from 'lucide-react'
import { t } from '../../i18n'
import type { TournamentSettings } from '../../tournamentTypes'
import { clampFormat } from '../../domain/format'
import { settingsSections } from './sections'
import { keepStoredPhases, lockSportToStored, mergeSettingsDraft } from './mergeSettingsDraft'
import { saveTournamentSettings } from '../../tournamentCommands'
import { useAppDispatch } from '../../storeHooks'
import type { TournamentSnapshot } from '../../tournamentTypes'
import { ImportConfirmDialog } from './ImportConfirmDialog'
import { useImportFlow } from './useImportFlow'
import { SettingsDataCard } from './SettingsDataCard'
import { SettingsNav } from './SettingsNav'
import { returnFocusTo } from '../../shared/returnFocus'
import {
  clearLeavingOnPurpose,
  readHistoryIndex,
  takeLeavingOnPurpose,
  useLeaveSettings,
  wentBackInHistory,
} from '../../shared/leaveSettings'
import { useLeaveGuard } from '../../shared/useLeaveGuard'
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

// Settings are plain JSON data, so serialising is a simple and reliable comparison.
const isSame = (first: TournamentSettings, second: TournamentSettings) =>
  JSON.stringify(first) === JSON.stringify(second)

const sections = settingsSections.toSorted((first, second) => first.order - second.order)

// oxlint-disable-next-line eslint/max-lines-per-function
export function SettingsPage({ onExport, openActions, stored }: Props) {
  const dispatch = useAppDispatch()
  const { settings, rounds, sportLock, players } = useSettingsSource(stored)
  const close = useLeaveSettings()
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Read while rendering: once the route has changed, the old page and its focus are already gone.
  const [opener] = useState(readFocusedControl)
  const [openedAtIndex] = useState(readHistoryIndex)
  const sportLocked = sportLock !== 'unlocked'
  const [saveFailed, setSaveFailed] = useState(false)
  const [draft, setDraft] = useState<TournamentSettings>(settings)
  const [baseline, setBaseline] = useState<TournamentSettings>(settings)
  const [changedUnderneath, setChangedUnderneath] = useState(false)
  const started = rounds.some((round) => round.startedAt)
  // The lock can change without the settings changing, so the shown sport follows it.
  const shownDraft = lockSportToStored(draft, settings, sportLocked)
  const importFlow = useImportFlow(openActions ?? noImport)
  const guard = useLeaveGuard(!isSame(shownDraft, baseline), {
    onKeepEditing: clearLeavingOnPurpose,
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
    // Keyboard and screen reader users start at the top of the new page.
    headingRef.current?.focus()
    return () => {
      const leftOnPurpose = takeLeavingOnPurpose()
      if (!leftOnPurpose && !wentBackInHistory(openedAtIndex, readHistoryIndex())) {
        return
      }
      // The router removes the page, so the control that opened it gets the focus back.
      returnFocusTo(opener)
      // A list that this route leads back to may only be on the page a moment later.
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) {
          returnFocusTo(opener)
        }
      })
    }
  }, [opener, openedAtIndex])

  const handleSave = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    const toSave = {
      ...keepStoredPhases(shownDraft, settings),
      tournamentName: shownDraft.tournamentName.trim() || 'Tourny',
      scoring: { ...shownDraft.scoring, format: clampFormat(shownDraft.scoring.format) },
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
    guard.allowLeaving()
    close()
  }

  // Cancel throws the edits away on purpose, so nothing is asked.
  const handleCancel = () => {
    guard.allowLeaving()
    close()
  }

  const visibleSections = sections.filter(({ isVisible }) => !isVisible || isVisible(shownDraft))
  const navEntries = [
    ...visibleSections.map(({ id, titleKey }) => ({ id, titleKey })),
    { id: 'data', titleKey: 'settingsSectionData' as const },
  ]

  return (
    <div className={classNames(sharedStyles, styles, 'settings-page')}>
      <div className={classNames(sharedStyles, styles, 'settings-page-head')}>
        <div>
          <h1 ref={headingRef} tabIndex={-1}>
            {t('settings')}
          </h1>
          {stored && (
            <p className={classNames(sharedStyles, styles, 'settings-target-name')}>
              {stored.snapshot.tournamentName}
            </p>
          )}
        </div>
        <button
          className={classNames(sharedStyles, styles, 'button ghost')}
          type="button"
          title={t('back')}
          onClick={() => close()}
        >
          <ArrowLeft size={16} aria-hidden="true" /> {t('back')}
        </button>
      </div>
      <div className={classNames(sharedStyles, styles, 'settings-layout')}>
        <SettingsNav entries={navEntries} />
        <form className={classNames(sharedStyles, styles, 'settings-form')} onSubmit={handleSave}>
          {/* Always rendered so screen readers announce the text once it is filled in. */}
          <output className={classNames(sharedStyles, styles, 'setting-status')}>
            {changedUnderneath ? t('settingsChangedUnderneath') : ''}
          </output>
          {visibleSections.map(({ id, Component }) => (
            <Component
              key={id}
              draft={shownDraft}
              setDraft={setDraft}
              started={started}
              players={players}
              sportLock={sportLock}
            />
          ))}
          <SettingsDataCard onExport={onExport} importFlow={importFlow} openActions={openActions} />
          <div className={classNames(sharedStyles, styles, 'settings-save-bar')}>
            {saveFailed && (
              <p className={classNames(sharedStyles, styles, 'setting-status error')} role="alert">
                {t('settingsStoredSaveError')}
              </p>
            )}
            <div className={classNames(sharedStyles, styles, 'settings-save-bar-buttons')}>
              <button
                className={classNames(sharedStyles, styles, 'button ghost')}
                type="button"
                onClick={handleCancel}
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
          </div>
        </form>
      </div>
      {guard.confirmDialog}
      {importFlow.pending && (
        <ImportConfirmDialog
          currentName={settings.tournamentName}
          importedName={importFlow.pending.tournamentName}
          onChoose={importFlow.choose}
          onClose={importFlow.cancel}
        />
      )}
    </div>
  )
}
