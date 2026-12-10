import { useMemo } from 'react'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import styles from './EliminationBracket.module.css'
import { t, tf } from '../../../i18n'
import {
  getDoubleByeParticipantIds,
  isGrandFinalResetNeeded,
} from '../../../domain/phases/elimination/double'
import { getPhaseRounds } from '../../../domain/phases/phaseState'
import type { Round } from '../../../domain/types'
import { useAppSelector } from '../../../storeHooks'
import { selectEvaluationContext, selectTournamentSnapshot } from '../../../tournamentSelectors'
import { BracketFixedNote } from './BracketFixedNote'
import { BracketMatch } from './BracketMatch'

/** Inside a bracket group the group name is the heading, so rounds only carry their own name. */
const getShortTitle = (round: Round) => {
  const title = round.title
  if (!title) {
    return String(round.number)
  }
  if (
    title.key === 'doubleEliminationWinnersRound' ||
    title.key === 'doubleEliminationLosersRound'
  ) {
    return tf('doubleEliminationRound', title.params)
  }
  if (
    title.key === 'doubleEliminationWinnersFinal' ||
    title.key === 'doubleEliminationLosersFinal'
  ) {
    return t('eliminationFinal')
  }
  return tf(title.key, title.params)
}

type Labels = { name: (id: string) => string; matchLabel: (id: string) => string }

/** The double elimination bracket: winners bracket, losers bracket and the grand final. */
export function DoubleEliminationRoundsView({ phaseId }: { phaseId: string }) {
  const snapshot = useAppSelector(selectTournamentSnapshot)
  const ctx = useAppSelector(selectEvaluationContext)
  const rounds = useMemo(() => getPhaseRounds(snapshot, phaseId), [snapshot, phaseId])
  const labels = useMemo<Labels>(() => {
    const names = new Map(snapshot.players.map((player) => [player.id, player.name]))
    const matchLabels = new Map(
      rounds.flatMap((round) => round.matches.map((match) => [match.id, match.label ?? match.id])),
    )
    return {
      name: (id) => names.get(id) ?? id,
      matchLabel: (id) => matchLabels.get(id) ?? id,
    }
  }, [snapshot.players, rounds])
  if (rounds.length === 0) {
    return null
  }
  const resetNeeded = isGrandFinalResetNeeded(ctx.rules, rounds)
  const hasReset = rounds.some((round) =>
    round.matches.some((match) => match.bracket === 'grandFinalReset'),
  )
  const isReset = (round: Round) => round.matches.some((m) => m.bracket === 'grandFinalReset')
  const groups: { id: string; title: string; rounds: Round[] }[] = [
    {
      id: 'winners',
      title: t('doubleEliminationWinnersBracket'),
      rounds: rounds.filter((round) => round.matches[0]?.bracket === 'winners'),
    },
    {
      id: 'losers',
      title: t('doubleEliminationLosersBracket'),
      rounds: rounds.filter((round) => round.matches[0]?.bracket === 'losers'),
    },
    {
      id: 'finals',
      title: '',
      rounds: rounds.filter(
        (round) => round.matches[0]?.bracket === 'final' || (isReset(round) && resetNeeded),
      ),
    },
  ]
  const byes = getDoubleByeParticipantIds(rounds).map(labels.name)
  const Heading = snapshot.phases.length >= 2 ? 'h3' : 'h2'
  const SubHeading = snapshot.phases.length >= 2 ? 'h4' : 'h3'
  const headingId = `bracket-${phaseId}`
  return (
    <section className={classNames(sharedStyles, styles, 'bracket')} aria-labelledby={headingId}>
      <Heading id={headingId} className={classNames(sharedStyles, styles, 'bracket-title')}>
        {t('eliminationBracket')}
      </Heading>
      {groups
        .filter((group) => group.rounds.length > 0)
        .map((group) => {
          const groupId = `${headingId}-${group.id}`
          return (
            <div key={group.id}>
              {group.title && (
                <SubHeading
                  id={groupId}
                  className={classNames(sharedStyles, styles, 'round-title')}
                >
                  {group.title}
                </SubHeading>
              )}
              <div className={classNames(sharedStyles, styles, 'bracket-rounds')}>
                {group.rounds.map((round) => {
                  const titleId = `${headingId}-round-${round.number}`
                  return (
                    <div
                      key={round.number}
                      className={classNames(sharedStyles, styles, 'bracket-round')}
                    >
                      <div id={titleId} className={classNames(sharedStyles, styles, 'round-title')}>
                        {getShortTitle(round)}
                      </div>
                      <ol
                        aria-labelledby={group.title ? `${groupId} ${titleId}` : titleId}
                        className={classNames(sharedStyles, styles, 'matches')}
                      >
                        {round.matches.map((match) => (
                          <BracketMatch
                            key={match.id}
                            round={round}
                            match={match}
                            rules={ctx.rules}
                            labels={labels}
                          />
                        ))}
                      </ol>
                    </div>
                  )
                })}
              </div>
              {group.id === 'winners' && byes.length > 0 && (
                <p className={classNames(sharedStyles, styles, 'byes')}>
                  {tf('eliminationByes', { names: byes.join(', ') })}
                </p>
              )}
              {group.id === 'finals' && hasReset && !resetNeeded && (
                <p className={classNames(sharedStyles, styles, 'byes')}>
                  {t(
                    rounds.some((round) => round.notNeeded)
                      ? 'doubleEliminationResetNotNeededNote'
                      : 'doubleEliminationResetPending',
                  )}
                </p>
              )}
            </div>
          )
        })}
      <BracketFixedNote phaseId={phaseId} />
    </section>
  )
}
