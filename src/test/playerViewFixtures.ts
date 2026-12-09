import type { PlayerMatch, PlayerView } from '../live/playerView'

export const makePlayerMatch = (extra: Partial<PlayerMatch> = {}): PlayerMatch => ({
  matchId: 'm1',
  roundNumber: 1,
  side: 'b',
  names: { a: ['Ben'], b: ['Anna'] },
  isRoundStarted: true,
  format: { winningGames: 2, gamePoints: 21 },
  ...extra,
})

export const makePlayerView = (
  matches: PlayerMatch[],
  extra: Partial<PlayerView> = {},
): PlayerView => ({
  tournamentId: 't1',
  participantId: 'p1',
  scoring: { sport: 'badminton' },
  matches,
  byes: [],
  messages: [],
  refusals: [],
  ...extra,
})
