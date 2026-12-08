import type { Middleware } from '@reduxjs/toolkit'
import { getNoticeIds } from './domain/selfReport/organiserNotices'
import { noticeKey, noticeMemory } from './live/noticeMemory'
import { contentRestored, snapshotImported } from './tournamentSlice'
import type { TournamentSnapshot } from './tournamentTypes'

/**
 * An import, and the undo of an import or of "delete all", bring reports and log along that are no
 * news. Only what they bring is remembered: what was there just before, e.g. a report that arrived
 * since the import, may still be unseen. It is remembered at once, so before the snapshot is stored
 * for the other tabs: those receive it like any change and look it up in the same memory.
 */
export const knownNoticesMiddleware: Middleware<object, { tournament: TournamentSnapshot }> =
  (api) => (next) => (action) => {
    const idsBefore = getNoticeIdsBefore(action, api.getState().tournament)
    const result = next(action)
    if (idsBefore) {
      const { id, selfReport } = api.getState().tournament
      const broughtAlong = getNoticeIds(selfReport).filter(
        (noticeId) => !idsBefore.includes(noticeId),
      )
      noticeMemory.markKnown(broughtAlong.map((noticeId) => noticeKey(id, noticeId)))
    }
    return result
  }

/** Undefined for actions that do not replace the content. */
const getNoticeIdsBefore = (action: unknown, current: TournamentSnapshot) => {
  if (snapshotImported.match(action)) {
    return getNoticeIds(current.selfReport)
  }
  // The undo has restored already, so it says itself what was there before.
  if (contentRestored.match(action)) {
    return action.payload
  }
  return undefined
}
