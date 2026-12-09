import type { ParticipantId, RefusedSubmission, SelfReportState } from '../types'
import { capRefusals } from './limits'

const isSameSubmission = (first: RefusedSubmission, second: RefusedSubmission) =>
  first.participantId === second.participantId && first.submissionId === second.submissionId

/**
 * The section with this refusal, so the phone that sent the submission can learn about it. The
 * same section when the submission is already recorded: the host repeats what it did not get an
 * answer to, and a repeat must not push newer refusals out.
 */
export const recordRefusal = (
  section: SelfReportState,
  refusal: RefusedSubmission,
): SelfReportState => {
  const recorded = section.refusals ?? []
  if (recorded.some((item) => isSameSubmission(item, refusal))) {
    return section
  }
  return { ...section, refusals: capRefusals([...recorded, refusal]) }
}

/** The refusals of both lists, one per submission, newest last and capped. */
export const mergeRefusals = (older: RefusedSubmission[], newer: RefusedSubmission[]) => {
  const merged = [...older]
  for (const refusal of newer) {
    if (!merged.some((item) => isSameSubmission(item, refusal))) {
      merged.push(refusal)
    }
  }
  return capRefusals(merged.toSorted((a, b) => a.at.localeCompare(b.at)))
}

/** What is new in `current` compared with `base`. */
export const refusalsSince = (base: SelfReportState, current: SelfReportState) => {
  const known = new Set(base.refusals)
  return (current.refusals ?? []).filter((refusal) => !known.has(refusal))
}

export const refusalsOf = (section: SelfReportState | undefined, participantId: ParticipantId) =>
  (section?.refusals ?? []).filter((refusal) => refusal.participantId === participantId)

/** The section without the refusals of participants who are gone; the same one if there are none. */
export const withoutRefusalsOfRemoved = (
  section: SelfReportState,
  participantIds: ParticipantId[],
): SelfReportState => {
  const remaining = new Set(participantIds)
  const recorded = section.refusals ?? []
  const kept = recorded.filter((refusal) => remaining.has(refusal.participantId))
  if (kept.length === recorded.length) {
    return section
  }
  const { refusals: _all, ...rest } = section
  return { ...rest, ...withRefusals(kept) }
}

/** The section's refusals as an optional field: absent rather than empty. */
export const withRefusals = (refusals: RefusedSubmission[]) =>
  refusals.length > 0 ? { refusals } : {}
