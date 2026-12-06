import styles from './PrintPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'
import { ScoreTable } from './ScoreTable'
import { SheetFacts } from './SheetFacts'
import { SheetSignatures } from './SheetSignatures'
import { WinnerField } from './WinnerField'
import type { PrintMatch } from './printSheetData'

export type SheetContext = {
  tournamentName: string
  roundHeading: string
  phaseName: string
  /** The sport's word for one game ("Set", "Frame") and its plural. */
  gameLabel: string
  gamesTerm: string
}

type Props = {
  match: PrintMatch
  context: SheetContext
}

const classes = (names: string) => classNames(sharedStyles, styles, names)

/** One score sheet for a match: empty boxes for every game, the winner and signatures. */
export function ScoreSheet({ match, context }: Props) {
  const headingId = `print-sheet-${match.id}`
  const kicker = [context.tournamentName, context.roundHeading, context.phaseName]
  return (
    <section aria-labelledby={headingId} className={classes('sheet')}>
      <p className={classes('sheet-kicker')}>{kicker.filter(Boolean).join(' · ')}</p>
      <h2 id={headingId} className={classes('sheet-title')}>
        {match.sideA} <span className={classes('sheet-versus')}>{t('versus')}</span> {match.sideB}
      </h2>
      <SheetFacts match={match} gamesTerm={context.gamesTerm} />
      <ScoreTable match={match} gameLabel={context.gameLabel} />
      <WinnerField match={match} />
      <SheetSignatures match={match} />
    </section>
  )
}
