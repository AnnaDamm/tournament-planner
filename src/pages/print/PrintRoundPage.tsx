import styles from './PrintPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useSearchParams } from 'react-router-dom'
import { t, tf } from '../../i18n'
import { PairingList } from './PairingList'
import { PrintToolbar } from './PrintToolbar'
import { ScoreSheet } from './ScoreSheet'
import { parsePrintKind } from './printKind'
import { useAutoPrint } from './useAutoPrint'
import { usePrintRound } from './usePrintRound'

type Props = {
  roundNumber: number
}

/**
 * Print view of one round, rendered without the app layout: the pairing list or one score
 * sheet per match. It is readable on screen and prints on a light background.
 */
export function PrintRoundPage({ roundNumber }: Props) {
  const [searchParams] = useSearchParams()
  const kind = parsePrintKind(searchParams.get('kind'))
  const { printRound, displayedNumber, phaseName, roundHeading, sheetContext } =
    usePrintRound(roundNumber)
  const matches = printRound?.matches ?? []
  useAutoPrint(matches.length > 0)

  let content = (
    <>
      <h1>{t('printMenuTitle')}</h1>
      <p>{t('printNothing')}</p>
    </>
  )
  if (printRound && matches.length > 0 && kind === 'pairings') {
    content = (
      <PairingList
        printRound={printRound}
        heading={[sheetContext.tournamentName, roundHeading].join(' · ')}
        subheading={phaseName && tf('printPhase', { name: phaseName })}
        gameTerms={sheetContext.gameTerms}
      />
    )
  }
  if (printRound && matches.length > 0 && kind === 'sheets') {
    content = (
      <>
        <h1 className={classNames(sharedStyles, styles, 'print-screen-title')}>
          {tf('printSheetsTitle', { round: displayedNumber })}
        </h1>
        {matches.map((match) => (
          <ScoreSheet key={match.id} match={match} context={sheetContext} />
        ))}
      </>
    )
  }

  return (
    <div className={classNames(sharedStyles, styles, 'print-root')}>
      <PrintToolbar roundNumber={roundNumber} kind={kind} />
      <main className={classNames(sharedStyles, styles, 'print-main')}>{content}</main>
    </div>
  )
}
