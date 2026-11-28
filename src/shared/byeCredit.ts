import type { EvaluationContext } from '../domain/evaluation'
import type { Round } from '../domain/types'

/** The games and per-game points a bye is worth under the active scoring rules (as in the table). */
export const getByeHistory = (
  round: Round,
  ctx: Pick<EvaluationContext, 'rules' | 'defaultFormat'>,
) => {
  const credit = ctx.rules.getByeCredit(round.format, ctx.defaultFormat)
  const perGame = credit.gamesWon > 0 ? credit.points / credit.gamesWon : 0
  return {
    sets: { own: credit.gamesWon, opponent: 0 },
    score:
      credit.points > 0
        ? Array.from({ length: credit.gamesWon }, () => ({ own: perGame, opponent: 0 }))
        : [],
  }
}
