import { describe, expect, it } from 'vitest'
import { maxSnapshotSize } from './serverHttp'
import { createEmptyTournamentSnapshot } from '../src/domain/snapshot'
import {
  MAX_LOG_ENTRIES,
  MAX_MESSAGE_LENGTH,
  MAX_MESSAGES,
  MAX_SUPERSEDED_SUBMISSIONS,
} from '../src/domain/selfReport/limits'
import type { MatchReport, ReportSubmission, TournamentSnapshot } from '../src/domain/types'

const playerCount = 64
const matchCount = (playerCount * (playerCount - 1)) / 2
const time = '2026-01-01T10:00:00.000Z'
// The longest ids the server accepts from a phone.
const submissionId = 'x'.repeat(64)
const participantId = (index: number) => `player${String(index % playerCount).padStart(2, '0')}`
// Best of seven, every game played.
const games = Array.from({ length: 7 }, () => ({ a: '11', b: '13' }))

const submission = (side: 'a' | 'b', by: string): ReportSubmission => ({
  side,
  by,
  entry: { sets: games },
  at: time,
  submissionId,
})

const worstReport = (a: string, b: string): MatchReport => ({
  state: 'accepted',
  first: submission('a', a),
  correction: submission('b', b),
  sides: { a: [a], b: [b] },
  superseded: Array.from({ length: MAX_SUPERSEDED_SUBMISSIONS }, () => ({ by: a, submissionId })),
  overdueNotifiedAt: time,
})

const worstCase = (): TournamentSnapshot => {
  const base = createEmptyTournamentSnapshot()
  const matches = Array.from({ length: matchCount }, (_, index) => ({
    id: `match${index}`,
    a: participantId(index),
    b: participantId(index + 1),
    scoreA: '11',
    scoreB: '13',
    sets: games,
    court: 12,
    predictedStart: time,
    startedAt: time,
    label: 'M2016',
  }))
  const reports = matches.map(({ id, a, b }) => [id, worstReport(a, b)] as const)
  return {
    ...base,
    players: Array.from({ length: playerCount }, (_, index) => ({
      id: participantId(index),
      name: 'A rather long participant name',
    })),
    rounds: [{ number: 1, phaseId: base.phases[0].id, format: { winningGames: 4 }, matches }],
    selfReport: {
      devices: Object.fromEntries(
        Array.from({ length: playerCount }, (_, index) => [
          participantId(index),
          Array.from({ length: 3 }, () => ({
            deviceId: submissionId,
            keyHash: 'ab'.repeat(32),
            pairedAt: time,
            label: 'x'.repeat(40),
          })),
        ]),
      ),
      reports: Object.fromEntries(reports),
      log: Array.from({ length: MAX_LOG_ENTRIES }, () => ({
        at: time,
        actor: { kind: 'player' as const, id: participantId(0) },
        action: 'organiserResult' as const,
        matchId: 'match2015',
      })),
      messages: Array.from({ length: MAX_MESSAGES }, () => ({
        id: submissionId,
        to: participantId(0),
        text: 'ü'.repeat(MAX_MESSAGE_LENGTH),
        sentAt: time,
      })),
      revokedDeviceIds: Array.from({ length: 1000 }, () => submissionId),
    },
  }
}

describe('the upload limit', () => {
  it('holds a 64-player round robin with a report on every match', () => {
    const json = JSON.stringify(worstCase())

    // Twice the room needed, and still within the about 5 million characters a browser stores.
    expect(Buffer.byteLength(json)).toBeLessThan(maxSnapshotSize / 2)
    expect(json.length).toBeLessThan(4_500_000)
  })
})
