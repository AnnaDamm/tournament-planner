import styles from './MatchRow.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Fragment } from 'react'
import { t } from '../../i18n'

type Props = {
  /** The side id (a drawn team has an ephemeral id that is never shown). */
  id: string
  label: string
  /** Drawn team: one history button per member instead of one for the side. */
  lineup?: string[]
  name: (id: string) => string
  keyboardMoveActive: boolean
  onPlayerClick: (id: string) => void
}

export function SideNameButtons({
  id,
  label,
  lineup,
  name,
  keyboardMoveActive,
  onPlayerClick,
}: Props) {
  const ids = lineup?.length ? lineup : null
  return (
    <>
      {(ids ?? [id]).map((memberId, index) => (
        <Fragment key={memberId}>
          {index > 0 && <span aria-hidden="true"> &amp; </span>}
          <button
            type="button"
            className={classNames(sharedStyles, styles, 'match-player-name')}
            title={`${t('history')}: ${ids ? name(memberId) : label}`}
            tabIndex={keyboardMoveActive ? -1 : undefined}
            inert={keyboardMoveActive}
            onClick={() => onPlayerClick(memberId)}
          >
            {ids ? name(memberId) : label}
          </button>
        </Fragment>
      ))}
    </>
  )
}
