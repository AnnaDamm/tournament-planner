import type { MessageKey } from '../../i18n'
import type { EvaluationContext } from '../evaluation'
import type {
  Match,
  Participant,
  ParticipantId,
  Phase,
  PhaseModeId,
  PhaseTransition,
  Round,
  RoundStanding,
  TeamSettings,
} from '../types'

export type PhaseCapabilities = {
  manualRounds: boolean
  reroll: boolean
  rerollBye: boolean
  swapParticipants: boolean
  fillUnknown: boolean
  /** Sides of later matches are filled in from earlier results (knockout): no scores before. */
  resolvesRounds?: boolean
}

/** Used for rounds whose phase is unknown: nothing can be edited. */
export const noCapabilities: PhaseCapabilities = {
  manualRounds: false,
  reroll: false,
  rerollBye: false,
  swapParticipants: false,
  fillUnknown: false,
}

export type PhaseContext<C> = {
  phase: Phase & { config: C }
  phaseIndex: number
  entrants: Participant[] // seed order, incl. withdrawn (filtered inside, as before)
  rounds: Round[] // this phase's rounds, ordered
  ctx: EvaluationContext
  /** Team settings when the participants are teams (a mode may plan per-round teams). */
  teams?: TeamSettings
}

export type RoundPlan = {
  bye: ParticipantId | null
  matches: Match[]
  standings?: RoundStanding[]
  /** Teams drawn every round: the people sitting out when the number of teams is odd. */
  rest?: ParticipantId[]
}

export type Placement = {
  participantId: ParticipantId
  place: number
  placeTo?: number
  group?: string
}

/** Participants of a round that have no match but no bye either (shown as a label). */
export type RoundRest = {
  labelKey: MessageKey
  params: Record<string, string | number>
  participantIds: ParticipantId[]
}

export type PhaseMode<C> = {
  id: PhaseModeId
  labelKey: MessageKey
  capabilities: PhaseCapabilities
  defaultConfig(): C
  parseConfig(raw: unknown): C | null
  initPhase(p: PhaseContext<C>, firstRoundNumber: number): Round[] // swiss: []; KO: full bracket
  createRound?(p: PhaseContext<C>, number: number): Round | null // manualRounds only
  planRound(p: PhaseContext<C>, round: Round, opts?: { preferredBye?: string }): RoundPlan
  fillUnknown?(p: PhaseContext<C>, round: Round): Round
  rerollBye?(p: PhaseContext<C>, round: Round): Round
  /** Capabilities that depend on the phase config (for example a deterministic bye rule). */
  getCapabilities?(config: C): PhaseCapabilities
  resolveRounds?(p: PhaseContext<C>): Round[] // after any result change: fill sources (KO advancement)
  /** Ids of matches whose scores conflict with the resolution (see resolveRounds). */
  getResolveConflicts?(p: PhaseContext<C>): string[]
  isComplete(p: PhaseContext<C>): boolean
  /** False when the phase plans a fixed number of rounds that all exist (manualRounds only). */
  canCreateRound?(p: PhaseContext<C>): boolean
  /** The planned number of rounds of a phase config, when it has one (shown as "round x of y"). */
  getPlannedRounds?(config: C): number | undefined
  /**
   * The config of a phase that already has rounds after applying the settings that stay editable
   * (for example raising the planned rounds). Returns `stored` itself when nothing changes.
   */
  mergeLockedConfig?(stored: C, draft: C, playedRounds: number): C
  getPlacements(p: PhaseContext<C>): Placement[] // table + transitions
  /** Who rests in a round without a bye (for example in odd groups); derived, never stored. */
  getRoundRests?(p: PhaseContext<C>, round: Round): RoundRest[]
}

export type TransitionResolver = (
  prev: PhaseContext<unknown>,
  placements: Placement[],
  transition: PhaseTransition,
) => ParticipantId[]
