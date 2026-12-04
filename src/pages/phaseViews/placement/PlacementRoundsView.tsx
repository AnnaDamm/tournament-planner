import { useMemo } from 'react'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import styles from '../elimination/EliminationBracket.module.css'
import { t, tf } from '../../../i18n'
import { getPlacesLabel, getWalkovers } from '../../../domain/phases/elimination/placement'
import { getSideLabel } from '../../rounds/sideLabel'
import { getPhaseRounds } from '../../../domain/phases/phaseState'
import type { Match } from '../../../domain/types'
import { useAppSelector } from '../../../storeHooks'
import { selectEvaluationContext, selectTournamentSnapshot } from '../../../tournamentSelectors'
import { BracketMatch } from '../elimination/BracketMatch'

/** The matches of a round grouped by the places they decide, in order of the places. */
const groupByPlaces = (matches: Match[]) => {
  const groups = new Map<string, { label: string; matches: Match[] }>()
  matches.forEach((match) => {
    const label = match.places ? getPlacesLabel(match.places) : ''
    const group = groups.get(label) ?? { label, matches: [] }
    group.matches.push(match)
    groups.set(label, group)
  })
  return [...groups.values()]
}

/** The placement bracket: one column per round, the matches grouped by "Places 5–8". */
export function PlacementRoundsView({ phaseId }: { phaseId: string }) {
  const snapshot = useAppSelector(selectTournamentSnapshot)
  const ctx = useAppSelector(selectEvaluationContext)
  const rounds = useMemo(() => getPhaseRounds(snapshot, phaseId), [snapshot, phaseId])
  const labels = useMemo(() => {
    const names = new Map(snapshot.players.map((player) => [player.id, player.name]))
    const matchLabels = new Map(
      rounds.flatMap((round) => round.matches.map((match) => [match.id, match.label ?? match.id])),
    )
    return {
      name: (id: string) => names.get(id) ?? id,
      matchLabel: (id: string) => matchLabels.get(id) ?? id,
    }
  }, [snapshot.players, rounds])
  if (rounds.length === 0) {
    return null
  }
  const walkovers = getWalkovers(rounds)
  const Heading = snapshot.phases.length >= 2 ? 'h3' : 'h2'
  const headingId = `placement-bracket-${phaseId}`
  return (
    <section className={classNames(sharedStyles, styles, 'bracket')} aria-labelledby={headingId}>
      <Heading id={headingId} className={classNames(sharedStyles, styles, 'bracket-title')}>
        {t('placementBracket')}
      </Heading>
      <div className={classNames(sharedStyles, styles, 'bracket-rounds')}>
        {rounds.map((round) => {
          const titleId = `${headingId}-round-${round.number}`
          return (
            <div key={round.number} className={classNames(sharedStyles, styles, 'bracket-round')}>
              <div id={titleId} className={classNames(sharedStyles, styles, 'round-title')}>
                {round.title ? tf(round.title.key, round.title.params) : round.number}
              </div>
              {groupByPlaces(round.matches).map((group) => {
                const groupId = `${titleId}-${group.label}`
                const names = walkovers
                  .filter(
                    (item) =>
                      item.roundNumber === round.number &&
                      getPlacesLabel(item.places) === group.label,
                  )
                  .map((item) => getSideLabel(item.match, item.side, labels))
                return (
                  <div key={group.label}>
                    <p id={groupId} className={classNames(sharedStyles, styles, 'byes')}>
                      {tf('placementPlaces', { places: group.label })}
                    </p>
                    <ol
                      aria-labelledby={`${titleId} ${groupId}`}
                      className={classNames(sharedStyles, styles, 'matches')}
                    >
                      {group.matches.map((match) => (
                        <BracketMatch
                          key={match.id}
                          round={round}
                          // The places are the heading of the group: keep the box label short.
                          match={{ ...match, label: match.label?.split(' · ')[0] }}
                          rules={ctx.rules}
                          labels={labels}
                        />
                      ))}
                    </ol>
                    {names.length > 0 && (
                      <p className={classNames(sharedStyles, styles, 'byes')}>
                        {tf('placementByes', { names: names.join(', ') })}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </section>
  )
}
