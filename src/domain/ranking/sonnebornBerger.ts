import { getMatchSideIds } from '../participants'
import type { ParticipantId } from '../types'
import { roundValue } from './opponents'
import type { CountedResult, RankingInput, TieBreaker } from './types'

/** Share of the opponent's match points a result earns: all for a win, half for a draw. */
const getShare = (outcome: 'a' | 'b' | 'draw', ownSide: 'a' | 'b') => {
  if (outcome === 'draw') {
    return 0.5
  }
  return outcome === ownSide ? 1 : 0
}

const addMatchShares = (
  input: RankingInput,
  entry: Extract<CountedResult, { kind: 'match' }>,
  totals: Map<ParticipantId, number>,
) => {
  const sides = ['a', 'b'] as const
  sides.forEach((ownSide) => {
    const opponentSide = ownSide === 'a' ? 'b' : 'a'
    const share = getShare(entry.result.outcome, ownSide)
    const opponents = getMatchSideIds(entry.match, opponentSide)
    const opponentPoints = opponents.reduce(
      (sum, id) => sum + (input.standings.get(id)?.matchPoints ?? 0),
      0,
    )
    getMatchSideIds(entry.match, ownSide).forEach((id) => {
      totals.set(id, (totals.get(id) ?? 0) + share * opponentPoints)
    })
  })
}

/**
 * Sonneborn-Berger: the match points of every defeated opponent plus half of the match points of
 * every drawn opponent. A bye is a win against nobody and adds 0, like in the Buchholz.
 */
export const sonnebornBerger: TieBreaker = {
  id: 'sonnebornBerger',
  labelKey: 'tieBreakersSonnebornBerger',
  descriptionKey: 'tieBreakersSonnebornBergerHelp',
  compute: (input: RankingInput) => {
    const totals = new Map<ParticipantId, number>(input.participants.map((item) => [item.id, 0]))
    input.results.forEach((entry) => {
      if (entry.kind === 'match') {
        addMatchShares(input, entry, totals)
      }
    })
    return new Map([...totals].map(([id, total]) => [id, roundValue(total)]))
  },
}
