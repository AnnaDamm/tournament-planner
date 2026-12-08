import type { MessageKey } from '../../i18n'
import type { TieBreakerId } from '../idTypes'
import type { EvaluationContext } from '../evaluation'
import type { MatchResult } from '../scoring/types'
import type { TieBreakerTermKey } from '../sports/types'
import type { Match, Participant, ParticipantId, Round, RoundStanding } from '../types'

export type { TieBreakerId }

export type CountedResult =
  | { roundNumber: number; kind: 'match'; match: Match; result: MatchResult }
  | { roundNumber: number; kind: 'bye'; participantId: ParticipantId }

export type RankingInput = {
  participants: Participant[]
  rounds: Round[] // counted rounds (phase-local)
  standings: Map<ParticipantId, RoundStanding & { matchPoints: number }>
  results: CountedResult[]
  ctx: EvaluationContext
}

/** For every participant, everyone tied with them (themselves included) on match points and all earlier tie-breakers. */
export type TiedGroups = Map<ParticipantId, ParticipantId[]>

export type TieBreaker = {
  id: TieBreakerId
  labelKey: MessageKey
  descriptionKey: MessageKey
  /** Sport-specific wording; it takes precedence over `labelKey` and `descriptionKey`. */
  labelTerm?: TieBreakerTermKey
  descriptionTerm?: TieBreakerTermKey
  // Normalised: HIGHER IS BETTER. Most criteria ignore the tied groups; head-to-head needs them.
  compute(input: RankingInput, tiedGroups: TiedGroups): Map<ParticipantId, number>
}

export type RankingParticipant = Participant &
  Required<Omit<RoundStanding, 'participantId'>> & {
    matchPoints: number
    lastLossRound: number
    tieBreakValues: number[]
  }
