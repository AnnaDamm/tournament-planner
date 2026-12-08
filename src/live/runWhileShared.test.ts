import { describe, expect, it } from 'vitest'
import { runWhileShared } from './runWhileShared'

const setUp = (sharedId: string | undefined) => {
  const signals: AbortSignal[] = []
  let listener: (id: string) => void = () => undefined
  const stop = runWhileShared(
    {
      tournamentId: 'mine',
      getSharedId: () => sharedId,
      subscribe: (next) => {
        listener = next
        return () => undefined
      },
    },
    (signal) => signals.push(signal),
  )
  const share = (id: string) => listener(id)
  const running = () => signals.filter((signal) => !signal.aborted).length
  return { share, stop, running, signals }
}

describe('running while the tournament is shared', () => {
  it('does not start for a tab with another tournament', () => {
    expect(setUp('other').running()).toBe(0)
  })

  it('stops when another tournament is shared and starts again', () => {
    const { share, running, signals } = setUp('mine')

    share('mine')
    expect(signals).toHaveLength(1)

    share('other')
    expect(running()).toBe(0)

    share('mine')
    expect(running()).toBe(1)
  })

  it('stops on cleanup and runs when nothing is stored', () => {
    const { stop, running } = setUp(undefined)
    expect(running()).toBe(1)

    stop()

    expect(running()).toBe(0)
  })
})
