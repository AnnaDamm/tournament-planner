import { asRecord, isRecord, isShortString, type JsonRecord } from './serverJson.js'

const actions = ['report', 'confirm', 'accept', 'reject'] as const
const outcomes = ['a', 'b', 'draw']
const maxScoreLength = 10
const maxGames = 198
const submissionIdPattern = /^[\w-]{1,64}$/

export type ReportRequest = {
  matchId: string
  submissionId: string
  action: (typeof actions)[number]
  entry?: JsonRecord
}

const isScore = (value: unknown) => typeof value === 'string' && value.length <= maxScoreLength

const readGames = (value: unknown) => {
  if (!Array.isArray(value) || value.length > maxGames) {
    return null
  }
  const games = value.map(asRecord)
  if (!games.every((game) => isScore(game.a) && isScore(game.b))) {
    return null
  }
  return games.map(({ a, b }) => ({ a, b }))
}

/** The known fields of a reported score; null when one is malformed or none is given. */
const readEntry = (value: unknown): JsonRecord | null => {
  if (!isRecord(value)) {
    return null
  }
  const entry: JsonRecord = {}
  for (const key of ['scoreA', 'scoreB']) {
    if (value[key] === undefined) {
      continue
    }
    if (!isScore(value[key])) {
      return null
    }
    entry[key] = value[key]
  }
  if (value.outcome !== undefined) {
    if (!outcomes.includes(value.outcome as string)) {
      return null
    }
    entry.outcome = value.outcome
  }
  if (value.sets !== undefined) {
    const games = readGames(value.sets)
    if (!games) {
      return null
    }
    entry.sets = games
  }
  return Object.keys(entry).length > 0 ? entry : null
}

/** The body of a report: `{ matchId, submissionId, kind, entry? }`. */
export const readReportRequest = (body: unknown): ReportRequest | null => {
  const { matchId, submissionId, kind, entry } = asRecord(body)
  const action = actions.find((candidate) => candidate === kind)
  if (!action || !isShortString(matchId) || typeof submissionId !== 'string') {
    return null
  }
  if (!submissionIdPattern.test(submissionId)) {
    return null
  }
  const request = { matchId, submissionId, action }
  if (entry === undefined) {
    return action === 'report' ? null : request
  }
  const parsed = readEntry(entry)
  return parsed ? { ...request, entry: parsed } : null
}
