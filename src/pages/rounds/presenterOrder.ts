type OrderItem = { roundIndex?: number }

/**
 * Presenter order. The current range (items start..end) leads, followed by the phase view
 * (bracket overview) that introduces it, the upcoming items in their normal order and finally
 * the finished part, newest first: phase blocks in reverse order, each with its phase view
 * on top and its rounds newest first.
 */
export const splitForPresenter = <T extends OrderItem>(items: T[], start: number, end: number) => {
  if (start < 0) {
    return { group: [] as T[], after: items }
  }
  let leadStart = start
  while (leadStart > 0 && items[leadStart - 1].roundIndex === undefined) {
    leadStart -= 1
  }
  return {
    group: items.slice(start, end + 1),
    after: [
      ...items.slice(leadStart, start),
      ...items.slice(end + 1),
      ...newestFirst(items.slice(0, leadStart)),
    ],
  }
}

/** Reverses the rounds of every block (phase view followed by its rounds) and the blocks. */
const newestFirst = <T extends OrderItem>(items: T[]) => {
  const blocks: { head: T[]; rounds: T[] }[] = []
  items.forEach((item) => {
    const last = blocks.at(-1)
    if (item.roundIndex === undefined) {
      if (last && last.rounds.length === 0) {
        last.head.push(item)
      } else {
        blocks.push({ head: [item], rounds: [] })
      }
    } else if (last) {
      last.rounds.push(item)
    } else {
      blocks.push({ head: [], rounds: [item] })
    }
  })
  return blocks.reverse().flatMap((block) => [...block.head, ...block.rounds.reverse()])
}

/**
 * The range that leads in the presenter view: the running rounds, else the first unfinished
 * round, else (everything finished) the latest round. Skipped rounds (an unneeded grand final
 * reset) never lead.
 */
export const getPresenterRange = <T extends OrderItem>(
  items: T[],
  running: { start: number; end: number },
  isOpen: (roundIndex: number) => boolean,
  isSkipped: (roundIndex: number) => boolean = () => false,
) => {
  if (running.start >= 0) {
    return running
  }
  const isRound = (item: T) => item.roundIndex !== undefined && !isSkipped(item.roundIndex)
  const open = items.findIndex(
    (item) =>
      item.roundIndex !== undefined && !isSkipped(item.roundIndex) && isOpen(item.roundIndex),
  )
  if (open >= 0) {
    return { start: open, end: open }
  }
  let last = items.map(isRound).lastIndexOf(true)
  if (last < 0) {
    last = items.map((item) => item.roundIndex !== undefined).lastIndexOf(true)
  }
  return { start: last, end: last }
}
