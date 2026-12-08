import type { Middleware } from '@reduxjs/toolkit'
import { getOrganiserNotices } from './domain/selfReport/organiserNotices'
import { noticeKey, noticeMemory } from './live/noticeMemory'
import { contentRestored, snapshotImported } from './tournamentSlice'
import type { TournamentSnapshot } from './tournamentTypes'

/**
 * An import, and the undo of an import or of "delete all", bring reports and log along that are no
 * news. They are remembered at once, so before the snapshot is stored for the other tabs: those
 * receive it like any change and look it up in the same memory.
 */
export const knownNoticesMiddleware: Middleware<object, { tournament: TournamentSnapshot }> =
  (api) => (next) => (action) => {
    const result = next(action)
    if (snapshotImported.match(action) || contentRestored.match(action)) {
      const { id, selfReport } = api.getState().tournament
      const { open, news } = getOrganiserNotices(selfReport)
      noticeMemory.markKnown([...open, ...news].map((notice) => noticeKey(id, notice.id)))
    }
    return result
  }
