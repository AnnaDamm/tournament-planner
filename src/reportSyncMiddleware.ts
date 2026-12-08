import type { Middleware } from '@reduxjs/toolkit'
import { syncReports } from './domain/selfReport/syncReports'
import {
  selfReportUpdated,
  snapshotHydrated,
  snapshotImported,
  tournamentCleared,
} from './tournamentSlice'
import type { TournamentSnapshot } from './tournamentTypes'

/**
 * These bring their own reports: another tab already synced a hydrated state (undo syncs before it
 * hydrates), and import and "delete all" replace matches and reports together.
 */
const replacesReports = (action: unknown) =>
  snapshotHydrated.match(action) ||
  snapshotImported.match(action) ||
  tournamentCleared.match(action)

/**
 * Keeps the players' reports in step with whatever changes the matches, so no command has to
 * remember to do it. Must come before the undo middleware, which folds the follow-up into the
 * step of the change.
 */
export const reportSyncMiddleware: Middleware<object, { tournament: TournamentSnapshot }> =
  (api) => (next) => (action) => {
    const before = api.getState().tournament
    const result = next(action)
    const after = api.getState().tournament
    if (replacesReports(action)) {
      return result
    }
    const selfReport = syncReports(before, after, new Date().toISOString())
    if (selfReport && selfReport !== after.selfReport) {
      api.dispatch(selfReportUpdated(selfReport))
    }
    return result
  }
