import { t, tf } from '../../i18n'
import type { PlayerMatch, PlayerScoring } from '../../live/playerView'
import { toPairing } from './matchModel'
import { describeRound, describeStatus, opponentName, type MatchProgress } from './matchTexts'
import { ResultSummary } from './ResultSummary'

type Props = { match: PlayerMatch; scoring: PlayerScoring; progress: MatchProgress }

const resultTitle = ({ result, report }: PlayerMatch) => {
  if (result?.walkover) {
    return t('phoneWalkover')
  }
  const isAgreed = report?.state === 'confirmed' || report?.state === 'accepted'
  return t(isAgreed ? 'phoneConfirmedByBoth' : 'phoneResult')
}

export function PastMatch({ match, scoring, progress }: Props) {
  const dropped = progress.dropped ? describeStatus(match, scoring, progress).slice(1) : []
  return (
    <li>
      <h3>{tf('phoneAgainst', { name: opponentName(match) })}</h3>
      <p>{describeRound(match)}</p>
      <ResultSummary
        title={resultTitle(match)}
        pairing={toPairing(match, scoring)}
        entry={match.result ?? {}}
        side={match.side}
      />
      {dropped.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </li>
  )
}
