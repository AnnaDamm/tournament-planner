import { asArray, asRecord, isRecord, type JsonRecord } from './serverJson.js'

// Plain walks over the private snapshot; the server has no access to the domain code of the app.

export const matchesOf = (snapshot: JsonRecord) =>
  asArray(snapshot.rounds)
    .filter(isRecord)
    .flatMap((round) =>
      asArray(round.matches)
        .filter(isRecord)
        .map((match) => ({ round, match })),
    )

export const sideOf = (match: JsonRecord, participantId: string) => {
  if (match.a === participantId || asArray(match.lineupA).includes(participantId)) {
    return 'a'
  }
  if (match.b === participantId || asArray(match.lineupB).includes(participantId)) {
    return 'b'
  }
  return null
}

const hasText = (value: unknown) => typeof value === 'string' && value !== ''

export const hasResult = (match: JsonRecord) => {
  const games = asArray(match.sets).map(asRecord)
  const scores = [match.scoreA, match.scoreB, ...games.flatMap((game) => [game.a, game.b])]
  return Boolean(match.outcome) || Boolean(match.walkover) || scores.some(hasText)
}

export const reportOf = (snapshot: JsonRecord, matchId: unknown) => {
  const reports = asRecord(asRecord(snapshot.selfReport).reports)
  if (typeof matchId !== 'string' || !Object.hasOwn(reports, matchId)) {
    return null
  }
  return asRecord(reports[matchId])
}
