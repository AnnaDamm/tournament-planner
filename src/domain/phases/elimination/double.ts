import { clampFormat, withoutDraws } from '../../format'
import { getSport } from '../../sports/registry'
import { isUnknownParticipantId, unknownParticipantId } from '../../ids'
import { hasEnteredScore } from '../../scoring/games'
import type { ScoringRules } from '../../scoring/types'
import type {
  Match,
  MatchFormat,
  MatchSource,
  Participant,
  ParticipantId,
  Round,
} from '../../types'
import type { PhaseContext, PhaseMode, Placement } from '../types'
import { getDecision, getResolveConflicts, resolveBracketRounds } from './advance'
import { parseEliminationConfig, type EliminationConfig } from './config'
import { getStandardSeedOrder, nextPowerOfTwo, seedEntrants } from './seeding'

export type DoubleEliminationConfig = Omit<EliminationConfig, 'thirdPlaceMatch'> & {
  /** Play a second grand final when the winner of the losers bracket wins the first one. */
  grandFinalReset: boolean
}

/**
 * Format overrides counted from the end: index 0 = grand final (and its reset), index 1 = the
 * finals of the winners and of the losers bracket.
 */
export const defaultDoubleEliminationConfig = (): DoubleEliminationConfig => ({
  seeding: 'standard',
  grandFinalReset: true,
  formatByRoundFromEnd: [],
})

export const parseDoubleEliminationConfig = (raw: unknown): DoubleEliminationConfig | null => {
  const base = parseEliminationConfig(raw)
  if (!base) return null
  const value = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  return {
    seeding: base.seeding,
    formatByRoundFromEnd: base.formatByRoundFromEnd,
    grandFinalReset: value.grandFinalReset !== false,
  }
}

type Entry = MatchSource | null

/** The order in which the losers of a winners round meet the losers bracket survivors. */
const orderDrops = (losers: Entry[], pattern: number): Entry[] => {
  if (pattern === 0) return [...losers].reverse()
  if (pattern === 1) {
    const half = losers.length / 2
    return [...losers.slice(half), ...losers.slice(0, half)]
  }
  return [...losers]
}

export type DoubleBracketOptions = {
  ids: ParticipantId[]
  phaseId: string
  firstRoundNumber: number
  grandFinalReset: boolean
  /** The format of a round counted from the end (0 = grand final, 1 = winners/losers final). */
  formatFor: (roundFromEnd: number) => MatchFormat
}

/**
 * All rounds of a double elimination bracket, winners and losers bracket interleaved as separate
 * global rounds. Participants without an opponent (field is not a power of two) skip the first
 * winners round; matches that would have only one participant are left out of the losers bracket.
 */
export const buildDoubleEliminationRounds = ({
  ids,
  phaseId,
  firstRoundNumber,
  grandFinalReset,
  formatFor,
}: DoubleBracketOptions): Round[] => {
  if (ids.length < 2) return []
  const size = nextPowerOfTwo(ids.length)
  const winnersRoundCount = Math.log2(size)
  const rounds: Round[] = []
  const losersRounds: Round[] = []
  let matchNumber = 0

  /** Plays the pairs: a pair with one participant passes it on, a pair with two gets a match. */
  const addRound = (
    pairs: [Entry, Entry][],
    bracket: 'winners' | 'losers',
    list: Round[] = [],
  ): { winners: Entry[]; losers: Entry[] } => {
    const number = firstRoundNumber + rounds.length
    const matches: Match[] = []
    const winners: Entry[] = []
    const losers: Entry[] = []
    pairs.forEach(([first, second]) => {
      if (!first || !second) {
        winners.push(first ?? second)
        losers.push(null)
        return
      }
      matchNumber += 1
      const index = matches.length
      const side = (source: MatchSource, offset: number) =>
        source.kind === 'seed'
          ? ids[source.seed - 1]
          : unknownParticipantId(number, index * 2 + offset)
      const match: Match = {
        id: `${phaseId}-m${matchNumber}`,
        a: side(first, 0),
        b: side(second, 1),
        scoreA: '',
        scoreB: '',
        label: `M${matchNumber}`,
        bracket,
        sourceA: first,
        sourceB: second,
      }
      matches.push(match)
      winners.push({ kind: 'winner', matchId: match.id })
      losers.push({ kind: 'loser', matchId: match.id })
    })
    if (matches.length > 0) {
      const round: Round = {
        number,
        phaseId,
        matches,
        format: formatFor(2),
        title: { key: 'doubleEliminationMode' },
      }
      rounds.push(round)
      list.push(round)
    }
    return { winners, losers }
  }

  const winnersRounds: Round[] = []
  let entries: Entry[] = getStandardSeedOrder(size).map((seed) =>
    seed <= ids.length ? { kind: 'seed', seed } : null,
  )
  let survivors: Entry[] = []
  let champion: Entry = null
  for (let round = 1; round <= winnersRoundCount; round += 1) {
    const pairs = Array.from({ length: entries.length / 2 }, (_, index): [Entry, Entry] => [
      entries[index * 2],
      entries[index * 2 + 1],
    ])
    const played = addRound(pairs, 'winners', winnersRounds)
    entries = played.winners
    if (round === 1) {
      // The first losers round: the losers of the first winners round meet each other.
      const losers = played.losers
      survivors = addRound(
        Array.from({ length: losers.length / 2 }, (_, index): [Entry, Entry] => [
          losers[index * 2],
          losers[index * 2 + 1],
        ]),
        'losers',
        losersRounds,
      ).winners
      if (winnersRoundCount === 1) champion = played.losers[0]
    } else {
      // The losers of this winners round drop in; the order cycles (reversed, halves swapped,
      // straight) so that the same pairs meet again as late as possible.
      const dropped = orderDrops(played.losers, (round - 2) % 3)
      survivors = addRound(
        survivors.map((entry, index): [Entry, Entry] => [entry, dropped[index] ?? null]),
        'losers',
        losersRounds,
      ).winners
      if (round < winnersRoundCount) {
        survivors = addRound(
          Array.from({ length: survivors.length / 2 }, (_, index): [Entry, Entry] => [
            survivors[index * 2],
            survivors[index * 2 + 1],
          ]),
          'losers',
          losersRounds,
        ).winners
      }
    }
  }
  if (winnersRoundCount > 1) champion = survivors[0]

  // Titles and formats are known once the number of rounds is.
  winnersRounds.forEach((round, index) => {
    const isFinal = index === winnersRounds.length - 1
    round.title = isFinal
      ? { key: 'doubleEliminationWinnersFinal' }
      : { key: 'doubleEliminationWinnersRound', params: { round: index + 1 } }
    round.format = formatFor(isFinal ? 1 : 2)
  })
  losersRounds.forEach((round, index) => {
    const isFinal = index === losersRounds.length - 1
    round.title = isFinal
      ? { key: 'doubleEliminationLosersFinal' }
      : { key: 'doubleEliminationLosersRound', params: { round: index + 1 } }
    round.format = formatFor(isFinal ? 1 : 2)
  })

  // The grand final: the winners bracket champion meets the losers bracket champion.
  const winnersChampion = entries[0]
  const grandFinalSources: [MatchSource, MatchSource] = [winnersChampion!, champion!]
  const addFinal = (
    sources: [MatchSource, MatchSource],
    bracket: 'final' | 'grandFinalReset',
    titleKey: 'doubleEliminationGrandFinal' | 'doubleEliminationGrandFinalReset',
  ) => {
    const number = firstRoundNumber + rounds.length
    matchNumber += 1
    const side = (offset: number) => unknownParticipantId(number, offset)
    const match: Match = {
      id: `${phaseId}-m${matchNumber}`,
      a: side(0),
      b: side(1),
      scoreA: '',
      scoreB: '',
      label: `M${matchNumber}`,
      bracket,
      places: [1, 2],
      sourceA: sources[0],
      sourceB: sources[1],
    }
    rounds.push({
      number,
      phaseId,
      title: { key: titleKey },
      format: formatFor(0),
      matches: [match],
    })
    return match
  }
  const grandFinal = addFinal(grandFinalSources, 'final', 'doubleEliminationGrandFinal')
  if (grandFinalReset) {
    // Between the same two participants as the grand final; only played if the losers bracket
    // wins. It is the winner of the grand final, so the losers bracket champion is side a.
    addFinal(
      [
        { kind: 'winner', matchId: grandFinal.id },
        { kind: 'loser', matchId: grandFinal.id },
      ],
      'grandFinalReset',
      'doubleEliminationGrandFinalReset',
    )
  }
  return rounds
}

const findMatch = (rounds: Round[], bracket: Match['bracket']) => {
  for (const round of rounds) {
    const match = round.matches.find((item) => item.bracket === bracket)
    if (match) return { round, match }
  }
  return undefined
}

/**
 * Whether the reset match has to be played: the winner of the losers bracket (the second side
 * of the grand final) won the grand final, so both have lost once.
 */
export const isGrandFinalResetNeeded = (rules: ScoringRules, rounds: Round[]): boolean => {
  const grandFinal = findMatch(rounds, 'final')
  const decision = grandFinal && getDecision(rules, grandFinal.round, grandFinal.match)
  return Boolean(decision && decision.winner === grandFinal.match.b)
}

const placeholders = (round: Round, match: Match): Match => ({
  ...match,
  a: unknownParticipantId(round.number, 0),
  b: unknownParticipantId(round.number, 1),
  court: undefined,
  startedAt: undefined,
})

/** The reset round, marked as not needed (or not) and with the matching title. */
const withResetState = (round: Round, match: Match, notNeeded: boolean): Round => {
  if (match === round.matches[0] && Boolean(round.notNeeded) === notNeeded) return round
  const { notNeeded: _previous, ...rest } = round
  return {
    ...rest,
    title: {
      key: notNeeded
        ? 'doubleEliminationGrandFinalResetNotNeeded'
        : 'doubleEliminationGrandFinalReset',
    },
    matches: [match],
    ...(notNeeded ? { notNeeded: true } : {}),
  }
}

/**
 * The generic resolution with one exception: the reset match is filled in only when it is needed.
 * Once the grand final is decided without it, the reset round is marked as not needed. Returns
 * the resolved rounds and the conflicts.
 */
const resolveDouble = (rules: ScoringRules, rounds: Round[]) => {
  const reset = findMatch(rounds, 'grandFinalReset')
  if (!reset) {
    return {
      rounds: resolveBracketRounds(rules, rounds),
      conflicts: getResolveConflicts(rules, rounds),
    }
  }
  if (isGrandFinalResetNeeded(rules, rounds)) {
    const resolved = resolveBracketRounds(rules, rounds).map((round) =>
      round.number === reset.round.number ? withResetState(round, round.matches[0], false) : round,
    )
    return { rounds: resolved, conflicts: getResolveConflicts(rules, rounds) }
  }
  // Not needed: resolve the rest and keep the reset match open.
  const rest = rounds.filter((round) => round !== reset.round)
  const resolved = resolveBracketRounds(rules, rest)
  const conflicts = getResolveConflicts(rules, rest)
  const grandFinal = findMatch(rounds, 'final')
  const decided = Boolean(grandFinal && getDecision(rules, grandFinal.round, grandFinal.match))
  let match = reset.match
  const scored = hasEnteredScore(match)
  if (scored) conflicts.push(`${match.id}:reset`)
  else if (!isUnknownParticipantId(match.a) || !isUnknownParticipantId(match.b)) {
    match = placeholders(reset.round, match)
  }
  const round = withResetState(reset.round, match, decided && !scored)
  const byNumber = new Map(resolved.map((item) => [item.number, item]))
  return {
    rounds: rounds.map((item) =>
      item === reset.round ? round : (byNumber.get(item.number) ?? item),
    ),
    conflicts,
  }
}

type DoubleElimination = PhaseContext<DoubleEliminationConfig>

const getFormatFor = (p: DoubleElimination) => {
  // Missing fields (for example the start score of darts) come from the sport's defaults.
  const base = clampFormat(
    p.phase.format ?? p.ctx.scoring.format,
    getSport(p.ctx.scoring.sport).defaults.format,
  )
  return (roundFromEnd: number) =>
    withoutDraws(
      clampFormat({ ...base, ...p.phase.config.formatByRoundFromEnd[roundFromEnd] }, base),
    )
}

/** The seeds of the participants of a started bracket, in seed order. */
const getSeededIds = (rounds: Round[]): ParticipantId[] => {
  const seeds = new Map<number, ParticipantId>()
  rounds.forEach((round) =>
    round.matches.forEach((match) => {
      if (match.sourceA?.kind === 'seed') seeds.set(match.sourceA.seed, match.a)
      if (match.sourceB?.kind === 'seed') seeds.set(match.sourceB.seed, match.b)
    }),
  )
  return [...seeds.entries()].sort(([first], [second]) => first - second).map(([, id]) => id)
}

/** The participants that skip the first winners round (they enter in the second one). */
export const getDoubleByeParticipantIds = (rounds: Round[]): ParticipantId[] =>
  rounds
    .filter((round) => round.matches.some((match) => match.bracket === 'winners'))
    .slice(1, 2)
    .flatMap((round) =>
      round.matches.flatMap((match) => [
        ...(match.sourceA?.kind === 'seed' && !isUnknownParticipantId(match.a) ? [match.a] : []),
        ...(match.sourceB?.kind === 'seed' && !isUnknownParticipantId(match.b) ? [match.b] : []),
      ]),
    )

const getPlacements = (p: DoubleElimination): Placement[] => {
  const seeded = getSeededIds(p.rounds)
  const places = new Map<ParticipantId, { place: number; placeTo?: number }>()
  // Who loses in the losers bracket is out: the later the round, the better the place.
  const losersRounds = p.rounds.filter((round) =>
    round.matches.some((match) => match.bracket === 'losers'),
  )
  let first = 3
  ;[...losersRounds].reverse().forEach((round) => {
    const last = first + round.matches.length - 1
    round.matches.forEach((match) => {
      const decision = getDecision(p.ctx.rules, round, match)
      if (decision)
        places.set(decision.loser, { place: first, ...(last > first ? { placeTo: last } : {}) })
    })
    first = last + 1
  })
  const reset = findMatch(p.rounds, 'grandFinalReset')
  const deciding =
    reset && isGrandFinalResetNeeded(p.ctx.rules, p.rounds) ? reset : findMatch(p.rounds, 'final')
  const decision = deciding && getDecision(p.ctx.rules, deciding.round, deciding.match)
  if (decision) {
    places.set(decision.winner, { place: 1 })
    places.set(decision.loser, { place: 2 })
  }
  const alive = seeded.filter((id) => !places.has(id))
  const waiting = alive.map((participantId) => ({
    participantId,
    place: 1,
    ...(alive.length > 1 ? { placeTo: alive.length } : {}),
  }))
  const decided = [...places.entries()].map(([participantId, place]) => ({
    participantId,
    ...place,
  }))
  return [...waiting, ...decided].sort(
    (a, b) =>
      a.place - b.place || seeded.indexOf(a.participantId) - seeded.indexOf(b.participantId),
  )
}

export const doubleEliminationMode: PhaseMode<DoubleEliminationConfig> = {
  id: 'doubleElimination',
  labelKey: 'doubleEliminationMode',
  capabilities: {
    manualRounds: false,
    reroll: false,
    rerollBye: false,
    swapParticipants: false,
    fillUnknown: false,
    resolvesRounds: true,
  },
  defaultConfig: defaultDoubleEliminationConfig,
  parseConfig: parseDoubleEliminationConfig,
  initPhase: (p, firstRoundNumber) =>
    buildDoubleEliminationRounds({
      ids: seedEntrants(p.entrants, p.phase.config.seeding).map(
        (participant: Participant) => participant.id,
      ),
      phaseId: p.phase.id,
      firstRoundNumber,
      grandFinalReset: p.phase.config.grandFinalReset,
      formatFor: getFormatFor(p),
    }),
  planRound: (_p, round) => ({ bye: null, matches: round.matches }),
  resolveRounds: (p) => resolveDouble(p.ctx.rules, p.rounds).rounds,
  getResolveConflicts: (p) => resolveDouble(p.ctx.rules, p.rounds).conflicts,
  isComplete: (p) => {
    const skipReset = !isGrandFinalResetNeeded(p.ctx.rules, p.rounds)
    return (
      p.rounds.length > 0 &&
      p.rounds.every((round) =>
        round.matches.every(
          (match) =>
            (skipReset && match.bracket === 'grandFinalReset') ||
            getDecision(p.ctx.rules, round, match) !== null,
        ),
      )
    )
  },
  getPlacements,
}
