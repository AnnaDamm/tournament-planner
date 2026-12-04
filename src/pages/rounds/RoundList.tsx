import type { FocusEvent } from 'react'
import styles from './RoundsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import type { ListItem } from './roundListItems'
import type { PresenterLayout } from './usePresenterLayout'

type Props = {
  items: ListItem[]
  layout: PresenterLayout
  presenterMode: boolean
  onBlur: (event: FocusEvent<HTMLDivElement>) => void
}

/** The rounds and phase blocks; the current round group is wrapped, the presenter view reordered. */
export function RoundList({ items, layout, presenterMode, onBlur }: Props) {
  const { groupRunningRounds, itemStart, itemEnd, presenterRange, presenterSplit } = layout
  return (
    <div className={classNames(sharedStyles, styles, 'round-list')} onBlur={onBlur}>
      {presenterMode && presenterRange.start >= 0 ? (
        <>
          {itemStart >= 0 ? (
            <div className={classNames(sharedStyles, styles, 'current-round-group')}>
              {presenterSplit.group.map((item) => item.node)}
            </div>
          ) : (
            presenterSplit.group.map((item) => item.node)
          )}
          {presenterSplit.after.map((item) => item.node)}
        </>
      ) : groupRunningRounds && itemStart >= 0 ? (
        <>
          {items.slice(0, itemStart).map((item) => item.node)}
          <div className={classNames(sharedStyles, styles, 'current-round-group')}>
            {items.slice(itemStart, itemEnd + 1).map((item) => item.node)}
          </div>
          {items.slice(itemEnd + 1).map((item) => item.node)}
        </>
      ) : (
        items.map((item) => item.node)
      )}
    </div>
  )
}
