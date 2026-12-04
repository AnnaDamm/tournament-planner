import type { FocusEvent, ReactNode } from 'react'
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
  const currentGroupClass = classNames(sharedStyles, styles, 'current-round-group')
  const nodes = (list: ListItem[]) => list.map((item) => item.node)

  let content: ReactNode = nodes(items)
  if (presenterMode && presenterRange.start >= 0) {
    const presenterGroup = nodes(presenterSplit.group)
    content = (
      <>
        {itemStart >= 0 ? (
          <div className={currentGroupClass}>{presenterGroup}</div>
        ) : (
          presenterGroup
        )}
        {nodes(presenterSplit.after)}
      </>
    )
  } else if (groupRunningRounds && itemStart >= 0) {
    content = (
      <>
        {nodes(items.slice(0, itemStart))}
        <div className={currentGroupClass}>{nodes(items.slice(itemStart, itemEnd + 1))}</div>
        {nodes(items.slice(itemEnd + 1))}
      </>
    )
  }
  return (
    <div className={classNames(sharedStyles, styles, 'round-list')} onBlur={onBlur}>
      {content}
    </div>
  )
}
