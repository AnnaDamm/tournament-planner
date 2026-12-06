import styles from './PrintPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { ArrowLeft, Printer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { t } from '../../i18n'
import type { PrintKind } from './printKind'

type Props = {
  roundNumber: number
  kind: PrintKind
}

const kinds: Array<{ kind: PrintKind; labelKey: 'printPairings' | 'printSheets' }> = [
  { kind: 'pairings', labelKey: 'printPairings' },
  { kind: 'sheets', labelKey: 'printSheets' },
]

/** Screen-only controls above the printable sheet. */
export function PrintToolbar({ roundNumber, kind }: Props) {
  return (
    <div className={classNames(sharedStyles, styles, 'print-toolbar')}>
      <Link className={classNames(sharedStyles, styles, 'button ghost')} to="/rounds">
        <ArrowLeft size={16} aria-hidden="true" /> {t('printBack')}
      </Link>
      <nav aria-label={t('printViews')} className={classNames(sharedStyles, styles, 'print-kinds')}>
        {kinds.map((item) => (
          <Link
            key={item.kind}
            to={{ pathname: `/print/round/${roundNumber}`, search: `?kind=${item.kind}` }}
            replace
            aria-current={item.kind === kind ? 'page' : undefined}
            className={classNames(sharedStyles, styles, 'print-kind')}
          >
            {t(item.labelKey)}
          </Link>
        ))}
      </nav>
      <button
        className={classNames(sharedStyles, styles, 'button primary')}
        type="button"
        onClick={() => window.print()}
      >
        <Printer size={16} aria-hidden="true" /> {t('printNow')}
      </button>
    </div>
  )
}
