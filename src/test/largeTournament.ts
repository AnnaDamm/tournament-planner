import { createTournamentStore } from '../store'
import { createRound, updateRoundMatches } from '../tournamentCommands'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import type { Match, Round, TournamentSnapshot } from '../domain/types'

const scored = (match: Match, round: number, index: number): Match => {
  const firstSetLost = (round + index) % 3 === 0
  const secondSetWon = (round + index) % 2 === 0
  const firstSet = firstSetLost ? { a: '17', b: '21' } : { a: '21', b: String(8 + (index % 9)) }
  const secondSet = secondSetWon ? { a: '21', b: '15' } : { a: '19', b: '21' }
  return { ...match, sets: [firstSet, secondSet, { a: '21', b: '18' }] }
}

/** A Swiss tournament with many participants and rounds that are all scored. */
export const createLargeTournament = (playerCount = 128, roundCount = 10): TournamentSnapshot => {
  const base = createEmptyTournamentSnapshot()
  const store = createTournamentStore({
    ...base,
    players: Array.from({ length: playerCount }, (_, index) => ({
      id: `p${index + 1}`,
      name: `Player ${index + 1}`,
    })),
    courtCount: 16,
  })
  for (let number = 1; number <= roundCount; number += 1) {
    store.dispatch(createRound())
    const index = number - 1
    const round: Round = store.getState().tournament.rounds[index]
    store.dispatch(
      updateRoundMatches(
        index,
        round.matches.map((match, matchIndex) => scored(match, number, matchIndex)),
      ),
    )
  }
  return store.getState().tournament
}
