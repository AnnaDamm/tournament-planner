import { describe, expect, it } from 'vitest'
import { compareRankingParticipants, getRankingParticipants } from './tournament'
import { getPhaseScope } from './domain/phases/scope'
import { getResolutionConflicts } from './domain/phases/phaseState'
import {
  createParticipantOrderCache,
  getParticipantOrdersByRound,
} from './domain/ranking/participantOrder'
import { createTournamentStore } from './store'
import { selectParticipantNameById, selectParticipantOrderByRound } from './tournamentSelectors'
import { createLargeTournament } from './test/largeTournament'
import type { Round } from './domain/types'

const large = createLargeTournament(128, 10)

/** The implementation before the cache: ranks every round prefix from scratch. */
const referenceOrders = (snapshot: typeof large) =>
  snapshot.phases.map((phase) => {
    const scope = getPhaseScope(snapshot, phase.id)
    return scope.rounds.map((_, roundIndex) => {
      const ranking = getRankingParticipants(
        scope.entrants,
        scope.rounds.slice(0, roundIndex),
        scope.ctx,
      )
      if (roundIndex > 0) {
        ranking.sort(compareRankingParticipants)
      }
      return ranking.map((player) => player.id)
    })
  })

const time = <T>(run: () => T) => {
  const start = performance.now()
  const value = run()
  return { value, ms: performance.now() - start }
}

describe('participant order by round', () => {
  it('has the large tournament shape', () => {
    expect(large.players).toHaveLength(128)
    expect(large.rounds).toHaveLength(10)
  })

  it('matches the previous implementation on a generated tournament', () => {
    const store = createTournamentStore(large)
    const orders = selectParticipantOrderByRound(store.getState())
    expect(orders).toEqual(referenceOrders(large).flat())
    expect(orders).toHaveLength(10)
    expect(orders[0]).toHaveLength(128)
  })

  it('stays equal to the previous implementation after edits, truncation and rule changes', () => {
    const cache = createParticipantOrderCache()
    const orders = (snapshot: typeof large) => {
      const scope = getPhaseScope(snapshot, snapshot.phases[0].id)
      return getParticipantOrdersByRound(scope, cache, 'x')
    }
    expect(orders(large)).toEqual(referenceOrders(large)[0])

    // Edit the score of a match in round 6: orders after round 6 change, earlier ones are reused.
    const edit = (rounds: Round[], roundIndex: number): Round[] =>
      rounds.map((round, index) =>
        index === roundIndex
          ? {
              ...round,
              matches: round.matches.map((match, matchIndex) =>
                matchIndex === 0
                  ? {
                      ...match,
                      sets: [
                        { a: '5', b: '21' },
                        { a: '5', b: '21' },
                      ],
                    }
                  : match,
              ),
            }
          : round,
      )
    const edited = { ...large, rounds: edit(large.rounds, 5) }
    const before = orders(large)
    const after = orders(edited)
    expect(after).toEqual(referenceOrders(edited)[0])
    for (let index = 0; index <= 5; index += 1) {
      expect(after[index]).toBe(before[index])
    }

    const truncated = { ...edited, rounds: edited.rounds.slice(0, 4) }
    expect(orders(truncated)).toEqual(referenceOrders(truncated)[0])

    const otherRules = {
      ...large,
      scoring: { ...large.scoring, matchPoints: { ...large.scoring.matchPoints, win: 3, draw: 1 } },
    }
    expect(orders(otherRules)).toEqual(referenceOrders(otherRules)[0])
    const reordered = { ...large, tieBreakers: [...large.tieBreakers].reverse() }
    expect(orders(reordered)).toEqual(referenceOrders(reordered)[0])
  })
})

describe('participant names', () => {
  it('maps ids to names and is rebuilt only when the players change', () => {
    const store = createTournamentStore(large)
    const names = selectParticipantNameById(store.getState())
    expect(names.get('p7')).toBe('Player 7')
    expect(selectParticipantNameById(store.getState())).toBe(names)
  })
})

describe('performance (128 participants, 10 rounds)', () => {
  it('reports timings of the selectors and the conflict computation', () => {
    const cold = time(() => {
      const cache = createParticipantOrderCache()
      const scope = getPhaseScope(large, large.phases[0].id)
      return getParticipantOrdersByRound(scope, cache, 'x')
    })
    const reference = time(() => referenceOrders(large))

    const cache = createParticipantOrderCache()
    const scopeOf = (rounds: Round[]) => getPhaseScope({ ...large, rounds }, large.phases[0].id)
    getParticipantOrdersByRound(scopeOf(large.rounds), cache, 'x')
    const lastEdited = large.rounds.map((round, index) =>
      index === 9
        ? { ...round, matches: round.matches.map((m, i) => (i === 0 ? { ...m, sets: [] } : m)) }
        : round,
    )
    const incremental = time(() => getParticipantOrdersByRound(scopeOf(lastEdited), cache, 'x'))

    const conflicts = time(() => getResolutionConflicts(large))
    const players = large.players
    const findLookups = time(() => {
      for (let round = 0; round < 10; round += 1) {
        for (const { id } of players) {
          players.find((player) => player.id === id)
        }
      }
    })
    const names = new Map(players.map((player) => [player.id, player.name]))
    const mapLookups = time(() => {
      for (let round = 0; round < 10; round += 1) {
        for (const { id } of players) {
          names.get(id)
        }
      }
    })

    const f = (value: number) => value.toFixed(2)
    console.log(
      [
        'participant order per keystroke (128 participants, 10 rounds):',
        `  previous implementation: ${f(reference.ms)} ms`,
        `  cold (first computation):  ${f(cold.ms)} ms`,
        `  incremental (last round edited): ${f(incremental.ms)} ms`,
        `getResolutionConflicts: ${f(conflicts.ms)} ms per call, 4 calls before / 2 after per change`,
        `name lookups (1280): find ${f(findLookups.ms)} ms, Map ${f(mapLookups.ms)} ms`,
      ].join('\n'),
    )
    expect(incremental.value).toEqual(referenceOrders({ ...large, rounds: lastEdited })[0])
  })
})
