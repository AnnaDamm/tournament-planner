import type {
  I18nText,
  MatchFormat,
  MatchSide,
  ReportAction,
  ReportEntry,
  ReportState,
  ScoringSettings,
} from '../domain/types'

// The `state` event of the device stream, as the host builds it (serverSelfReportView.ts).

export type PlayerSubmissionView = {
  side: MatchSide
  entry: ReportEntry
  at: string
  submissionId: string
}

export type PlayerReportView = {
  state: ReportState
  /** Past matches only send the state. */
  first?: PlayerSubmissionView
  correction?: PlayerSubmissionView
  /** Set once the time limit for the unanswered entry ran out. */
  overdueNotifiedAt?: string
}

export type PlayerResult = ReportEntry & { walkover?: MatchSide }

export type PlayerMatch = {
  matchId: string
  roundNumber: number
  roundTitle?: I18nText
  label?: string
  group?: string
  side: MatchSide
  /** Empty while a knockout match waits for that side. */
  names: Record<MatchSide, string[]>
  court?: number
  isRoundStarted: boolean
  format: MatchFormat
  startedAt?: string
  predictedStart?: string
  locked?: boolean
  report?: PlayerReportView
  lastAction?: { action: ReportAction; at: string }
  /** Any stored score, also one the organiser has only partly typed. */
  result?: PlayerResult
}

export type PlayerBye = { roundNumber: number; isRoundStarted: boolean }

export type PlayerScoring = Pick<ScoringSettings, 'sport' | 'rules'>

export type PlayerMessageView = {
  id: string
  text: string
  sentAt: string
  /** Whether the organiser has noted that it arrived. */
  delivered?: boolean
}

export type PlayerView = {
  tournamentId: string
  participantId: string
  scoring: PlayerScoring
  matches: PlayerMatch[]
  byes: PlayerBye[]
  /** The unread messages of the organiser, oldest first. */
  messages: PlayerMessageView[]
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isMatch = (value: unknown): value is PlayerMatch => {
  if (!isObject(value) || !isObject(value.names) || !isObject(value.format)) {
    return false
  }
  const { matchId, side, names } = value
  const hasNames = Array.isArray(names.a) && Array.isArray(names.b)
  return typeof matchId === 'string' && (side === 'a' || side === 'b') && hasNames
}

const isMessage = (value: unknown): value is PlayerMessageView =>
  isObject(value) &&
  typeof value.id === 'string' &&
  typeof value.text === 'string' &&
  typeof value.sentAt === 'string'

const withUsableFormat = (match: PlayerMatch): PlayerMatch => {
  const winningGames = Math.max(1, Number(match.format.winningGames) || 1)
  return { ...match, format: { ...match.format, winningGames } }
}

/** Null when the data is not a view this page can show. */
export const parsePlayerView = (data: string): PlayerView | null => {
  try {
    const value: unknown = JSON.parse(data)
    if (!isObject(value) || !isObject(value.scoring) || !Array.isArray(value.matches)) {
      return null
    }
    const { tournamentId, participantId, scoring, matches, byes, messages } = value
    if (typeof tournamentId !== 'string' || typeof participantId !== 'string') {
      return null
    }
    return {
      tournamentId,
      participantId,
      scoring: scoring as PlayerScoring,
      matches: matches.filter(isMatch).map(withUsableFormat),
      byes: Array.isArray(byes) ? (byes.filter(isObject) as PlayerBye[]) : [],
      messages: Array.isArray(messages) ? messages.filter(isMessage) : [],
    }
  } catch {
    // The next state replaces a damaged one.
    return null
  }
}
