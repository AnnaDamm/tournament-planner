import { asArray, asRecord, isRecord, type JsonRecord } from './serverJson.js'
import { hasResult, matchesOf, reportOf, sideOf } from './serverMatches.js'

// The matches of one player with everything the phone shows, so it needs no public broadcast.

const textOf = (value: unknown) => (typeof value === 'string' ? value : '')

const namesById = (snapshot: JsonRecord) =>
  new Map(
    asArray(snapshot.players)
      .filter(isRecord)
      .map((player) => [player.id, textOf(player.name)]),
  )

/** The latest entry of the report log per match, e.g. to say that a report was discarded. */
const lastActions = (snapshot: JsonRecord) =>
  new Map(
    asArray(asRecord(snapshot.selfReport).log)
      .filter(isRecord)
      .map(({ matchId, action, at }) => [matchId, { action, at }]),
  )

/** The names of one side; empty while a knockout match waits for it. */
const sideNames = (match: JsonRecord, side: 'a' | 'b', names: Map<unknown, string>) => {
  const lineup = side === 'a' ? match.lineupA : match.lineupB
  const ids = Array.isArray(lineup) ? lineup : [match[side]]
  return ids.flatMap((id) => {
    const name = names.get(id)
    return name === undefined ? [] : [name]
  })
}

const submissionView = (value: unknown) => {
  if (!isRecord(value)) {
    return undefined
  }
  const { side, entry, at, submissionId } = value
  return { side, entry, at, submissionId }
}

/** The participant's used submissions that the report no longer names as first or correction. */
const recordedIds = (report: JsonRecord, participantId: string) =>
  asArray(report.superseded)
    .filter(isRecord)
    .filter((item) => item.by === participantId && typeof item.submissionId === 'string')
    .map((item) => item.submissionId)

const reportView = (report: JsonRecord | null, participantId: string) => {
  if (!report) {
    return undefined
  }
  return {
    recorded: recordedIds(report, participantId),
    state: report.state,
    first: submissionView(report.first),
    correction: submissionView(report.correction),
    overdueNotifiedAt: report.overdueNotifiedAt,
    closedAt: report.closedAt,
  }
}

/** The stored score under the names of the match, so the app's scoring rules can read it. */
const resultView = (match: JsonRecord) => {
  if (!hasResult(match)) {
    return undefined
  }
  const { scoreA, scoreB, sets, outcome, walkover } = match
  return { scoreA, scoreB, sets, outcome, walkover }
}

type Lookups = {
  participantId: string
  snapshot: JsonRecord
  names: Map<unknown, string>
  actions: ReturnType<typeof lastActions>
}

type Own = { round: JsonRecord; match: JsonRecord; side: 'a' | 'b' }

/** What past and coming matches share. */
const baseView = ({ round, match, side }: Own, { names }: Lookups) => ({
  matchId: match.id,
  roundNumber: round.number,
  roundTitle: round.title,
  label: match.label,
  group: match.group,
  bracket: match.bracket,
  side,
  names: { a: sideNames(match, 'a', names), b: sideNames(match, 'b', names) },
  court: match.court,
  isRoundStarted: round.startedAt !== undefined,
  format: { ...asRecord(round.format), ...asRecord(match.format) },
})

/** A match with a result: nothing is left to do, so the submissions are not sent. */
const pastView = (own: Own, lookups: Lookups) => {
  const report = reportOf(lookups.snapshot, own.match.id)
  return {
    ...baseView(own, lookups),
    result: resultView(own.match),
    report: report ? { state: report.state } : undefined,
  }
}

const openView = (own: Own, lookups: Lookups) => {
  const { round, match } = own
  const report = reportOf(lookups.snapshot, match.id)
  return {
    ...baseView(own, lookups),
    startedAt: match.startedAt ?? round.startedAt,
    locked: report?.locked === true,
    report: reportView(report, lookups.participantId),
    lastAction: lookups.actions.get(match.id),
  }
}

// Predictions move by seconds with every result; unrounded, each shift would be sent to the phones.
const predictionStepMs = 5 * 60_000

const roundedTime = (value: unknown) => {
  const time = Date.parse(textOf(value))
  if (Number.isNaN(time)) {
    return undefined
  }
  return new Date(Math.round(time / predictionStepMs) * predictionStepMs).toISOString()
}

/**
 * All matches of the participant, past and coming, in the order of the rounds. Only the next one
 * that has not started carries a predicted start: the phone shows no other, and later ones move
 * all the time.
 */
export const playerMatches = (snapshot: JsonRecord, participantId: string) => {
  const lookups = {
    participantId,
    snapshot,
    names: namesById(snapshot),
    actions: lastActions(snapshot),
  }
  const own = matchesOf(snapshot).flatMap(({ round, match }): Own[] => {
    const side = sideOf(match, participantId)
    return side && round.notNeeded !== true ? [{ round, match, side }] : []
  })
  const next = own.find(({ round, match }) => !hasResult(match) && round.startedAt === undefined)
  return own.map((item) => {
    if (hasResult(item.match)) {
      return pastView(item, lookups)
    }
    const view = openView(item, lookups)
    if (item !== next) {
      return view
    }
    const predictedStart = item.match.predictedStart ?? item.round.predictedStart
    return { ...view, predictedStart: roundedTime(predictedStart) }
  })
}

/** The rounds in which the participant has a bye. */
export const playerByes = (snapshot: JsonRecord, participantId: string) =>
  asArray(snapshot.rounds)
    .filter(isRecord)
    .filter((round) => round.bye === participantId)
    .map((round) => ({ roundNumber: round.number, isRoundStarted: round.startedAt !== undefined }))
