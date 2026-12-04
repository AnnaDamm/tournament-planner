import { GripVertical } from 'lucide-react'
import { classNames } from '../../styles/classNames'
import sharedStyles from '../../styles/shared.module.css'
import styles from './RankingsPage.module.css'
import { tf } from '../../i18n'
import { getSeedHandleMode } from './seedMove'
import { seedHandleId } from './useSeedMove'

type Props = {
  playerId: string
  playerName: string
  pickedId: string | null
  pickedName: string
  onActivate: (id: string) => void
}

/** Real button that moves a seed by keyboard, touch or click (mouse users can still drag the row). */
export function SeedHandle({ playerId, playerName, pickedId, pickedName, onActivate }: Props) {
  const mode = getSeedHandleMode(pickedId, playerId)
  const label =
    mode === 'target'
      ? tf('seedMoveTo', { name: pickedName, target: playerName })
      : tf('seedMove', { name: playerName })
  return (
    <button
      id={seedHandleId(playerId)}
      className={classNames(sharedStyles, styles, 'drag-handle-button seed-handle')}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={mode === 'picked'}
      onClick={() => onActivate(playerId)}
    >
      <GripVertical size={16} aria-hidden="true" />
    </button>
  )
}
