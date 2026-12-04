import { isRoundComplete, type EvaluationContext } from '../../tournament'
import type { Round } from '../../tournamentTypes'
import { getPresenterRange, splitForPresenter } from './presenterOrder'
import type { ListItem } from './roundListItems'

type Args = {
  items: ListItem[]
  rounds: Round[]
  ctx: EvaluationContext
  presenterMode: boolean
  readOnly: boolean
  firstRunningRoundIndex: number | undefined
  lastRunningRoundIndex: number | undefined
}

/** Where the current round group sits in the list and how the presenter view reorders it. */
export const usePresenterLayout = ({
  items,
  rounds,
  ctx,
  presenterMode,
  readOnly,
  firstRunningRoundIndex,
  lastRunningRoundIndex,
}: Args) => {
  const groupRunningRounds = readOnly && firstRunningRoundIndex !== undefined
  const itemStart = items.findIndex((item) => item.roundIndex === firstRunningRoundIndex)
  const itemEnd = items.map((item) => item.roundIndex).lastIndexOf(lastRunningRoundIndex)
  // Presenter view: players must see the current round first (running round, else the first
  // unfinished one, else the latest); the rest follows, finished rounds newest first.
  const presenterRange = presenterMode
    ? getPresenterRange(
        items,
        { start: itemStart, end: itemEnd },
        (roundIndex) => {
          const round = rounds[roundIndex]
          return round.matches.length > 0 && !isRoundComplete(ctx.rules, round)
        },
        (roundIndex) => Boolean(rounds[roundIndex].notNeeded),
      )
    : { start: -1, end: -1 }
  const presenterSplit = splitForPresenter(items, presenterRange.start, presenterRange.end)
  return { groupRunningRounds, itemStart, itemEnd, presenterRange, presenterSplit }
}

export type PresenterLayout = ReturnType<typeof usePresenterLayout>
