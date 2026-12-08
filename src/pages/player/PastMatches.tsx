import styles from './PlayerMatches.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import type { PlayerBye, PlayerMatch, PlayerScoring } from '../../live/playerView'
import type { MatchProgress } from './matchTexts'
import { PastMatch } from './PastMatch'

type Props = {
  matches: PlayerMatch[]
  byes: PlayerBye[]
  scoring: PlayerScoring
  progressOf: (matchId: string) => MatchProgress
}

/** The own finished matches and byes, newest first. */
export function PastMatches({ matches, byes, scoring, progressOf }: Props) {
  if (matches.length === 0 && byes.length === 0) {
    return null
  }
  return (
    <section className={classNames(styles, 'phone-section')}>
      <h2>{t('phonePastMatches')}</h2>
      <ul className={classNames(styles, 'phone-past')}>
        {matches.map((match) => (
          <PastMatch
            key={match.matchId}
            match={match}
            scoring={scoring}
            progress={progressOf(match.matchId)}
          />
        ))}
        {byes.map(({ roundNumber }) => (
          <li key={`bye-${roundNumber}`}>{tf('phoneBye', { number: roundNumber })}</li>
        ))}
      </ul>
    </section>
  )
}
