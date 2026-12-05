import styles from './WalkoverEntry.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Undo2 } from 'lucide-react'
import { t, tf } from '../../i18n'

type Props = {
  winnerName: string
  readOnly: boolean
  keyboardMoveActive: boolean
  onClear: () => void
}

/** Replaces the score entry of a match that is decided by a walkover; clearing it undoes the walkover. */
export function WalkoverEntry({ winnerName, readOnly, keyboardMoveActive, onClear }: Props) {
  return (
    <div className={classNames(sharedStyles, styles, 'walkover-entry')} inert={keyboardMoveActive}>
      <span className={classNames(sharedStyles, styles, 'walkover-badge')}>
        {t('walkoverShort')}
      </span>
      <span>{tf('walkoverWins', { name: winnerName })}</span>
      {!readOnly && (
        <button
          type="button"
          className={classNames(sharedStyles, styles, 'walkover-clear')}
          aria-label={t('walkoverClear')}
          title={t('walkoverClear')}
          onClick={onClear}
        >
          <Undo2 size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
