import styles from './PlayerMatches.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import type { Pairing } from '../../domain/selfReport/machineTypes'
import type { MatchSide, ReportEntry } from '../../domain/types'
import { outcomeMessages } from './matchTexts'
import { describeFromSide } from './resultDraft'

type Props = {
  title: string
  pairing: Pairing
  entry: ReportEntry
  side: MatchSide
}

/** A result in the player's words: the own score always comes first. */
export function ResultSummary({ title, pairing, entry, side }: Props) {
  const { outcome, games } = describeFromSide(pairing, entry, side)
  const score = games.map(({ own, other }) => `${own} : ${other}`).join(', ')
  return (
    <p className={classNames(styles, 'phone-summary')}>
      <span>{title}</span>
      {outcome && <strong>{t(outcomeMessages[outcome])}</strong>}
      {score && <span>{tf('phoneScoreYouFirst', { score })}</span>}
    </p>
  )
}
