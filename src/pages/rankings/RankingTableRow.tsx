import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { CheckInToggle } from './CheckInToggle'
import { PlayerActionsCell } from './PlayerActionsCell'
import { PlayerNameEditor } from './PlayerNameEditor'
import { RatingEditor } from './RatingEditor'
import { SeedHandle } from './SeedHandle'
import { t } from '../../i18n'
import { useTerm } from '../../i18n/useTerm'
import type { Participant } from '../../tournamentTypes'
import type { RankingColumn, RankingRow } from './columns'
import { reorderParticipants } from '../../tournamentCommands'
import { useAppDispatch, useAppSelector } from '../../storeHooks'
import { selectCanDeleteParticipant } from '../../tournamentSelectors'
import type { useSeedMove } from './useSeedMove'

type SeedMove = ReturnType<typeof useSeedMove>

type Props = {
  player: RankingRow
  columns: RankingColumn[]
  mostPlayed: number
  participantLabel: string
  canSeed: boolean
  seedMove: SeedMove
  pickedName: string
  editing: boolean
  readOnly: boolean
  blockedHint: string
  onShowHistory: (player: Participant) => void
  onOpenMembers: (team: Participant) => void
}

/** One participant of the ranking table. */
export function RankingTableRow({
  player,
  columns,
  mostPlayed,
  participantLabel,
  canSeed,
  seedMove,
  pickedName,
  editing,
  readOnly,
  blockedHint,
  onShowHistory,
  onOpenMembers,
}: Props) {
  const dispatch = useAppDispatch()
  const term = useTerm()
  const canDelete = useAppSelector((state) => selectCanDeleteParticipant(state, player.id))
  const nameButtonClass = player.withdrawn
    ? 'player-name-button table-player-name withdrawn-name'
    : 'player-name-button table-player-name'
  return (
    <tr
      id={`player-${player.id}`}
      className={classNames(sharedStyles, styles, player.withdrawn ? 'withdrawn-row' : '')}
      draggable={canSeed && seedMove.pickedId === null}
      onDragStart={(event) => {
        seedMove.cancel()
        event.dataTransfer.setData('text/plain', player.id)
      }}
      onDragOver={(event) => canSeed && event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault()
        const draggedId = event.dataTransfer.getData('text/plain')
        if (draggedId && draggedId !== player.id) {
          dispatch(reorderParticipants(draggedId, player.id))
        }
      }}
    >
      <td className={classNames(sharedStyles, styles, 'rank-cell')} data-label={t('position')}>
        <span
          className={classNames(sharedStyles, styles, `rank rank-${player.position} cell-value`)}
        >
          {player.position}
        </span>
      </td>
      <td className={classNames(sharedStyles, styles, 'name-cell')} data-label={participantLabel}>
        <span className={classNames(sharedStyles, styles, 'name-content')}>
          {canSeed && (
            <SeedHandle
              playerId={player.id}
              playerName={player.name}
              pickedId={seedMove.pickedId}
              pickedName={pickedName}
              onActivate={seedMove.activate}
            />
          )}
          {!readOnly && <CheckInToggle player={player} />}
          {editing ? (
            <PlayerNameEditor player={player} />
          ) : (
            <button
              className={classNames(styles, nameButtonClass)}
              title={`${t('history')}: ${player.name}`}
              onClick={() => onShowHistory(player)}
            >
              {player.name}
            </button>
          )}
          {player.withdrawn && (
            <small className={classNames(sharedStyles, styles, 'withdrawn-label')}>
              {t('withdrawn')}
            </small>
          )}
        </span>
      </td>
      {columns.map((column) => {
        const Cell = column.strong ? 'strong' : 'span'
        return (
          <td key={column.id} data-label={column.header(term)}>
            <Cell className={classNames(sharedStyles, styles, 'cell-value')}>
              {editing && !readOnly && column.id === 'rating' ? (
                <RatingEditor key={player.rating ?? 'unrated'} player={player} />
              ) : (
                column.value(player, { mostPlayed })
              )}
            </Cell>
          </td>
        )
      })}
      {!readOnly && (
        <PlayerActionsCell
          player={player}
          canDelete={canDelete}
          blockedHint={blockedHint}
          onOpenMembers={onOpenMembers}
        />
      )}
    </tr>
  )
}
