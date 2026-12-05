import styles from './TournamentsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Upload } from 'lucide-react'
import { t, tf } from '../../i18n'
import { PageTitle } from '../../shared/PageTitle'
import {
  addTournament,
  createTournament,
  deleteTournament,
  flushPendingPersist,
  getStoredSnapshot,
  hasUnsavedState,
  listTournaments,
  renameTournament,
  subscribeToLibrary,
  switchTournament,
} from '../../storage'
import { downloadTournament } from '../../tournamentExport'
import { parseTournamentSnapshot } from '../../tournamentSnapshot'
import type { TournamentSnapshot } from '../../tournamentTypes'
import { renameActiveTournament } from '../../tournamentCommands'
import { selectTournamentName } from '../../tournamentSelectors'
import { useAppDispatch, useAppSelector, useAppStore } from '../../storeHooks'
import { DeleteTournamentDialog } from './DeleteTournamentDialog'
import { RenameTournamentDialog } from './RenameTournamentDialog'
import { TournamentRow } from './TournamentRow'

// Switching or deleting the active tournament remounts the app; the notice survives that remount.
let pendingNotice: string | null = null

type Target = { id: string; name: string }

// oxlint-disable-next-line eslint/max-lines-per-function
export function TournamentsPage() {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const navigate = useNavigate()
  const activeName = useAppSelector(selectTournamentName)
  const [version, setVersion] = useState(0)
  const [newName, setNewName] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [renaming, setRenaming] = useState<Target | null>(null)
  const [deleting, setDeleting] = useState<Target | null>(null)
  const importInputRef = useRef<HTMLInputElement>(null)
  const createInputRef = useRef<HTMLInputElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const message = pendingNotice
    pendingNotice = null
    if (!message) {
      return
    }
    headingRef.current?.focus()
    // Set after mounting, so the live region announces the text as an addition.
    const frame = requestAnimationFrame(() => setNotice(message))
    return () => cancelAnimationFrame(frame)
  }, [])

  // The library lives in localStorage: re-read it after changes (also renames in the settings).
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const library = useMemo(() => listTournaments(), [version, activeName])
  useEffect(() => subscribeToLibrary(() => setVersion((value) => value + 1)), [])
  // A waiting (debounced) write of the active tournament is stored now. This runs after the
  // subscription above, so the library notification of that write refreshes the list.
  useEffect(() => flushPendingPersist(), [])

  const nameOf = (id: string) => library.items.find((item) => item.id === id)?.name ?? ''
  const fail = (message: string) => {
    setNotice('')
    setError(message)
  }
  const announce = (message: string, remounts = false) => {
    setError('')
    if (remounts) {
      pendingNotice = message
    } else {
      setNotice(message)
    }
  }
  const focusLater = (id: string) =>
    requestAnimationFrame(() => document.getElementById(id)?.focus())

  // Leaving the open tournament drops changes that could not be saved; the user must agree.
  const confirmLeaving = () =>
    !hasUnsavedState() || window.confirm(t('libraryStorageWarningLeaveConfirm'))

  const create = () => {
    if (!confirmLeaving()) {
      return
    }
    const id = createTournament(newName)
    if (!id) {
      return fail(t('libraryCreateError'))
    }
    // The new tournament becomes the active one, which remounts the app.
    const name = listTournaments().items.find((item) => item.id === id)?.name ?? ''
    announce(tf('libraryCreated', { name }), true)
  }
  const open = (id: string) => {
    if (!confirmLeaving()) {
      return
    }
    if (switchTournament(id)) {
      announce(tf('libraryOpened', { name: nameOf(id) }), true)
    }
  }
  const rename = (name: string) => {
    if (!renaming) {
      return
    }
    const to = name.trim()
    if (!to) {
      return
    }
    // Both cases go through the storage, which only succeeds when the index is updated as well.
    if (!renameTournament(renaming.id, to)) {
      return fail(t('libraryCreateError'))
    }
    if (renaming.id === library.activeId) {
      dispatch(renameActiveTournament(to))
    }
    announce(tf('libraryRenamed', { from: renaming.name, to }))
    setVersion((value) => value + 1)
  }
  const remove = () => {
    if (!deleting) {
      return
    }
    const wasActive = deleting.id === library.activeId
    if (!deleteTournament(deleting.id)) {
      return fail(t('libraryCreateError'))
    }
    announce(tf('libraryDeleted', { name: deleting.name }), wasActive)
    setVersion((value) => value + 1)
  }
  const openSettings = (id: string) => {
    // The open tournament uses the regular settings; the others are edited where they are stored.
    navigate(
      id === library.activeId ? '/settings' : `/tournaments/${encodeURIComponent(id)}/settings`,
    )
  }
  const exportOne = (id: string) => {
    // The active tournament is exported from the store, which is always the freshest copy.
    const snapshot = id === library.activeId ? store.getState().tournament : getStoredSnapshot(id)
    if (snapshot) {
      downloadTournament(snapshot)
    }
  }
  const importFile = async (file: File | undefined) => {
    if (!file) {
      return
    }
    let snapshot: TournamentSnapshot | null = null
    try {
      snapshot = parseTournamentSnapshot(JSON.parse(await file.text()))
    } catch (error) {
      console.error('The import file could not be read:', error)
    }
    if (!snapshot) {
      return fail(t('libraryImportError'))
    }
    // A valid file that cannot be stored (for example a full browser storage) is a different problem.
    if (!addTournament(snapshot)) {
      return fail(t('libraryImportStorageError'))
    }
    announce(tf('libraryCreated', { name: snapshot.tournamentName }))
    setVersion((value) => value + 1)
  }
  const closeRename = (id: string) => {
    focusLater('tournament-rename-' + id)
    setRenaming(null)
  }
  const closeDelete = (id: string) => {
    if (listTournaments().items.some((item) => item.id === id)) {
      focusLater('tournament-delete-' + id)
    } else {
      requestAnimationFrame(() => headingRef.current?.focus())
    }
    setDeleting(null)
  }

  return (
    <>
      <PageTitle title={t('libraryTitle')} />
      <section
        className={classNames(sharedStyles, styles, 'library-card')}
        aria-labelledby="library-list-title"
      >
        <p className={classNames(sharedStyles, styles, 'library-intro')}>{t('libraryIntro')}</p>
        <form
          className={classNames(sharedStyles, styles, 'library-create')}
          onSubmit={(event) => {
            event.preventDefault()
            create()
          }}
        >
          <div className={classNames(sharedStyles, styles, 'library-field')}>
            <label htmlFor="library-new-name">{t('libraryCreateLabel')}</label>
            <input
              id="library-new-name"
              ref={createInputRef}
              type="text"
              value={newName}
              maxLength={80}
              onChange={(event) => setNewName(event.target.value)}
            />
          </div>
          <button className={classNames(sharedStyles, styles, 'button primary')} type="submit">
            <Plus size={16} aria-hidden="true" /> {t('libraryCreateButton')}
          </button>
          <button
            className={classNames(sharedStyles, styles, 'button ghost')}
            type="button"
            title={t('libraryImportTitle')}
            onClick={() => importInputRef.current?.click()}
          >
            <Upload size={16} aria-hidden="true" /> {t('libraryImport')}
          </button>
          <input
            ref={importInputRef}
            aria-label={t('libraryImportTitle')}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (event) => {
              await importFile(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </form>
        <output className={classNames(sharedStyles, styles, 'library-status')}>{notice}</output>
        <p className={classNames(sharedStyles, styles, 'library-status error')} role="alert">
          {error}
        </p>
        <h2
          id="library-list-title"
          ref={headingRef}
          tabIndex={-1}
          className={classNames(sharedStyles, styles, 'library-list-title')}
        >
          {t('libraryListLabel')}
        </h2>
        <ul
          className={classNames(sharedStyles, styles, 'library-list')}
          aria-labelledby="library-list-title"
        >
          {library.items.map((item) => (
            <TournamentRow
              key={item.id}
              id={item.id}
              name={item.name}
              updatedAt={item.updatedAt}
              active={item.id === library.activeId}
              onOpen={open}
              onRename={(id) => setRenaming({ id, name: nameOf(id) })}
              onSettings={openSettings}
              onExport={exportOne}
              onDelete={(id) => setDeleting({ id, name: nameOf(id) })}
            />
          ))}
        </ul>
      </section>
      {renaming && (
        <RenameTournamentDialog
          name={renaming.name}
          onSubmit={rename}
          onClose={() => closeRename(renaming.id)}
        />
      )}
      {deleting && (
        <DeleteTournamentDialog
          name={deleting.name}
          isLast={library.items.length === 1}
          onConfirm={remove}
          onClose={() => closeDelete(deleting.id)}
        />
      )}
    </>
  )
}
