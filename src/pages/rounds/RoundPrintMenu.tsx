import styles from './RoundPrintMenu.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Printer } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../../i18n'

type Props = {
  roundNumber: number
}

const printKinds = [
  { kind: 'pairings', labelKey: 'printPairings' },
  { kind: 'sheets', labelKey: 'printSheets' },
] as const

/** A button that opens a small popover with the printable views of the round. */
export function RoundPrintMenu({ roundNumber }: Props) {
  const menuId = `round-print-menu-${roundNumber}`
  const anchorName = `--round-print-${roundNumber}`
  const buttonStyle = { anchorName } as CSSProperties
  const menuStyle = { positionAnchor: anchorName } as CSSProperties
  return (
    <>
      <button
        className={classNames(sharedStyles, styles, 'button ghost')}
        type="button"
        popoverTarget={menuId}
        style={buttonStyle}
        aria-label={t('printMenuTitle')}
        title={t('printMenuTitle')}
      >
        <Printer size={16} aria-hidden="true" />
      </button>
      <nav
        id={menuId}
        popover="auto"
        style={menuStyle}
        aria-label={t('printMenuTitle')}
        className={classNames(sharedStyles, styles, 'round-print-menu')}
      >
        {printKinds.map(({ kind, labelKey }) => (
          <Link
            key={kind}
            className={classNames(sharedStyles, styles, 'round-print-option')}
            to={{
              pathname: `/print/round/${roundNumber}`,
              search: `?kind=${kind}&autoprint=1`,
            }}
          >
            {t(labelKey)}
          </Link>
        ))}
      </nav>
    </>
  )
}
