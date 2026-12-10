import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { ChevronDown } from 'lucide-react'

type Props = {
  /** The sort key of the column. */
  sortKey: string
  label: string
  sort: string
  desc: boolean
  onSort: (key: string) => void
  /** False while the table is the seeding list: the header is plain text then. */
  sortable: boolean
}

const getAriaSort = (active: boolean, desc: boolean) => {
  if (!active) {
    return 'none'
  }
  return desc ? 'descending' : 'ascending'
}

/** A column header that sorts the table by its key. */
export function SortHeaderCell({ sortKey, label, sort, desc, onSort, sortable }: Props) {
  if (!sortable) {
    return <th scope="col">{label}</th>
  }
  const active = sort === sortKey
  return (
    <th scope="col" aria-sort={getAriaSort(active, desc)}>
      <button
        className={classNames(sharedStyles, styles, active ? 'sort-active' : '')}
        title={label}
        onClick={() => onSort(sortKey)}
      >
        {label}
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={classNames(sharedStyles, styles, active && desc ? 'sort-down' : '')}
        />
      </button>
    </th>
  )
}
