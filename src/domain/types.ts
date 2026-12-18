import type { MessageKey } from '../i18n'
import type { RatingDirection, ScoringRuleId, SportId, TieBreakerId } from './idTypes'
import type { Refusal } from './selfReport/refusal'

export type ParticipantId = string
export type Member = { id: string; name: string }
export type Participant = {
  id: ParticipantId
  name: string
  withdrawn?: boolean
  /** Present before the start; only used while the tournament has the check-in setting on. */
  checkedIn?: boolean
  members?: Member[]
  /** Optional strength (Elo, DWZ, LK, ...) used to seed the table; see TournamentSettings. */
  rating?: number
}

export type GameScore = { a: string; b: string }
export type SetScore = GameScore // legacy alias

export type MatchOutcome = 'a' | 'b' | 'draw'

export type MatchSource =
  | { kind: 'winner' | 'loser'; matchId: string }
  | { kind: 'seed'; seed: number } // 1-based seed within the phase entrants
  | { kind: 'groupRank'; group: string; rank: number }

export type MatchFormat = {
  winningGames: number // games needed to win (best of 2n-1); 1..99
  fixedGames?: number // play exactly N games (draw possible); overrides winningGames
  gamePoints?: number // target per game (21, 25, 501, ...); informational + bye credit default
  noDraws?: boolean // m4/scoring-sports: a winner is required (knockout); overrides draws
}

export type Match = {
  id: string
  a: ParticipantId
  b: ParticipantId
  scoreA: string
  scoreB: string
  court?: number
  sets?: GameScore[]
  predictedStart?: string
  startedAt?: string
  format?: Partial<MatchFormat> // per-match override
  outcome?: MatchOutcome // only for score-less rules
  walkover?: 'a' | 'b' // that side wins without playing; the scoring rules generate the result
  walkoverAuto?: true // the walkover was set when the other side withdrew (undone on re-entry)
  walkoverDismissed?: true // the organiser took an automatic walkover back: do not award it again
  label?: string // 'M3', 'QF1' (language-neutral)
  group?: string // group label 'A'
  bracket?: 'winners' | 'losers' | 'final' | 'grandFinalReset' | 'thirdPlace' | 'placement'
  places?: [number, number] // placement range decided by this match
  sourceA?: MatchSource
  sourceB?: MatchSource
  lineupA?: ParticipantId[] // per-round drawn teams
  lineupB?: ParticipantId[]
}

export type RoundStanding = {
  participantId: ParticipantId
  wins: number
  draws?: number
  losses: number
  scored: number
  conceded: number
  setsWon: number
  setsLost: number
}

export type I18nText = { key: MessageKey; params?: Record<string, string | number> }

export type Round = {
  number: number // GLOBAL, 1-based, unique across phases (court/schedule code keys on it)
  phaseId: string
  title?: I18nText
  predictedStart?: string
  startedAt?: string
  bye?: ParticipantId | null
  format: MatchFormat
  courtCount?: number
  matches: Match[]
  standings?: RoundStanding[]
  rest?: ParticipantId[] // teams: people sitting out when the drawn teams are odd in number
  notNeeded?: boolean // doubleElimination: the grand final reset is decided to be not played
  /** Minutes the organiser added to the round time limit. */
  extraMinutes?: number
}

export type PhaseModeId =
  'swiss' | 'roundRobin' | 'singleElimination' | 'doubleElimination' | 'placement'

export type PhaseTransition =
  | { kind: 'all' }
  | { kind: 'topN'; count: number }
  | { kind: 'topNPerGroup'; count: number; bestRemaining?: number }

export type Phase = {
  id: string
  name: string // '' shows the mode label
  mode: PhaseModeId
  config: unknown // validated by phaseModes[mode].parseConfig
  format?: MatchFormat // default for new rounds of this phase
  tieBreakers?: TieBreakerId[] // overrides the tournament list
  entry: PhaseTransition // ignored for the first phase
  entrants?: ParticipantId[] // seeded order, frozen when the phase starts
  startedAt?: string
}

export type ScoringSettings = {
  sport: SportId
  format: MatchFormat
  matchPoints: { win: number; draw: number; loss: number } // default 1 / 0.5 / 0
  rules?: ScoringRuleId // m4/scoring-sports: overrides the rules of the sport (only where it offers them)
}

export type TeamSettings = { mode: 'fixed' | 'drawOnce' | 'drawEachRound'; teamSize: number }

export type TournamentSettings = {
  tournamentName: string
  participantType: 'players' | 'teams'
  courtCount: number
  expectedDurationMinutes: number
  breakBetweenMatchesMinutes: number
  scheduledStart: string
  /** Withdrawing counts the open matches of started rounds as walkovers for the opponents; unset = on. */
  autoWalkoverOnWithdrawal?: boolean
  /** Participants are checked in before the start; those who are not get withdrawn. Unset = off. */
  checkInBeforeStart?: boolean
  /** Which end of the ratings is the strong one (a German LK is better when lower). Unset = higher. */
  ratingDirection?: RatingDirection
  /** Minutes per round shown as a countdown from the round start. Unset = no time limit. */
  roundTimeLimitMinutes?: number
  /** Players report the results of their own matches from their phones. Unset = off. */
  selfReportingEnabled?: boolean
  /** Players sign themselves up by QR code before the first round starts. Unset = on. */
  selfSignupEnabled?: boolean
  /** Every sign-up waits for the organiser's decision before the person is added. Unset = off. */
  selfSignupApproval?: boolean
  /** Sign-ups are also taken after the first round has started, always with approval. Unset = off. */
  selfSignupAfterStart?: boolean
  /** Minutes after which a report only one side acted on counts as overdue. Unset = never. */
  reportOverdueMinutes?: number
  scoring: ScoringSettings
  tieBreakers: TieBreakerId[]
  teams: TeamSettings
  phases: Phase[]
}

export type DeviceRegistration = {
  deviceId: string
  keyHash: string // sha256 hex of the device key; the key itself is never stored
  pairedAt: string
  revokedAt?: string
  label?: string // short description of the browser
}

export type MatchSide = 'a' | 'b'

export type ReportState =
  'open' | 'reported' | 'corrected' | 'confirmed' | 'accepted' | 'conflict' | 'closed'

export type ReportEntry = {
  sets?: GameScore[]
  scoreA?: string
  scoreB?: string
  outcome?: MatchOutcome
}

export type ReportSubmission = {
  side: MatchSide
  by: ParticipantId
  entry: ReportEntry
  at: string
  submissionId: string
}

/**
 * Valid combinations; the parser drops reports that break them.
 *
 * | state     | first    | correction | closedAt |
 * |-----------|----------|------------|----------|
 * | open      | none     | none       | none     |
 * | reported  | required | none       | none     |
 * | corrected | required | required   | none     |
 * | confirmed | required | none       | none     |
 * | accepted  | required | required   | none     |
 * | conflict  | required | optional   | none     |
 * | closed    | optional | optional   | required |
 *
 * `locked` is the organiser's or a conflict's lock and may be set in every state. An `open`
 * report has no submission and only exists to hold that lock, so there it is required.
 * A correction never exists without a first submission.
 */
export type MatchReport = {
  state: ReportState
  first?: ReportSubmission
  correction?: ReportSubmission
  /** Who played whom when the first values arrived; a changed pairing makes the report stale. */
  sides?: Record<MatchSide, ParticipantId[]>
  /**
   * Used submissions that are neither `first` nor `correction`: earlier ones of a side that sent
   * again, so a late copy cannot bring one back, and the one that caused a conflict, so its repeat
   * is recognised.
   */
  superseded?: Pick<ReportSubmission, 'by' | 'submissionId'>[]
  locked?: true
  /** The organiser locked on purpose (not a conflict): only the organiser takes it back. */
  lockedByOrganiser?: true
  overdueNotifiedAt?: string
  closedAt?: string
}

export type ReportAction =
  | 'report'
  | 'correct'
  | 'confirm'
  | 'accept'
  | 'reject'
  | 'overdue'
  | 'blocked'
  | 'organiserResult'
  | 'discard'
  | 'lock'
  | 'unlock'
  | 'pairingChanged'

export type ReportActor =
  { kind: 'organiser' } | { kind: 'system' } | { kind: 'player'; id: ParticipantId }

export type ReportLogEntry = {
  at: string
  actor: ReportActor
  action: ReportAction
  matchId: string
}

export type PlayerMessage = {
  id: string
  to: ParticipantId
  text: string
  sentAt: string
  deliveredAt?: string
  readAt?: string
}

/**
 * A player action the organiser's state machine did not accept, kept so the phone can learn it.
 * It holds no entry values, only what the phone needs to match it with its own submission.
 */
export type RefusedSubmission = {
  participantId: ParticipantId
  matchId: string
  submissionId: string
  reason: Refusal
  at: string
}

/** The private part of player self-reporting: never broadcast to viewers. */
export type SelfReportState = {
  devices: Record<ParticipantId, DeviceRegistration[]>
  reports: Record<string, MatchReport> // by match id
  log: ReportLogEntry[]
  messages: PlayerMessage[]
  /** Only ever grows, so a revocation survives when the revoked registration is trimmed away. */
  revokedDeviceIds: string[]
  /** The newest refusals, oldest first and capped; see refusals.ts. Unset while there are none. */
  refusals?: RefusedSubmission[]
}

export type TournamentSnapshot = TournamentSettings & {
  version: 2
  id: string
  players: Participant[]
  rounds: Round[] // flat, ordered, each tagged with phaseId
  selfReport?: SelfReportState
}
