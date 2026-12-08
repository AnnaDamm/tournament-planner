import {
  revokeDevicesOfRemovedParticipants,
  revokeParticipantDevices,
} from '../domain/selfReport/devices'
import { applyTransition } from '../domain/selfReport/applyTransition'
import { reduceReport } from '../domain/selfReport/machine'
import { buildMachineContext } from '../domain/selfReport/machineContext'
import type { OrganiserEvent } from '../domain/selfReport/machineTypes'
import { emptySelfReport } from '../domain/selfReport/merge'
import { markOverdueReports } from '../domain/selfReport/overdue'
import type { SelfReportState, TournamentSnapshot } from '../domain/types'
import { flushPendingCommits } from '../pendingCommits'
import { reportOverridden, selfReportUpdated } from '../tournamentSlice'
import type { TournamentCommand } from './types'

const updateSelfReport =
  (change: (section: SelfReportState, state: TournamentSnapshot) => SelfReportState) =>
  (): TournamentCommand =>
  (dispatch, getState) => {
    const state = getState().tournament
    if (!state.selfReport) {
      return
    }
    const next = change(state.selfReport, state)
    if (next !== state.selfReport) {
      dispatch(selfReportUpdated(next))
    }
  }

export type ReportOverride = Exclude<OrganiserEvent['type'], 'organiserResult'>

/** Locks or unlocks a match for players, or discards what they reported about it. */
export const overrideReport =
  (matchId: string, type: ReportOverride): TournamentCommand =>
  (dispatch, getState) => {
    // A score that is still waiting to be stored was typed before this action.
    flushPendingCommits()
    const state = getState().tournament
    const context = buildMachineContext(state, matchId)
    if (!context.pairing) {
      return
    }
    const section = state.selfReport ?? emptySelfReport()
    const event = { type, at: new Date().toISOString() }
    const transition = reduceReport(section.reports[matchId], event, context)
    const next = applyTransition(section, matchId, transition)
    if (next !== section) {
      dispatch(reportOverridden(next))
    }
  }

/**
 * Flags the reports whose time limit ran out, which notifies the organiser and the silent side. It
 * is bookkeeping, so what could be undone before still can.
 */
export const checkOverdueReports = updateSelfReport(
  (section, state) => markOverdueReports(state, new Date().toISOString()) ?? section,
)

/** Takes the registration of a participant's phone back. */
export const revokeRegistration = (participantId: string): TournamentCommand =>
  updateSelfReport((section) =>
    revokeParticipantDevices(section, participantId, new Date().toISOString()),
  )()

/** To run after an action that removed participants, so their phones lose access. */
export const revokeRemovedParticipantDevices = updateSelfReport((section, state) => {
  const participantIds = state.players.map((player) => player.id)
  return revokeDevicesOfRemovedParticipants(section, participantIds, new Date().toISOString())
})
