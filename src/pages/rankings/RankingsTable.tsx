import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { RankingTableRow } from './RankingTableRow'
import { SortHeaderCell } from './SortHeaderCell'
import { t } from '../../i18n'
import { useTerm } from '../../i18n/useTerm'
import type { Participant } from '../../tournamentTypes'
import type { RankingColumn, RankingRow } from './columns'
import type { useSeedMove } from './useSeedMove'

type SeedMove = ReturnType<typeof useSeedMove>

type Props = {
  sorted: RankingRow[]
  columns: RankingColumn[]
  participantLabel: string
  sort: string
  desc: boolean
  toggleSort: (key: string) => void
  /** A round of the shown phase has started; before that the table is the seeding list. */
  sortable: boolean
  canSeed: boolean
  seedMove: SeedMove
  pickedName: string
  editing: boolean
  readOnly: boolean
  blockedHint: string
  onShowHistory: (player: Participant) => void
  onOpenMembers: (team: Participant) => void
}

/** The standings table with sortable columns and one row per participant. */
export function RankingsTable({
  sorted,
  columns,
  participantLabel,
  sort,
  desc,
  toggleSort,
  sortable,
  canSeed,
  seedMove,
  pickedName,
  editing,
  readOnly,
  blockedHint,
  onShowHistory,
  onOpenMembers,
}: Props) {
  const term = useTerm()
  const mostPlayed = Math.max(0, ...sorted.map((player) => player.played))
  const headers = [
    { id: 'position', label: t('position') },
    { id: 'name', label: participantLabel },
    ...columns.map((column) => ({ id: column.id, label: column.header(term) })),
  ]
  return (
    <table className={classNames(sharedStyles, styles, 'ranking-table')}>
      <caption className={classNames(sharedStyles, styles, 'sr-only')}>{t('rankingTable')}</caption>
      <thead>
        <tr>
          {headers.map(({ id, label }) => (
            <SortHeaderCell
              key={id}
              sortKey={id}
              label={label}
              sort={sort}
              desc={desc}
              onSort={toggleSort}
              sortable={sortable}
            />
          ))}
          {!readOnly && (
            <th className={classNames(sharedStyles, styles, 'actions-heading')} scope="col">
              {t('actions')}
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {sorted.map((player) => (
          <RankingTableRow
            key={player.id}
            player={player}
            columns={columns}
            mostPlayed={mostPlayed}
            participantLabel={participantLabel}
            canSeed={canSeed}
            seedMove={seedMove}
            pickedName={pickedName}
            editing={editing}
            readOnly={readOnly}
            blockedHint={blockedHint}
            onShowHistory={onShowHistory}
            onOpenMembers={onOpenMembers}
          />
        ))}
      </tbody>
    </table>
  )
}
