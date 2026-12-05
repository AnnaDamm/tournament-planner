import { unknownParticipantId } from '../../ids'
import type { Match, MatchSource, Participant, ParticipantId, Round } from '../../types'
import type { PhaseContext, PhaseMode, Placement } from '../types'
import { getDecision, getResolveConflicts, resolveBracketRounds } from './advance'
import { defaultEliminationConfig, parseEliminationConfig, type EliminationConfig } from './config'
import { seedEntrants } from './seeding'
import { getBracketFormatFor, getBracketSeededIds } from './shared'

type PlacementPhase = PhaseContext<EliminationConfig>

/** A group of participants that still play for the places from..from+entries.length-1. */
type Group = { from: number; entries: MatchSource[] }

export const getPlacesLabel = (places: [number, number]) =>
  places[0] === places[1] ? `${places[0]}` : `${places[0]}–${places[1]}`

/** The places the winner and the loser of a match for the given places keep playing for. */
export const splitPlaces = (places: [number, number]) => {
  const upperSize = Math.ceil((places[1] - places[0] + 1) / 2)
  return {
    winner: [places[0], places[0] + upperSize - 1] as [number, number],
    loser: [places[0] + upperSize, places[1]] as [number, number],
  }
}

/** The number of rounds of a placement bracket: every round halves the places (rounded up). */
export const getPlacementRoundCount = (count: number) =>
  count < 2 ? 0 : Math.ceil(Math.log2(count))

type BuildOptions = {
  ids: ParticipantId[]
  phaseId: string
  firstRoundNumber: number
  /** The format of a round counted from the end (0 = last round). */
  formatFor: (roundFromEnd: number) => Round['format']
}

/**
 * All rounds of a full placement bracket. Everybody plays in every round until the place is
 * exact: in each group the first entry meets the last one, the winners keep playing for the
 * upper half of the places and the losers for the lower half. A group with an odd number of
 * participants gives its middle entry a bye: it counts as a walkover into the upper half, so
 * the upper half is the larger one. N participants need ceil(log2 N) rounds.
 * A match is labelled like "M5 · 5–8" (the places it decides).
 */
export const buildPlacementRounds = ({
  ids,
  phaseId,
  firstRoundNumber,
  formatFor,
}: BuildOptions): Round[] => {
  if (ids.length < 2) {
    return []
  }
  const roundCount = getPlacementRoundCount(ids.length)
  let groups: Group[] = [
    { from: 1, entries: ids.map((_, index): MatchSource => ({ kind: 'seed', seed: index + 1 })) },
  ]
  const rounds: Round[] = []
  let matchNumber = 0
  for (let index = 0; index < roundCount; index += 1) {
    const number = firstRoundNumber + index
    const matches: Match[] = []
    const next: Group[] = []
    groups.forEach((group) => {
      const size = group.entries.length
      const places: [number, number] = [group.from, group.from + size - 1]
      const winners: MatchSource[] = []
      const losers: MatchSource[] = []
      for (let slot = 0; slot < Math.floor(size / 2); slot += 1) {
        const sources: [MatchSource, MatchSource] = [
          group.entries[slot],
          group.entries[size - 1 - slot],
        ]
        matchNumber += 1
        const side = (source: MatchSource, offset: number) =>
          source.kind === 'seed'
            ? ids[source.seed - 1]
            : unknownParticipantId(number, matches.length * 2 + offset)
        const match: Match = {
          id: `${phaseId}-m${matchNumber}`,
          a: side(sources[0], 0),
          b: side(sources[1], 1),
          scoreA: '',
          scoreB: '',
          label: `M${matchNumber} · ${getPlacesLabel(places)}`,
          bracket: 'placement',
          places,
          sourceA: sources[0],
          sourceB: sources[1],
        }
        matches.push(match)
        winners.push({ kind: 'winner', matchId: match.id })
        losers.push({ kind: 'loser', matchId: match.id })
      }
      // The middle entry has no opponent: a walkover into the upper half.
      if (size % 2 === 1) {
        winners.push(group.entries[(size - 1) / 2])
      }
      const { winner, loser } = splitPlaces(places)
      if (winners.length > 1) {
        next.push({ from: winner[0], entries: winners })
      }
      if (losers.length > 1) {
        next.push({ from: loser[0], entries: losers })
      }
    })
    rounds.push({
      number,
      phaseId,
      title: { key: 'placementRound', params: { number: index + 1 } },
      format: formatFor(roundCount - 1 - index),
      matches,
    })
    groups = next
  }
  return rounds
}

/**
 * Everybody shares all places until the first match is decided; every match narrows the places of
 * both participants to the upper or the lower half of its places.
 */
const getPlacements = (p: PlacementPhase): Placement[] => {
  const seeded = getBracketSeededIds(p.rounds)
  const ranges = new Map<ParticipantId, [number, number]>(
    seeded.map((id) => [id, [1, seeded.length]]),
  )
  p.rounds.forEach((round) =>
    round.matches.forEach((match) => {
      const places = match.places
      if (!places) {
        return
      }
      // Everybody who is already seated in a match (also after a walkover) plays for its places.
      for (const id of [match.a, match.b]) {
        if (ranges.has(id)) {
          ranges.set(id, places)
        }
      }
      const decision = getDecision(p.ctx.rules, round, match)
      if (!decision) {
        return
      }
      const halves = splitPlaces(match.places)
      ranges.set(decision.winner, halves.winner)
      ranges.set(decision.loser, halves.loser)
    }),
  )
  return seeded
    .map((participantId) => {
      const [place, placeTo] = ranges.get(participantId) ?? [1, seeded.length]
      return { participantId, place, ...(placeTo > place ? { placeTo } : {}) }
    })
    .sort(
      (first, second) =>
        first.place - second.place ||
        (first.placeTo ?? first.place) - (second.placeTo ?? second.place) ||
        seeded.indexOf(first.participantId) - seeded.indexOf(second.participantId),
    )
}

export const placementMode: PhaseMode<EliminationConfig> = {
  id: 'placement',
  labelKey: 'placementMode',
  capabilities: {
    manualRounds: false,
    reroll: false,
    rerollBye: false,
    swapParticipants: false,
    fillUnknown: false,
    resolvesRounds: true,
  },
  defaultConfig: defaultEliminationConfig,
  parseConfig: parseEliminationConfig,
  initPhase: (p, firstRoundNumber) =>
    buildPlacementRounds({
      ids: seedEntrants(p.entrants, p.phase.config.seeding).map(
        (participant: Participant) => participant.id,
      ),
      phaseId: p.phase.id,
      firstRoundNumber,
      formatFor: getBracketFormatFor(p),
    }),
  planRound: (_p, round) => ({ bye: null, matches: round.matches }),
  resolveRounds: (p) => resolveBracketRounds(p.ctx.rules, p.rounds),
  getResolveConflicts: (p) => getResolveConflicts(p.ctx.rules, p.rounds),
  isComplete: (p) =>
    p.rounds.length > 0 &&
    p.rounds.every((round) =>
      round.matches.every((match) => getDecision(p.ctx.rules, round, match) !== null),
    ),
  getPlacements,
}

export type Walkover = {
  /** The round the participant skips. */
  roundNumber: number
  /** The places of the group the walkover happens in. */
  places: [number, number]
  /** The match in which the participant is seated afterwards, and the side. */
  match: Match
  side: 'a' | 'b'
}

type SideLookup = {
  rounds: Round[]
  roundOf: Map<string, number>
  /** The index of the round the match is in. */
  index: number
  match: Match
  side: 'a' | 'b'
}

/** The walkovers of one side of a match: the rounds between its source and the match. */
const getSideWalkovers = ({ rounds, roundOf, index, match, side }: SideLookup): Walkover[] => {
  const source = side === 'a' ? match.sourceA : match.sourceB
  const matchPlaces = match.places
  if (!source || !matchPlaces) {
    return []
  }
  let origin = index - 1
  if (source.kind === 'seed') {
    origin = -1
  } else if (source.kind === 'winner' || source.kind === 'loser') {
    origin = roundOf.get(source.matchId) ?? index - 1
  }
  const result: Walkover[] = []
  for (let skipped = origin + 1; skipped < index; skipped += 1) {
    const group = rounds[skipped].matches.find(
      (item) => item.places && item.places[0] <= matchPlaces[0] && item.places[1] >= matchPlaces[1],
    )
    if (group?.places) {
      result.push({ roundNumber: rounds[skipped].number, places: group.places, match, side })
    }
  }
  return result
}

/**
 * The walkovers of the bracket: an entry that goes from a group straight into the next round
 * without a match. They are found as the sides of a match that come from a seed or from a match
 * that is more than one round back.
 */
export const getWalkovers = (rounds: Round[]): Walkover[] => {
  const roundOf = new Map<string, number>()
  rounds.forEach((round, index) => round.matches.forEach((match) => roundOf.set(match.id, index)))
  const result: Walkover[] = []
  rounds.forEach((round, index) =>
    round.matches.forEach((match) =>
      (['a', 'b'] as const).forEach((side) =>
        result.push(...getSideWalkovers({ rounds, roundOf, index, match, side })),
      ),
    ),
  )
  return result
}
