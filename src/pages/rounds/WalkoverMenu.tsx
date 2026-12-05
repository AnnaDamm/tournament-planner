import styles from './WalkoverMenu.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Flag } from 'lucide-react'
import { t, tf } from '../../i18n'

type Props = {
  matchId: string
  nameA: string
  nameB: string
  keyboardMoveActive: boolean
  onAward: (side: 'a' | 'b') => void
}

/** A button that opens a small popover to pick the side that wins by walkover. */
export function WalkoverMenu({ matchId, nameA, nameB, keyboardMoveActive, onAward }: Props) {
  const menuId = `walkover-menu-${matchId}`
  const label = `${t('walkoverMenu')}: ${nameA} ${t('versus')} ${nameB}`
  return (
    <>
      <button
        className={classNames(sharedStyles, styles, 'compare-button')}
        type="button"
        popoverTarget={menuId}
        tabIndex={keyboardMoveActive ? -1 : undefined}
        inert={keyboardMoveActive}
        aria-label={label}
        title={label}
      >
        <Flag size={16} aria-hidden="true" />
      </button>
      <div id={menuId} popover="auto" className={classNames(sharedStyles, styles, 'walkover-menu')}>
        <p className={classNames(sharedStyles, styles, 'walkover-menu-title')}>
          {t('walkoverMenu')}
        </p>
        {(['a', 'b'] as const).map((side) => (
          <button
            key={side}
            type="button"
            className={classNames(sharedStyles, styles, 'walkover-option')}
            popoverTarget={menuId}
            popoverTargetAction="hide"
            onClick={() => onAward(side)}
          >
            {tf('walkoverAward', { name: side === 'a' ? nameA : nameB })}
          </button>
        ))}
      </div>
    </>
  )
}
