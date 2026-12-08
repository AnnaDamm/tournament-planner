import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import { buildMachineContext } from '../domain/selfReport/machineContext'
import { reduceReport } from '../domain/selfReport/machine'
import type { MachineEvent, PlayerAction, PlayerEvent } from '../domain/selfReport/machineTypes'
import type { Match, MatchReport, ReportEntry, Round, TournamentSnapshot } from '../domain/types'

/** Minutes after ten o'clock. */
export const atMinute = (minute: number) => new Date(Date.UTC(2026, 0, 1, 10, minute)).toISOString()

export const score = (a: string | number, b: string | number): ReportEntry => ({
  sets: [{ a: String(a), b: String(b) }],
})

export const WIN_A = score(21, 15)
export const WIN_B = score(12, 21)
export const OTHER_WIN_A = score(21, 19)

type SnapshotOptions = {
  match?: Partial<Match>
  round?: Partial<Round>
  snapshot?: Partial<TournamentSnapshot>
}

/** One started round with the match m1 (p1 against p2), self-reporting on, 10 minutes limit. */
export const reportSnapshot = (options: SnapshotOptions = {}): TournamentSnapshot => {
  const base = createEmptyTournamentSnapshot()
  const match: Match = { id: 'm1', a: 'p1', b: 'p2', scoreA: '', scoreB: '', ...options.match }
  const round: Round = {
    number: 1,
    phaseId: base.phases[0].id,
    format: { winningGames: 1 },
    startedAt: atMinute(0),
    matches: [match],
    ...options.round,
  }
  return {
    ...base,
    players: ['p1', 'p2', 'p3', 'p4'].map((id) => ({ id, name: id })),
    rounds: [round],
    selfReportingEnabled: true,
    reportOverdueMinutes: 10,
    ...options.snapshot,
  }
}

let submissions = 0

export const playerEvent = (
  type: PlayerAction,
  participantId: string,
  entry?: ReportEntry,
  extra: Partial<PlayerEvent> = {},
): PlayerEvent => {
  submissions += 1
  return {
    type,
    participantId,
    entry,
    submissionId: `s${submissions}`,
    at: atMinute(1),
    ...extra,
  }
}

export const apply = (
  report: MatchReport | undefined,
  event: MachineEvent,
  snapshot = reportSnapshot(),
) => reduceReport(report, event, buildMachineContext(snapshot, 'm1'))

export const run = (events: MachineEvent[], snapshot = reportSnapshot()) =>
  events.reduce<MatchReport | undefined>(
    (report, event) => apply(report, event, snapshot).report,
    undefined,
  )
