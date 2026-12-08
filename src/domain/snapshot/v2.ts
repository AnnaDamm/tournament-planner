import { createDefaultSettingsParts, DEFAULT_PHASE_ID } from '../defaults'
import { clampFormat } from '../format'
import { createId } from '../ids'
import { getPhaseMode } from '../phases/registry'
import { DEFAULT_TIE_BREAKERS, tieBreakers } from '../ranking/registry'
import type { TieBreakerId } from '../ranking/types'
import { getSport } from '../sports/registry'
import type { SportId } from '../sports/types'
import { parseTeamSettings } from '../teams/settings'
import type {
  Match,
  Participant,
  Phase,
  PhaseModeId,
  PhaseTransition,
  Round,
  ScoringSettings,
  TournamentSnapshot,
} from '../types'
import { parseRoundExtraMinutes, parseRoundTimeLimitSetting } from './countdownFields'
import { parseRatingDirectionSetting, parseRatingField } from './ratingFields'
import { isFiniteNumber, isRecord } from './guards'
import { parseRoundTitle } from './roundTitle'
import { parseSelfReportField, parseSelfReportSettings } from './selfReportFields'
import {
  areRoundStandings,
  isMatch,
  isStringArray,
  isWholeNumberIn,
  MAX_COURTS,
  MAX_MATCHES_PER_ROUND,
  MAX_MEMBERS,
  normalizeMatch,
  MAX_MINUTES,
  MAX_PARTICIPANTS,
  MAX_PHASES,
  MAX_ROUNDS,
} from './shape'

const sportIds: SportId[] = [
  'other',
  'badminton',
  'volleyball',
  'football',
  'esports',
  'snooker',
  'darts',
]
// Every registered tie-breaker is accepted; unknown ids are dropped when parsing.
const tieBreakerIds = Object.keys(tieBreakers) as TieBreakerId[]
const modeIds: PhaseModeId[] = [
  'swiss',
  'roundRobin',
  'singleElimination',
  'doubleElimination',
  'placement',
]

const hasDuplicateIds = (items: { id: string }[]) =>
  new Set(items.map((item) => item.id)).size !== items.length

const parseParticipant = (value: unknown): Participant | null => {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string') {
    return null
  }
  if (value.withdrawn !== undefined && typeof value.withdrawn !== 'boolean') {
    return null
  }
  const members = value.members
  if (
    members !== undefined &&
    !(
      Array.isArray(members) &&
      members.every(
        (member) =>
          isRecord(member) && typeof member.id === 'string' && typeof member.name === 'string',
      )
    )
  ) {
    return null
  }
  return {
    id: value.id,
    name: value.name,
    ...(value.withdrawn === undefined ? {} : { withdrawn: value.withdrawn as boolean }),
    // A damaged flag is dropped, not rejected: the participant is simply not checked in.
    ...(value.checkedIn === true ? { checkedIn: true } : {}),
    // A damaged rating is dropped, not rejected: the participant is simply unrated.
    ...parseRatingField(value.rating),
    ...(members === undefined
      ? {}
      : { members: (members as NonNullable<Participant['members']>).slice(0, MAX_MEMBERS) }),
  }
}

const parseScoring = (raw: unknown): ScoringSettings => {
  const defaults = createDefaultSettingsParts().scoring
  if (!isRecord(raw)) {
    return defaults
  }
  const sport = sportIds.includes(raw.sport as SportId) ? (raw.sport as SportId) : 'other'
  const base = getSport(sport).defaults
  const points = isRecord(raw.matchPoints) ? raw.matchPoints : {}
  const point = (key: 'win' | 'draw' | 'loss') =>
    isFiniteNumber(points[key]) ? points[key] : base.matchPoints[key]
  const rules = getSport(sport).alternativeRules?.find((id) => id === raw.rules)
  return {
    sport,
    format: clampFormat(isRecord(raw.format) ? raw.format : undefined, base.format),
    matchPoints: { win: point('win'), draw: point('draw'), loss: point('loss') },
    ...(rules ? { rules } : {}),
  }
}

const parseEntry = (raw: unknown): PhaseTransition => {
  if (isRecord(raw) && isFiniteNumber(raw.count)) {
    const count = Math.floor(raw.count)
    // A phase needs at least two entrants to ever complete.
    if (raw.kind === 'topN') {
      return { kind: 'topN', count: Math.min(MAX_PARTICIPANTS, Math.max(2, count)) }
    }
    if (raw.kind === 'topNPerGroup') {
      return {
        kind: 'topNPerGroup',
        count: Math.min(MAX_PARTICIPANTS, Math.max(1, count)),
        ...(isFiniteNumber(raw.bestRemaining)
          ? {
              bestRemaining: Math.min(MAX_PARTICIPANTS, Math.max(0, Math.floor(raw.bestRemaining))),
            }
          : {}),
      }
    }
  }
  return { kind: 'all' }
}

const parsePhase = (raw: unknown): Phase | null => {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !modeIds.includes(raw.mode as PhaseModeId)) {
    return null
  }
  const mode = getPhaseMode(raw.mode as PhaseModeId)
  const config = mode?.parseConfig(raw.config)
  if (!mode || !config) {
    return null
  }
  return {
    id: raw.id,
    name: typeof raw.name === 'string' ? raw.name : '',
    mode: mode.id,
    config,
    ...(isRecord(raw.format) ? { format: clampFormat(raw.format) } : {}),
    ...(isStringArray(raw.tieBreakers)
      ? {
          tieBreakers: raw.tieBreakers.filter((id): id is TieBreakerId =>
            tieBreakerIds.includes(id as TieBreakerId),
          ),
        }
      : {}),
    entry: parseEntry(raw.entry),
    ...(isStringArray(raw.entrants) ? { entrants: raw.entrants } : {}),
    ...(typeof raw.startedAt === 'string' ? { startedAt: raw.startedAt } : {}),
  }
}

type RoundShape = Record<string, unknown> & { number: number; matches: Match[] }

/** The required parts of a stored round: its number, valid matches and well-typed numbers. */
const isRoundShape = (raw: unknown): raw is RoundShape =>
  isRecord(raw) &&
  isWholeNumberIn(raw.number, 1, MAX_ROUNDS) &&
  Array.isArray(raw.matches) &&
  raw.matches.length <= MAX_MATCHES_PER_ROUND &&
  raw.matches.every(isMatch) &&
  (raw.predictedStart === undefined || typeof raw.predictedStart === 'string') &&
  (raw.courtCount === undefined || isFiniteNumber(raw.courtCount))

const titleOf = (raw: RoundShape): Partial<Round> => {
  const title = parseRoundTitle(raw.title)
  return title ? { title } : {}
}

/** The optional title, times and bye of a stored round. */
const parseRoundHeader = (raw: RoundShape): Partial<Round> => ({
  ...titleOf(raw),
  ...(typeof raw.predictedStart === 'string' ? { predictedStart: raw.predictedStart } : {}),
  ...(typeof raw.startedAt === 'string' ? { startedAt: raw.startedAt } : {}),
  ...(raw.bye === null || typeof raw.bye === 'string' ? { bye: raw.bye as string | null } : {}),
})

const clampCourtCount = (value: number) => Math.min(MAX_COURTS, Math.max(1, Math.floor(value)))

/** The optional court count and "not needed" flag of a stored round. */
const parseRoundCourts = (raw: RoundShape): Partial<Round> => ({
  ...(isFiniteNumber(raw.courtCount) ? { courtCount: clampCourtCount(raw.courtCount) } : {}),
  ...(raw.notNeeded === true ? { notNeeded: true } : {}),
  ...parseRoundExtraMinutes(raw.extraMinutes),
})

/** The optional standings and resting participants of a stored round. */
const parseRoundResults = (raw: RoundShape): Partial<Round> => ({
  // Standings are only a cache of the round start; unusable ones are dropped, not rejected.
  ...(areRoundStandings(raw.standings) ? { standings: raw.standings as Round['standings'] } : {}),
  ...(isStringArray(raw.rest) ? { rest: raw.rest } : {}),
})

const parseRound = (
  raw: unknown,
  firstPhaseId: string,
  fallback: ScoringSettings['format'],
): Round | null => {
  if (!isRoundShape(raw)) {
    return null
  }
  // Hand-edited or legacy documents may still carry winningGames on the round.
  const legacyGames = isFiniteNumber(raw.winningGames) ? raw.winningGames : fallback.winningGames
  const format = clampFormat(isRecord(raw.format) ? raw.format : undefined, {
    winningGames: legacyGames,
  })
  return {
    number: raw.number,
    phaseId: typeof raw.phaseId === 'string' ? raw.phaseId : firstPhaseId,
    ...parseRoundHeader(raw),
    format,
    ...parseRoundCourts(raw),
    matches: raw.matches.map(normalizeMatch),
    ...parseRoundResults(raw),
  }
}

type V2Core = {
  participantType: 'players' | 'teams'
  courtCount: number
  players: unknown[]
  rounds: unknown[]
}

const hasV2Core = (value: Record<string, unknown>): value is Record<string, unknown> & V2Core =>
  (value.participantType === 'players' || value.participantType === 'teams') &&
  isFiniteNumber(value.courtCount) &&
  Array.isArray(value.players) &&
  Array.isArray(value.rounds)

/** A whole number of at least `min`, or the fallback when the value is no finite number. */
const wholeNumberOr = (value: unknown, fallback: number, min: number) =>
  isFiniteNumber(value) ? Math.min(MAX_MINUTES, Math.max(min, Math.floor(value))) : fallback

// A valid empty list is a real configuration (ranking by match points, then name).
const parseTieBreakers = (raw: unknown): TieBreakerId[] => {
  const rawTieBreakers = isStringArray(raw) ? raw : null
  const knownTieBreakers = (rawTieBreakers ?? []).filter((id): id is TieBreakerId =>
    tieBreakerIds.includes(id as TieBreakerId),
  )
  return rawTieBreakers && (knownTieBreakers.length > 0 || rawTieBreakers.length === 0)
    ? knownTieBreakers
    : [...DEFAULT_TIE_BREAKERS]
}

/** The rounds of a stored tournament, or null when one of them (or its phase) is invalid. */
const parseRounds = (
  rawRounds: unknown[],
  phases: Phase[],
  scoring: ScoringSettings,
): Round[] | null => {
  const rounds = rawRounds.map((round) =>
    parseRound(round, phases[0]?.id ?? DEFAULT_PHASE_ID, scoring.format),
  )
  if (rounds.some((round) => !round || !phases.some((phase) => phase.id === round.phaseId))) {
    return null
  }
  return rounds as Round[]
}

/** The withdrawal setting when it is a boolean; anything else falls back to the default (on). */
const parseAutoWalkoverSetting = (raw: unknown) =>
  typeof raw === 'boolean' ? { autoWalkoverOnWithdrawal: raw } : {}

/** The check-in setting when it is a boolean; anything else falls back to the default (off). */
const parseCheckInSetting = (raw: unknown) =>
  typeof raw === 'boolean' ? { checkInBeforeStart: raw } : {}

export const parseV2Snapshot = (value: Record<string, unknown>): TournamentSnapshot | null => {
  if (value.version !== 2) {
    return null
  }
  const tournamentName = typeof value.tournamentName === 'string' ? value.tournamentName.trim() : ''
  if (!tournamentName || !hasV2Core(value)) {
    return null
  }

  if (value.players.length > MAX_PARTICIPANTS || value.rounds.length > MAX_ROUNDS) {
    return null
  }
  const players = value.players.map(parseParticipant)
  if (players.some((player) => !player) || hasDuplicateIds(players as Participant[])) {
    return null
  }

  const phases =
    value.phases === undefined ? createDefaultSettingsParts().phases : parsePhases(value.phases)
  if (!phases) {
    return null
  }
  const scoring = parseScoring(value.scoring)
  const rounds = parseRounds(value.rounds, phases, scoring)
  if (!rounds) {
    return null
  }

  return {
    version: 2,
    id: typeof value.id === 'string' && value.id ? value.id : createId(),
    tournamentName,
    participantType: value.participantType,
    courtCount: clampCourtCount(value.courtCount),
    expectedDurationMinutes: wholeNumberOr(value.expectedDurationMinutes, 25, 1),
    breakBetweenMatchesMinutes: wholeNumberOr(value.breakBetweenMatchesMinutes, 5, 0),
    scheduledStart: typeof value.scheduledStart === 'string' ? value.scheduledStart : '',
    ...parseAutoWalkoverSetting(value.autoWalkoverOnWithdrawal),
    ...parseCheckInSetting(value.checkInBeforeStart),
    ...parseRatingDirectionSetting(value.ratingDirection),
    ...parseRoundTimeLimitSetting(value.roundTimeLimitMinutes),
    ...parseSelfReportSettings(value),
    scoring,
    tieBreakers: parseTieBreakers(value.tieBreakers),
    teams: parseTeamSettings(value.teams),
    phases,
    players: players as Participant[],
    rounds,
    ...parseSelfReportField(value.selfReport),
  }
}

const parsePhases = (raw: unknown): Phase[] | null => {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_PHASES) {
    return null
  }
  const phases = raw.map(parsePhase)
  return phases.some((phase) => !phase) || hasDuplicateIds(phases as Phase[])
    ? null
    : (phases as Phase[])
}
