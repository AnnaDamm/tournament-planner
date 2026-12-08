import { createStoredList } from './storedList'

/**
 * `read`: seen in the inbox. `hidden`: its popup was closed. `notified`: already taken care of as
 * a system notification, by whichever tab came first.
 */
export type NoticeList = 'read' | 'hidden' | 'notified'

const MAX_IDS = 1000
const MAX_TOURNAMENTS = 200

const isText = (value: unknown): value is string => typeof value === 'string'

/** What this browser remembers about the organiser's notices, so a reload does not repeat them. */
export const createNoticeMemory = (getStorage: () => Storage) => {
  const createList = (name: string) =>
    createStoredList(getStorage, `tourny-notices-${name}`, isText)
  const lists: Record<NoticeList, ReturnType<typeof createList>> = {
    read: createList('read'),
    hidden: createList('hidden'),
    notified: createList('notified'),
  }
  const tournaments = createList('tournaments')
  const listeners = new Set<() => void>()
  // A new object per change, so that rendering notices it; the React compiler caches otherwise.
  const takeSnapshot = () => ({
    read: new Set(lists.read.list()),
    hidden: new Set(lists.hidden.list()),
  })
  let snapshot = takeSnapshot()

  const announceChange = () => {
    snapshot = takeSnapshot()
    listeners.forEach((listener) => listener())
  }

  const has = (name: NoticeList, id: string) => lists[name].list().includes(id)

  const add = (name: NoticeList, ids: string[]) => {
    const known = lists[name].list()
    const added = ids.filter((id) => !known.includes(id))
    if (added.length === 0) {
      return
    }
    lists[name].write([...known, ...added].slice(-MAX_IDS))
    announceChange()
  }

  /** What a tournament brings along when this browser first sees it is not unread. */
  const startTournament = (tournamentId: string, ids: string[]) => {
    const known = tournaments.list()
    if (known.includes(tournamentId)) {
      return
    }
    tournaments.write([...known, tournamentId].slice(-MAX_TOURNAMENTS))
    add('read', ids)
  }

  /** For content that arrives as a whole: nothing in it is news, in this or any other tab. */
  const markKnown = (ids: string[]) => {
    add('read', ids)
    add('hidden', ids)
    add('notified', ids)
  }

  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  return {
    has,
    add,
    startTournament,
    markKnown,
    subscribe,
    getSnapshot: () => snapshot,
    /** Another tab changed the storage. */
    refresh: announceChange,
  }
}

export type NoticeMemory = ReturnType<typeof createNoticeMemory>

/** Ids of notices are only unique within a tournament, and a copy keeps its match ids. */
export const noticeKey = (tournamentId: string, noticeId: string) => `${tournamentId}/${noticeId}`

/** The memory of this browser, shared by the store and the notice centre. */
export const noticeMemory = createNoticeMemory(() => localStorage)
