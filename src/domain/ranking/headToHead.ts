import { getMatchSideIds } from '../participants'
import type { ParticipantId } from '../types'
import type { RankingInput, TieBreaker, TiedGroups } from './types'

/** Match points of the matches played inside one tied group, per member (the mini-table). */
const getMiniTablePoints = (input: RankingInput, group: ParticipantId[]) => {
  const members = new Set(group)
  const points = new Map<ParticipantId, number>(group.map((id) => [id, 0]))
  const { win, draw } = input.ctx.scoring.matchPoints
  const getPointsFor = (outcome: 'a' | 'b' | 'draw', side: 'a' | 'b') => {
    if (outcome === 'draw') {
      return draw
    }
    return outcome === side ? win : 0
  }
  const credit = (ids: ParticipantId[], amount: number) => {
    ids.forEach((id) => points.set(id, (points.get(id) ?? 0) + amount))
  }
  input.results.forEach((entry) => {
    if (entry.kind !== 'match') {
      return
    }
    const sideA = getMatchSideIds(entry.match, 'a')
    const sideB = getMatchSideIds(entry.match, 'b')
    if (![...sideA, ...sideB].every((id) => members.has(id))) {
      return
    }
    const { outcome } = entry.result
    credit(sideA, getPointsFor(outcome, 'a'))
    credit(sideB, getPointsFor(outcome, 'b'))
  })
  return points
}

const computeHeadToHead = (input: RankingInput, tiedGroups: TiedGroups) => {
  const miniTables = new Map<string, Map<ParticipantId, number>>()
  return new Map(
    input.participants.map((player) => {
      const group = tiedGroups.get(player.id) ?? [player.id]
      if (group.length < 2) {
        return [player.id, 0]
      }
      const groupKey = [...group].sort().join('|')
      const table = miniTables.get(groupKey) ?? getMiniTablePoints(input, group)
      miniTables.set(groupKey, table)
      return [player.id, table.get(player.id) ?? 0]
    }),
  )
}

/**
 * Head-to-head: a mini-table of the matches between exactly the participants that are still tied
 * (equal match points and equal earlier tie-breakers). It looks at the whole group at once, not at
 * pairs, so the order stays transitive. Byes are no match against a group member and are ignored.
 * If the mini-table does not separate them, the next tie-breaker decides.
 */
export const headToHead: TieBreaker = {
  id: 'headToHead',
  labelKey: 'tieBreakersHeadToHead',
  descriptionKey: 'tieBreakersHeadToHeadHelp',
  compute: computeHeadToHead,
}
