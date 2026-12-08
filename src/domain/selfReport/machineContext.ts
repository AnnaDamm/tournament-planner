import { getMatchFormat } from '../format'
import { introducesConflict } from '../phases/resolutionConflicts'
import { resolveScoringRules } from '../sports/registry'
import type { Match, Round, TournamentSnapshot } from '../types'
import type { MachineContext, Pairing } from './machineTypes'

const buildPairing = (snapshot: TournamentSnapshot, round: Round, match: Match): Pairing => {
  const isResultBlocked = (updated: Match) => {
    const matches = round.matches.map((item) => (item.id === updated.id ? updated : item))
    const rounds = snapshot.rounds.map((item) => (item === round ? { ...item, matches } : item))
    return introducesConflict(snapshot, rounds)
  }
  return {
    match,
    isRoundStarted: round.startedAt !== undefined,
    format: getMatchFormat(round, match),
    rules: resolveScoringRules(snapshot.scoring),
    isResultBlocked,
  }
}

const findPairing = (snapshot: TournamentSnapshot, matchId: string) => {
  for (const round of snapshot.rounds) {
    const match = round.matches.find((item) => item.id === matchId)
    if (match) {
      return buildPairing(snapshot, round, match)
    }
  }
  return undefined
}

/** What the state machine needs to know about the tournament for events of this match. */
export const buildMachineContext = (
  snapshot: TournamentSnapshot,
  matchId: string,
): MachineContext => ({
  matchId,
  isSelfReportingEnabled: snapshot.selfReportingEnabled === true,
  overdueMinutes: snapshot.reportOverdueMinutes,
  pairing: findPairing(snapshot, matchId),
})
