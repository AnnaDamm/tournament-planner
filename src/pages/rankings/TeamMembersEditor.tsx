import styles from './TeamMembersEditor.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { t, tf } from '../../i18n'
import { createId } from '../../domain/ids'
import { setParticipantMembers } from '../../tournamentCommands'
import type { Participant } from '../../tournamentTypes'
import { useAppDispatch, useAppSelector } from '../../storeHooks'
import { selectTeams } from '../../tournamentSelectors'

type Props = {
  /** Give the component a key per team so its fields start with the members of that team. */
  team: Participant | null
  onClose: () => void
}

type Row = { id: string; name: string }

const createRows = (team: Participant | null, size: number): Row[] => {
  const rows = (team?.members ?? []).map(({ id, name }) => ({ id, name }))
  while (rows.length < size) {
    rows.push({ id: createId(), name: '' })
  }
  return rows
}

export function TeamMembersEditor({ team, onClose }: Props) {
  const dispatch = useAppDispatch()
  const { teamSize } = useAppSelector(selectTeams)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [rows, setRows] = useState<Row[]>(() => createRows(team, teamSize))
  const [focusId, setFocusId] = useState<string | null>(null)
  // After a removal: the input now at that index (or the one before), otherwise "Add member".
  const [focusIndexAfterRemoval, setFocusIndexAfterRemoval] = useState<number | null>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (focusIndexAfterRemoval === null) {
      return
    }
    const inputs = listRef.current?.querySelectorAll('input') ?? []
    const target = inputs[Math.min(focusIndexAfterRemoval, inputs.length - 1)] ?? addRef.current
    target?.focus()
    // oxlint-disable-next-line react/set-state-in-effect
    setFocusIndexAfterRemoval(null)
  }, [focusIndexAfterRemoval, rows])

  useEffect(() => {
    const dialog = dialogRef.current
    if (team && dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [team])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }
    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target === dialog) {
        dialog.close()
        onClose()
      }
    }
    dialog.addEventListener('click', handleBackdropClick)
    return () => dialog.removeEventListener('click', handleBackdropClick)
  }, [onClose])

  if (!team) {
    return null
  }
  const close = () => {
    dialogRef.current?.close()
    onClose()
  }
  const rename = (id: string, name: string) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, name } : row)))
  const add = () => {
    const row = { id: createId(), name: '' }
    setRows((current) => [...current, row])
    setFocusId(row.id)
  }
  const save = () => {
    const members = rows
      .map((row) => ({ id: row.id, name: row.name.trim() }))
      .filter((member) => member.name)
    dispatch(setParticipantMembers(team.id, members))
    close()
  }

  return (
    <dialog
      ref={dialogRef}
      className={classNames(sharedStyles, styles, 'dialog')}
      aria-labelledby="team-members-title"
      aria-describedby="team-members-hint"
      onCancel={close}
    >
      <div className={classNames(sharedStyles, styles, 'dialog-head')}>
        <div>
          <h2 id="team-members-title">{t('teamsEditMembers')}</h2>
          <p>{team.name}</p>
        </div>
        <button
          className={classNames(sharedStyles, styles, 'icon-btn')}
          type="button"
          onClick={close}
          aria-label={t('close')}
          title={t('close')}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <p id="team-members-hint" className={classNames(sharedStyles, styles, 'team-members-hint')}>
        {t('teamsMembersHint')}
      </p>
      <ul ref={listRef} className={classNames(sharedStyles, styles, 'team-members-list')}>
        {rows.map((row, index) => {
          const label = tf('teamsMemberLabel', { number: index + 1 })
          return (
            <li key={row.id} className={classNames(sharedStyles, styles, 'team-member-row')}>
              <label>
                <span>{label}</span>
                <input
                  type="text"
                  value={row.name}
                  maxLength={80}
                  autoFocus={row.id === focusId}
                  onChange={(event) => rename(row.id, event.target.value)}
                />
              </label>
              <button
                className={classNames(sharedStyles, styles, 'icon-btn')}
                type="button"
                onClick={() => {
                  setRows((current) => current.filter((item) => item.id !== row.id))
                  setFocusIndexAfterRemoval(index)
                }}
                aria-label={`${t('teamsRemoveMember')}: ${label}`}
                title={`${t('teamsRemoveMember')}: ${label}`}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
      <div className={classNames(sharedStyles, styles, 'dialog-actions')}>
        <button
          ref={addRef}
          className={classNames(sharedStyles, styles, 'button ghost')}
          type="button"
          onClick={add}
          title={t('teamsAddMember')}
        >
          <Plus size={16} aria-hidden="true" /> {t('teamsAddMember')}
        </button>
        <button
          className={classNames(sharedStyles, styles, 'button ghost')}
          type="button"
          onClick={close}
          title={t('cancel')}
        >
          {t('cancel')}
        </button>
        <button
          className={classNames(sharedStyles, styles, 'button primary')}
          type="button"
          onClick={save}
          title={t('save')}
        >
          {t('save')}
        </button>
      </div>
    </dialog>
  )
}
