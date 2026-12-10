import {
  compareRankingParticipants,
  getRoundMatchResult,
  type EvaluationContext,
  getRankingParticipants,
} from '../../tournament'
import { getParticipantSide } from '../../domain/participants'
import { locale } from '../../i18n'
import { formatTableDifference, formatTableNumber } from '../rankings/formatTableNumber'
import type { Match, Participant, Round } from '../../tournamentTypes'

export type ComparisonPlayer = {
  id: string
  name: string
  position: number
  wins: number
  draws: number
  losses: number
  played: number
  setsWon: number
  setsLost: number
  scored: number
  conceded: number
}

export type DirectStats = Pick<
  ComparisonPlayer,
  'played' | 'wins' | 'draws' | 'losses' | 'setsWon' | 'setsLost' | 'scored' | 'conceded'
>

export const emptyDirectStats = (): DirectStats => ({
  played: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  setsWon: 0,
  setsLost: 0,
  scored: 0,
  conceded: 0,
})

export const getStats = (players: Participant[], rounds: Round[], ctx: EvaluationContext) => {
  const ranking = getRankingParticipants(players, rounds, ctx).sort(compareRankingParticipants)
  return new Map<string, ComparisonPlayer>(
    ranking.map((player, position) => [
      player.id,
      {
        id: player.id,
        name: player.name,
        position: position + 1,
        wins: player.wins,
        draws: player.draws,
        losses: player.losses,
        played: player.wins + player.draws + player.losses,
        setsWon: player.setsWon,
        setsLost: player.setsLost,
        scored: player.scored,
        conceded: player.conceded,
      },
    ]),
  )
}

/** Opponents on different sides (also within drawn teams); partners are not head-to-head. */
export const isMatchBetween = (match: Match, firstId: string, secondId: string) => {
  const first = getParticipantSide(match, firstId)
  const second = getParticipantSide(match, secondId)
  return first !== null && second !== null && first !== second
}

export const getDirectStats = (
  ctx: EvaluationContext,
  firstId: string,
  secondId: string,
  rounds: Round[],
): [DirectStats, DirectStats] => {
  const stats: [DirectStats, DirectStats] = [emptyDirectStats(), emptyDirectStats()]
  rounds.forEach((round) => {
    round.matches
      .filter((match) => isMatchBetween(match, firstId, secondId))
      .forEach((match) => {
        const result = getRoundMatchResult(ctx, round, match)
        if (!result) {
          return
        }
        const firstSide = getParticipantSide(match, firstId)
        const first = stats[0]
        const second = stats[1]
        first.played += 1
        second.played += 1
        if (result.outcome === 'draw') {
          first.draws += 1
          second.draws += 1
        } else if (result.outcome === firstSide) {
          first.wins += 1
          second.losses += 1
        } else if (result.outcome === (firstSide === 'a' ? 'b' : 'a')) {
          first.losses += 1
          second.wins += 1
        }
        const firstIsA = firstSide === 'a'
        const [firstGames, secondGames] = firstIsA
          ? [result.gamesA, result.gamesB]
          : [result.gamesB, result.gamesA]
        const [firstPoints, secondPoints] = firstIsA
          ? [result.pointsA, result.pointsB]
          : [result.pointsB, result.pointsA]
        first.scored += firstPoints
        first.conceded += secondPoints
        second.scored += secondPoints
        second.conceded += firstPoints
        first.setsWon += firstGames
        first.setsLost += secondGames
        second.setsWon += secondGames
        second.setsLost += firstGames
      })
  })
  return stats
}

export const formatDifference = (value: number) => formatTableDifference(value, locale)

export const formatRecord = (player: ComparisonPlayer | DirectStats) =>
  `${player.wins}:${player.losses}`
export const formatSets = (player: ComparisonPlayer | DirectStats) =>
  `${player.setsWon}:${player.setsLost}`
export const formatPoints = (player: ComparisonPlayer | DirectStats) =>
  `${formatTableNumber(player.scored, locale)}:${formatTableNumber(player.conceded, locale)}`
