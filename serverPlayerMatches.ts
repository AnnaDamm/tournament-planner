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

const reportView = (report: JsonRecord | null) => {
  if (!report) {
    return undefined
  }
  return {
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
  snapshot: JsonRecord
  names: Map<unknown, string>
  actions: ReturnType<typeof lastActions>
}

type Own = { round: JsonRecord; match: JsonRecord; side: 'a' | 'b' }

const matchView = ({ round, match, side }: Own, { snapshot, names, actions }: Lookups) => {
  const report = reportOf(snapshot, match.id)
  return {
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
    startedAt: match.startedAt ?? round.startedAt,
    predictedStart: match.predictedStart ?? round.predictedStart,
    format: { ...asRecord(round.format), ...asRecord(match.format) },
    result: resultView(match),
    locked: report?.locked === true,
    report: reportView(report),
    lastAction: actions.get(match.id),
  }
}

/** All matches of the participant, past and coming, in the order of the rounds. */
export const playerMatches = (snapshot: JsonRecord, participantId: string) => {
  const lookups = { snapshot, names: namesById(snapshot), actions: lastActions(snapshot) }
  return matchesOf(snapshot).flatMap(({ round, match }) => {
    const side = sideOf(match, participantId)
    if (!side || round.notNeeded === true) {
      return []
    }
    return [matchView({ round, match, side }, lookups)]
  })
}

/** The rounds in which the participant has a bye. */
export const playerByes = (snapshot: JsonRecord, participantId: string) =>
  asArray(snapshot.rounds)
    .filter(isRecord)
    .filter((round) => round.bye === participantId)
    .map((round) => ({ roundNumber: round.number, isRoundStarted: round.startedAt !== undefined }))
