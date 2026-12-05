import { unknownParticipantId } from '../../ids'
import type { Match, MatchFormat, MatchSource, ParticipantId, Round } from '../../types'
import { getStandardSeedOrder, nextPowerOfTwo } from './seeding'

type Entry = MatchSource | null

/** The order in which the losers of a winners round meet the losers bracket survivors. */
const orderDrops = (losers: Entry[], pattern: number): Entry[] => {
  if (pattern === 0) {
    return [...losers].reverse()
  }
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
  if (ids.length < 2) {
    return []
  }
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
      if (winnersRoundCount === 1) {
        champion = played.losers[0]
      }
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
  if (winnersRoundCount > 1) {
    champion = survivors[0]
  }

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
  const grandFinalSources: [Entry, Entry] = [winnersChampion, champion]
  const addFinal = (
    sources: [Entry, Entry],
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
