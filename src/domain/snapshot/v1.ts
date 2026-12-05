import { isFiniteNumber, isRecord } from './guards'

/** The v1 snapshot shape, kept for parsing, migration and the golden tests. */
export type V1Participant = {
  id: string
  name: string
  wins: number
  losses: number
  scored: number
  conceded: number
  setsWon?: number
  setsLost?: number
  withdrawn?: boolean
}
export type V1SetScore = { a: string; b: string }
export type V1Match = {
  id: string
  a: string
  b: string
  scoreA: string
  scoreB: string
  court?: number
  sets?: V1SetScore[]
  predictedStart?: string
  startedAt?: string
}
export type V1RoundStanding = {
  participantId: string
  wins: number
  losses: number
  scored: number
  conceded: number
  setsWon: number
  setsLost: number
}
export type V1Round = {
  number: number
  predictedStart?: string
  startedAt?: string
  bye?: string | null
  winningGames: number
  courtCount?: number
  matches: V1Match[]
  standings?: V1RoundStanding[]
}
export type V1TournamentSnapshot = {
  version: 1
  tournamentName: string
  participantType: 'players' | 'teams'
  courtCount: number
  defaultWinningGames: number
  defaultSetPoints: number
  expectedDurationMinutes: number
  breakBetweenMatchesMinutes: number
  scheduledStart: string
  players: V1Participant[]
  rounds: V1Round[]
}

const isParticipant = (value: unknown): value is V1Participant =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string' &&
  isFiniteNumber(value.wins) &&
  isFiniteNumber(value.losses) &&
  isFiniteNumber(value.scored) &&
  isFiniteNumber(value.conceded)

const isOptionalString = (value: unknown) => value === undefined || typeof value === 'string'

const isOptionalCourt = (value: unknown) =>
  value === undefined || (isFiniteNumber(value) && Number.isInteger(value) && value >= 1)

const isStringSet = (set: unknown) =>
  isRecord(set) && typeof set.a === 'string' && typeof set.b === 'string'

const isOptionalSets = (value: unknown) =>
  value === undefined || (Array.isArray(value) && value.every(isStringSet))

export const isV1Match = (value: unknown): value is V1Match =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.a === 'string' &&
  typeof value.b === 'string' &&
  typeof value.scoreA === 'string' &&
  typeof value.scoreB === 'string' &&
  isOptionalCourt(value.court) &&
  isOptionalString(value.predictedStart) &&
  isOptionalString(value.startedAt) &&
  isOptionalSets(value.sets)

const isRound = (value: unknown): value is V1Round =>
  isRecord(value) &&
  isFiniteNumber(value.number) &&
  isOptionalString(value.predictedStart) &&
  isFiniteNumber(value.winningGames) &&
  Array.isArray(value.matches) &&
  value.matches.every(isV1Match) &&
  (value.courtCount === undefined || isFiniteNumber(value.courtCount))

type V1Core = {
  players: V1Participant[]
  rounds: V1Round[]
  participantType: 'players' | 'teams'
  courtCount: number
  defaultWinningGames: number
}

/** The required parts of a version 1 snapshot (lists and numbers that must be valid). */
const hasV1Core = (value: Record<string, unknown>): value is Record<string, unknown> & V1Core =>
  Array.isArray(value.players) &&
  value.players.every(isParticipant) &&
  Array.isArray(value.rounds) &&
  value.rounds.every(isRound) &&
  (value.participantType === 'players' || value.participantType === 'teams') &&
  isFiniteNumber(value.courtCount) &&
  isFiniteNumber(value.defaultWinningGames) &&
  (value.defaultSetPoints === undefined || isFiniteNumber(value.defaultSetPoints))

/** A whole number of at least `min`, or the fallback when the value is no number. */
const wholeNumberOr = (value: unknown, fallback: number, min: number) =>
  typeof value === 'number' ? Math.max(min, Math.floor(value)) : fallback

export const parseV1Snapshot = (value: unknown): V1TournamentSnapshot | null => {
  if (!isRecord(value)) {
    return null
  }
  if (value.version !== undefined && value.version !== 1) {
    return null
  }
  if (!hasV1Core(value)) {
    return null
  }

  const tournamentName = typeof value.tournamentName === 'string' ? value.tournamentName.trim() : ''
  if (!tournamentName) {
    return null
  }

  return {
    version: 1,
    tournamentName,
    players: value.players,
    rounds: value.rounds,
    participantType: value.participantType,
    courtCount: Math.max(1, Math.floor(value.courtCount)),
    defaultWinningGames: Math.min(99, Math.max(1, Math.floor(value.defaultWinningGames))),
    defaultSetPoints: wholeNumberOr(value.defaultSetPoints, 21, 1),
    expectedDurationMinutes: wholeNumberOr(value.expectedDurationMinutes, 25, 1),
    breakBetweenMatchesMinutes: wholeNumberOr(value.breakBetweenMatchesMinutes, 5, 0),
    scheduledStart: typeof value.scheduledStart === 'string' ? value.scheduledStart : '',
  }
}
