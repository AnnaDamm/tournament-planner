import { useEffect, useState, useSyncExternalStore } from 'react'
import { getOrganiserNotices } from '../../domain/selfReport/organiserNotices'
import { createNoticeMemory, type NoticeList } from '../../live/noticeMemory'
import { useAppSelector } from '../../storeHooks'
import { describeNotice } from './noticeTexts'

const memory = createNoticeMemory(() => window.localStorage)

/**
 * The notices of the open tournament. "New" means it appeared while this page was open, so a
 * reload never announces old ones again.
 */
export const useOrganiserNotices = () => {
  const tournament = useAppSelector((state) => state.tournament)
  const remembered = useSyncExternalStore(memory.subscribe, memory.getSnapshot)
  const { open, news } = getOrganiserNotices(tournament.selfReport)
  const all = [...open, ...news]
  // Ids are only unique within a tournament, and a copy keeps its match ids.
  const keyOf = (id: string) => `${tournament.id}/${id}`
  const [initialIds] = useState(() => all.map((notice) => notice.id))

  useEffect(() => {
    memory.startTournament(
      tournament.id,
      initialIds.map((id) => `${tournament.id}/${id}`),
    )
  }, [tournament.id, initialIds])

  useEffect(() => {
    window.addEventListener('storage', memory.refresh)
    return () => window.removeEventListener('storage', memory.refresh)
  }, [])

  const has = (list: 'read' | 'hidden', id: string) => remembered[list].has(keyOf(id))
  const describe = (notice: (typeof all)[number]) => describeNotice(tournament, notice)

  return {
    open: open.map(describe),
    news: news.map(describe),
    fresh: all.filter((notice) => !initialIds.includes(notice.id)).map(describe),
    unreadCount: news.filter((notice) => !remembered.read.has(keyOf(notice.id))).length,
    has,
    add: (list: NoticeList, ids: string[]) => memory.add(list, ids.map(keyOf)),
    memory,
    keyOf,
  }
}

export type OrganiserNoticesState = ReturnType<typeof useOrganiserNotices>
