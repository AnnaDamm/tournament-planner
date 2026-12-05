import type { Round } from '../types'

/** The earliest actual match start wins, then the round's own start, then the predicted one. */
const getRoundStart = (actualStarts: number[], roundStartedAt: number, nextRoundStart: number) => {
  if (actualStarts.length) {
    return Math.min(...actualStarts)
  }
  return Number.isFinite(roundStartedAt) ? roundStartedAt : nextRoundStart
}

// oxlint-disable-next-line eslint/max-params -- positional public API, pinned by the golden tests
export const calculateExpectedMatchStarts = (
  rounds: Round[],
  courtCount: number,
  durationMinutes: number,
  breakMinutes: number,
  scheduledStart = '',
  expectedMatchCount = 0,
) => {
  const capacity = Math.max(1, Math.floor(courtCount) || 1)
  const duration = Math.max(1, durationMinutes) * 60_000
  const pause = Math.max(0, breakMinutes) * 60_000
  let nextRoundStart = Number.isNaN(new Date(scheduledStart).getTime())
    ? undefined
    : new Date(scheduledStart).getTime()

  return rounds.map((round) => {
    // A round that is not played (grand final reset) takes no time.
    if (round.notNeeded) {
      return round.predictedStart || round.matches.some((match) => match.predictedStart)
        ? {
            ...round,
            predictedStart: undefined,
            matches: round.matches.map((match) => ({ ...match, predictedStart: undefined })),
          }
        : round
    }
    const actualStarts = round.matches
      .map((match) => match.startedAt)
      .filter((value): value is string => Boolean(value))
      .map((value) => new Date(value).getTime())
      .filter(Number.isFinite)
    const roundStartedAt = round.startedAt ? new Date(round.startedAt).getTime() : NaN
    const roundStart = getRoundStart(actualStarts, roundStartedAt, nextRoundStart)

    if (!Number.isFinite(roundStart)) {
      return round
    }

    const matches = round.matches.map((match, index) => ({
      ...match,
      predictedStart: new Date(
        roundStart + Math.floor(index / capacity) * (duration + pause),
      ).toISOString(),
    }))
    const matchCount = round.matches.length || expectedMatchCount
    const batches = Math.ceil(matchCount / capacity)
    nextRoundStart = roundStart + batches * duration + batches * pause
    return { ...round, predictedStart: new Date(roundStart).toISOString(), matches }
  })
}
