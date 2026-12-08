import { describe, expect, it } from 'vitest'
import { createInboxOwnership } from './inboxOwnership'

type Holder = { reject: (reason: Error) => void }
type Waiting = { grant: () => void; signal?: AbortSignal }

/** One exclusive lock with queueing and stealing, as far as the ownership uses it. */
const createLocks = () => {
  let holder: Holder | null = null
  const queue: Waiting[] = []

  const release = () => {
    holder = null
    queue.shift()?.grant()
  }

  const request = (_name: string, options: LockOptions, task: () => Promise<void>) =>
    new Promise<void>((resolve, reject) => {
      const grant = () => {
        const mine = { reject }
        holder = mine
        void task().then(() => {
          resolve()
          if (holder === mine) {
            release()
          }
        })
      }
      if (options.steal) {
        holder?.reject(new Error('stolen'))
        grant()
        return
      }
      if (!holder) {
        grant()
        return
      }
      const waiting = { grant, signal: options.signal }
      queue.push(waiting)
      options.signal?.addEventListener('abort', () => {
        queue.splice(queue.indexOf(waiting), 1)
        reject(new Error('aborted'))
      })
    })

  return { locks: { request } as unknown as LockManager }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

const createTab = (locks: LockManager, name: string, readers: Set<string>) => {
  const controller = new AbortController()
  const read = (signal: AbortSignal) =>
    new Promise<void>((resolve) => {
      readers.add(name)
      signal.addEventListener('abort', () => {
        readers.delete(name)
        resolve()
      })
    })
  const ownership = createInboxOwnership({ locks, signal: controller.signal, read })
  return { ...ownership, leave: () => controller.abort() }
}

describe('inbox ownership', () => {
  const setUp = () => {
    const { locks } = createLocks()
    const readers = new Set<string>()
    return {
      readers,
      first: createTab(locks, 'first', readers),
      second: createTab(locks, 'second', readers),
    }
  }

  it('moves to the tab in use, which is then the only reader', async () => {
    const { readers, first, second } = setUp()
    first.takeOver()
    second.waitForTurn()
    await settle()
    expect([...readers]).toEqual(['first'])

    second.takeOver()
    await settle()
    expect([...readers]).toEqual(['second'])

    first.takeOver()
    await settle()
    expect([...readers]).toEqual(['first'])
  })

  it('passes on when the tab in use is closed', async () => {
    const { readers, first, second } = setUp()
    first.takeOver()
    second.waitForTurn()
    await settle()

    first.leave()
    await settle()

    expect([...readers]).toEqual(['second'])
  })

  it('does not come back to a tab that left while waiting', async () => {
    const { readers, first, second } = setUp()
    first.takeOver()
    second.waitForTurn()
    second.leave()

    first.leave()
    await settle()

    expect([...readers]).toEqual([])
  })
})
