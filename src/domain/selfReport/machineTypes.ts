import type { ScoringRules } from '../scoring/types'
import type {
  Match,
  MatchFormat,
  MatchReport,
  ParticipantId,
  ReportEntry,
  ReportLogEntry,
} from '../types'

export type PlayerAction = 'report' | 'confirm' | 'accept' | 'reject'

export type PlayerEvent = {
  type: PlayerAction
  participantId: ParticipantId
  submissionId: string
  /** The reported values; for confirm and accept, the values the player saw and agrees to. */
  entry?: ReportEntry
  /** When the server received it. */
  at: string
}

export type OrganiserEvent = {
  /**
   * `organiserResult` is for every change the organiser makes to the score of a match, also
   * removing it. It must not be sent for the change an `applyResult` effect asks for.
   */
  type: 'organiserResult' | 'discard' | 'lock' | 'unlock'
  at: string
}

export type SystemEvent = {
  /**
   * `overdueCheck`: the clock moved on. `pairingChanged`: the match was deleted, rerolled or got
   * other sides, so its report belongs to a pairing that no longer exists.
   */
  type: 'overdueCheck' | 'pairingChanged'
  at: string
}

export type MachineEvent = PlayerEvent | OrganiserEvent | SystemEvent

/** A match as it is in the tournament at the time of the event. */
export type Pairing = {
  match: Match
  isRoundStarted: boolean
  format: MatchFormat
  rules: ScoringRules
  /** Whether storing this match would contradict a later one, e.g. a scored knockout match. */
  isResultBlocked: (match: Match) => boolean
}

export type MachineContext = {
  matchId: string
  isSelfReportingEnabled: boolean
  overdueMinutes?: number
  /** Undefined when the match no longer exists. */
  pairing?: Pairing
}

export type PlayerNotice =
  | 'confirmRequested'
  | 'correctionRequested'
  | 'resultAccepted'
  | 'comeToDesk'
  | 'reminder'
  | 'finalResult'
  | 'reportDiscarded'
  | 'organiserHandling'

export type OrganiserNotice =
  /** Information only. */
  | 'resultConfirmed'
  | 'correctionAccepted'
  | 'overdue'
  /** These two need the organiser: the match is locked until it is handled. */
  | 'conflict'
  | 'resultBlocked'

export type Effect =
  /** Store this match like a score the organiser typed in. */
  | { type: 'applyResult'; match: Match }
  | { type: 'notifyOrganiser'; notice: OrganiserNotice }
  | { type: 'notifyPlayers'; to: ParticipantId[]; notice: PlayerNotice }
  | { type: 'log'; entry: ReportLogEntry }

export type Refusal =
  | 'unknown-match'
  | 'disabled'
  | 'not-your-match'
  | 'locked'
  | 'has-result'
  | 'not-started'
  | 'sides-unknown'
  | 'invalid-entry'
  /** The values the player agrees to are no longer the current ones. */
  | 'stale-entry'
  /** The action does not fit the state of the report or the side of the player. */
  | 'not-allowed'

export type Transition = {
  /** The same object as before when nothing changed; undefined when there is no report. */
  report: MatchReport | undefined
  effects: Effect[]
  /** Why a player action was not accepted. A harmless repeat has no refusal. */
  refusal?: Refusal
}
