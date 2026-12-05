import styles from './MatchRow.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { GripVertical } from 'lucide-react'
import { t } from '../../i18n'
import type { Match } from '../../tournamentTypes'
import { SideNameButtons } from './SideNameButtons'
import { getDropTabIndex } from './dropTabIndex'

type Props = {
  match: Match
  side: 'a' | 'b'
  label: string
  record: string
  winner: boolean
  canReorder: boolean
  canKeyboardDrop: boolean
  roundIndex: number
  selectedParticipantId: string | null
  keyboardMoveActive: boolean
  name: (id: string) => string
  onSwap: (draggedId: string, targetId: string) => void
  onKeyboardSwap: (participantId: string) => void
  onPlayerClick: (id: string) => void
}

/** One side of a match: drag handle (reordering), name buttons and record. */
export function MatchPlayerSide({
  match,
  side,
  label,
  record,
  winner,
  canReorder,
  canKeyboardDrop,
  roundIndex,
  selectedParticipantId,
  keyboardMoveActive,
  name,
  onSwap,
  onKeyboardSwap,
  onPlayerClick,
}: Props) {
  const id = side === 'a' ? match.a : match.b
  const lineup = side === 'a' ? match.lineupA : match.lineupB
  return (
    <span
      className={classNames(
        styles,
        `drag-hint match-player match-player-${side} ${winner ? 'winner' : ''} ${canReorder ? '' : 'locked'}`,
      )}
      draggable={false}
      onDragOver={(event) => canReorder && event.preventDefault()}
      onDrop={(event) => {
        if (
          canReorder &&
          event.dataTransfer.getData('application/x-courtly-round') === String(roundIndex)
        ) {
          onSwap(event.dataTransfer.getData('text/plain'), id)
        }
      }}
    >
      {canReorder && (
        <button
          className={classNames(sharedStyles, styles, 'drag-handle-button')}
          type="button"
          draggable={canReorder && !keyboardMoveActive}
          disabled={keyboardMoveActive && !canKeyboardDrop}
          tabIndex={getDropTabIndex(keyboardMoveActive, canKeyboardDrop)}
          data-keyboard-drop-target={canKeyboardDrop ? roundIndex : undefined}
          aria-label={`${t('moveParticipant')}: ${label}`}
          title={`${t('moveParticipant')}: ${label}`}
          aria-pressed={selectedParticipantId === id}
          onClick={() => onKeyboardSwap(id)}
          onDragStart={(event) => {
            if (!canReorder || keyboardMoveActive) {
              return
            }
            event.stopPropagation()
            event.dataTransfer.effectAllowed = 'move'
            const dragPreview =
              event.currentTarget.querySelector<HTMLElement>('[data-drag-preview]')
            if (dragPreview) {
              event.dataTransfer.setDragImage(
                dragPreview,
                dragPreview.offsetWidth / 2,
                dragPreview.offsetHeight / 2,
              )
            }
            event.dataTransfer.setData('text/plain', id)
            event.dataTransfer.setData('application/x-courtly-round', String(roundIndex))
          }}
        >
          <GripVertical size={16} aria-hidden="true" />
          <span
            className={classNames(sharedStyles, 'drag-preview')}
            data-drag-preview
            aria-hidden="true"
          >
            <GripVertical size={16} aria-hidden="true" />
            <span className={classNames(sharedStyles, 'drag-preview-info')}>
              <span className={classNames(sharedStyles, 'drag-preview-name')}>{label}</span>
              <small className={classNames(sharedStyles, styles, 'player-record')}>{record}</small>
            </span>
          </span>
        </button>
      )}
      <span className={classNames(sharedStyles, styles, 'player-info')}>
        <SideNameButtons
          id={id}
          label={label}
          lineup={lineup}
          name={name}
          keyboardMoveActive={keyboardMoveActive}
          onPlayerClick={onPlayerClick}
        />
        <small className={classNames(sharedStyles, styles, 'player-record')}>{record}</small>
      </span>
    </span>
  )
}
