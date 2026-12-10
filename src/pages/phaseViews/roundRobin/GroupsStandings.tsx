import { useMemo } from 'react'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import styles from './GroupsStandings.module.css'
import { locale, t, tf } from '../../../i18n'
import { formatTableDifference, formatTableNumber } from '../../rankings/formatTableNumber'
import { useTerm } from '../../../i18n/useTerm'
import { getGroupStandings } from '../../../domain/phases/roundRobin/groups'
import { canHaveDraws } from '../../../domain/scoring/draws'
import { buildPhaseContext } from '../../../domain/phases/phaseState'
import { useAppSelector } from '../../../storeHooks'
import { selectTournamentSnapshot } from '../../../tournamentSelectors'

const formatDifference = (value: number) => formatTableDifference(value, locale)
const formatNumber = (value: number) => formatTableNumber(value, locale)

/** One table per group, ranked with the tie-breakers of the phase. */
export function GroupsStandings({ phaseId }: { phaseId: string }) {
  const snapshot = useAppSelector(selectTournamentSnapshot)
  const term = useTerm()
  const { groups, drawsPossible, showGames, showPoints } = useMemo(() => {
    const p = buildPhaseContext(snapshot, phaseId)
    if (!p || p.rounds.length === 0) {
      return { groups: [], drawsPossible: false, showGames: false, showPoints: false }
    }
    const { rules } = p.ctx
    return {
      groups: getGroupStandings(p.entrants, p.rounds, p.ctx),
      drawsPossible: canHaveDraws(rules, snapshot, p.rounds),
      showGames: rules.entry !== 'outcome',
      showPoints: rules.entry !== 'single' && rules.entry !== 'outcome',
    }
  }, [snapshot, phaseId])
  if (groups.length === 0) {
    return <p className={classNames(sharedStyles, 'empty')}>{t('phasesNoRounds')}</p>
  }
  return (
    <div className={classNames(sharedStyles, styles, 'groups')}>
      {groups.map(({ group, rows }) => (
        <div key={group} className={classNames(styles, 'group-table')}>
          <table className={classNames(sharedStyles, styles, 'standings')}>
            <caption>{tf('groupsTableCaption', { group })}</caption>
            <thead>
              <tr>
                <th scope="col">{t('groupsPosition')}</th>
                <th scope="col">{t('groupsParticipant')}</th>
                <th scope="col">{t('games')}</th>
                <th scope="col">{t('wins')}</th>
                {drawsPossible && <th scope="col">{t('sportsDrawsHeader')}</th>}
                <th scope="col">{t('losses')}</th>
                {showGames && <th scope="col">{term('gamesHeader')}</th>}
                {showPoints && <th scope="col">{term('pointsHeader')}</th>}
                {drawsPossible && <th scope="col">{t('sportsMatchPointsHeader')}</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.id}>
                  <td>{index + 1}</td>
                  <th scope="row">{row.name}</th>
                  <td>{row.wins + row.draws + row.losses}</td>
                  <td>{row.wins}</td>
                  {drawsPossible && <td>{row.draws}</td>}
                  <td>{row.losses}</td>
                  {showGames && (
                    <td>
                      {row.setsWon}:{row.setsLost} ({formatDifference(row.setsWon - row.setsLost)})
                    </td>
                  )}
                  {showPoints && (
                    <td>
                      {formatNumber(row.scored)}:{formatNumber(row.conceded)} (
                      {formatDifference(row.scored - row.conceded)})
                    </td>
                  )}
                  {drawsPossible && (
                    <td>
                      <b>{formatNumber(row.matchPoints)}</b>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}
