import type { TournamentSnapshot } from '../types'

/** The tournament as viewers may see it: without the private self-reporting section. */
export const publicSnapshot = (snapshot: TournamentSnapshot): TournamentSnapshot => {
  const { selfReport: _private, ...visible } = snapshot
  return visible
}
