import styles from './PlayerMatches.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'
import type { PlayerMatch } from '../../live/playerView'
import { describeRound, describeStart } from './matchTexts'

/** Where and when the match is played. */
export function MatchFacts({ match }: { match: PlayerMatch }) {
  const team = match.names[match.side]
  return (
    <>
      <p>{describeRound(match)}</p>
      <dl className={classNames(styles, 'phone-match-facts')}>
        <dt>{t('court')}</dt>
        <dd>{match.court ?? t('phoneCourtOpen')}</dd>
        <dt>{t('phoneStart')}</dt>
        <dd>{describeStart(match)}</dd>
        {team.length > 1 && (
          <>
            <dt>{t('phoneYourTeam')}</dt>
            <dd>{team.join(' & ')}</dd>
          </>
        )}
      </dl>
    </>
  )
}
