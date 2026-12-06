import styles from './PrintPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'
import type { PrintMatch } from './printSheetData'

const classes = (names: string) => classNames(sharedStyles, styles, names)

/** A signature line for both sides and the umpire. */
export function SheetSignatures({ match }: { match: PrintMatch }) {
  const signers = [match.sideA, match.sideB, t('printUmpire')]
  return (
    <ul className={classes('sheet-signatures')}>
      {signers.map((signer, index) => (
        <li key={`${index}-${signer}`}>
          <span className={classes('sheet-signature-line')} aria-hidden="true" />
          {t('printSignature')}: {signer}
        </li>
      ))}
    </ul>
  )
}
