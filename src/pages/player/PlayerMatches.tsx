import styles from './PlayerMatches.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import type { PlayerRegistration } from '../../live/playerSession'
import type { PlayerMatch, PlayerView } from '../../live/playerView'
import { MatchCard } from './MatchCard'
import { groupMatches } from './matchModel'
import type { MatchProgress } from './matchTexts'
import { PastMatches } from './PastMatches'
import type { PhoneServices } from './phoneServices'
import { useStatusNews } from './useStatusNews'

type Props = {
  services: PhoneServices
  progressOf: (matchId: string) => MatchProgress
  registration: PlayerRegistration
  view: PlayerView
  /** Matches whose news the banner announces already. */
  alertedMatchIds: string[]
  onFocusLost: () => void
}

/** The matches of the player: running ones first, then the next one and the finished ones. */
export function PlayerMatches(props: Props) {
  const { services, progressOf, registration, view, onFocusLost } = props
  const news = useStatusNews(view, progressOf, props.alertedMatchIds)
  const { current, next, past } = groupMatches(view)
  const comingByes = view.byes.filter((bye) => !bye.isRoundStarted)
  const pastByes = view.byes.filter((bye) => bye.isRoundStarted).toReversed()

  const card = (match: PlayerMatch) => (
    <MatchCard
      key={match.matchId}
      match={match}
      scoring={view.scoring}
      progress={progressOf(match.matchId)}
      onSend={(sent, kind, entry) =>
        void services.sender.submit(registration, sent, { kind, entry })
      }
      onGone={onFocusLost}
    />
  )

  return (
    <>
      {/* Always rendered so screen readers announce changes, also of cards that moved. */}
      <output className={classNames(sharedStyles, 'sr-only')}>{news}</output>
      {current.length > 0 && (
        <section className={classNames(styles, 'phone-section')}>
          <h2>{t('phoneCurrentMatches')}</h2>
          {current.map(card)}
        </section>
      )}
      {(next || comingByes.length > 0) && (
        <section className={classNames(styles, 'phone-section')}>
          <h2>{t('phoneNextMatch')}</h2>
          {next && card(next)}
          {comingByes.map(({ roundNumber }) => (
            <p key={roundNumber}>{tf('phoneBye', { number: roundNumber })}</p>
          ))}
        </section>
      )}
      {current.length === 0 && !next && comingByes.length === 0 && <p>{t('phoneNoOpenMatch')}</p>}
      <PastMatches matches={past} byes={pastByes} scoring={view.scoring} progressOf={progressOf} />
    </>
  )
}
