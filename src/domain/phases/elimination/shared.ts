import { clampFormat, withoutDraws } from '../../format'
import { getSport } from '../../sports/registry'
import type { ParticipantId, Round } from '../../types'
import type { PhaseContext } from '../types'
import type { MatchFormat } from '../../types'

/** The format of a round counted from the end: the phase format with the configured override. */
export const getBracketFormatFor = (
  p: PhaseContext<{ formatByRoundFromEnd: Partial<MatchFormat>[] }>,
) => {
  // Missing fields (for example the start score of darts) come from the sport's defaults.
  const base = clampFormat(
    p.phase.format ?? p.ctx.scoring.format,
    getSport(p.ctx.scoring.sport).defaults.format,
  )
  // Knockout matches need a winner: no draws, no fixed number of games.
  return (roundFromEnd: number) =>
    withoutDraws(
      clampFormat({ ...base, ...p.phase.config.formatByRoundFromEnd[roundFromEnd] }, base),
    )
}

/** The seeds of the participants of a started bracket, in seed order. */
export const getBracketSeededIds = (rounds: Round[]): ParticipantId[] => {
  const seeds = new Map<number, ParticipantId>()
  rounds.forEach((round) =>
    round.matches.forEach((match) => {
      if (match.sourceA?.kind === 'seed') {
        seeds.set(match.sourceA.seed, match.a)
      }
      if (match.sourceB?.kind === 'seed') {
        seeds.set(match.sourceB.seed, match.b)
      }
    }),
  )
  return [...seeds.entries()].sort(([first], [second]) => first - second).map(([, id]) => id)
}
