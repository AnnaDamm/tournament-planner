import { MAX_SUPERSEDED_SUBMISSIONS } from '../selfReport/limits'
import type { MatchReport } from '../types'
import { isRecord } from './guards'

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')

const parseSides = (raw: unknown): MatchReport['sides'] => {
  if (!isRecord(raw) || !isStringList(raw.a) || !isStringList(raw.b)) {
    return undefined
  }
  return { a: raw.a, b: raw.b }
}

const parseSuperseded = (raw: unknown): MatchReport['superseded'] => {
  if (!Array.isArray(raw)) {
    return undefined
  }
  const items = raw.flatMap((item) => {
    if (!isRecord(item) || typeof item.by !== 'string' || typeof item.submissionId !== 'string') {
      return []
    }
    return [{ by: item.by, submissionId: item.submissionId }]
  })
  return items.slice(-MAX_SUPERSEDED_SUBMISSIONS)
}

/** The optional fields of a report beside its submissions; damaged ones are left out. */
export const parseReportBookkeeping = (raw: Record<string, unknown>) => {
  const sides = parseSides(raw.sides)
  const superseded = parseSuperseded(raw.superseded)
  const isLocked = raw.locked === true
  return {
    ...(sides ? { sides } : {}),
    ...(superseded?.length ? { superseded } : {}),
    ...(isLocked ? { locked: true as const } : {}),
    ...(isLocked && raw.lockedByOrganiser === true ? { lockedByOrganiser: true as const } : {}),
  }
}
