import { describe, expect, it } from 'vitest'
import { createTournamentStore } from '../../store'
import {
  atMinute,
  playerEvent,
  reportSnapshot,
  score,
  WIN_A,
  WIN_B,
} from '../../test/reportMachine'
import { updateRoundMatch } from '../../tournamentCommands'
import { buildPhaseContext } from '../phases/phaseState'
import { singleEliminationMode } from '../phases/elimination/single'
import { createEmptyTournamentSnapshot, parseTournamentSnapshot } from '../snapshot'
import type { MatchReport, TournamentSnapshot } from '../types'
import { applyTransition } from './applyTransition'
import { reduceReport } from './machine'
import { buildMachineContext } from './machineContext'
import type { MachineContext, MachineEvent } from './machineTypes'
import { emptySelfReport } from './merge'

const open = reportSnapshot()
const scored = reportSnapshot({ match: { sets: [{ a: '21', b: '3' }] } })

const allEvents = (): MachineEvent[] => {
  const entries = [WIN_A, WIN_B, score(21, 0)]
  const players = ['p1', 'p2']
  const playerEvents = players.flatMap((id) => [
    ...entries.map((entry) => playerEvent('report', id, entry)),
    playerEvent('confirm', id, WIN_A),
    playerEvent('accept', id, WIN_B),
    playerEvent('reject', id),
  ])
  const types = ['organiserResult', 'discard', 'lock', 'unlock'] as const
  return [
    ...playerEvents,
    ...types.map((type) => ({ type, at: atMinute(20) })),
    { type: 'overdueCheck', at: atMinute(40) },
    { type: 'pairingChanged', at: atMinute(40) },
  ]
}

/** Every kind of report the machine can produce, found by trying all events on all of them. */
const reachableReports = (contexts: MachineContext[]) => {
  const events = allEvents()
  const shapeOf = (report: MatchReport) => {
    const { state, first, correction, locked, overdueNotifiedAt } = report
    const parts = [state, first?.side, correction?.side, locked, Boolean(overdueNotifiedAt)]
    const bookkeeping = [Boolean(report.superseded), report.lockedByOrganiser]
    return JSON.stringify([...parts, ...bookkeeping, first?.entry, correction?.entry])
  }
  const found = new Map<string, MatchReport>()
  const queue: (MatchReport | undefined)[] = [undefined]
  while (queue.length > 0) {
    const report = queue.shift()
    const results = contexts.flatMap((context) =>
      events.map((event) => reduceReport(report, event, context).report),
    )
    results.forEach((next) => {
      if (next && !found.has(shapeOf(next))) {
        found.set(shapeOf(next), next)
        queue.push(next)
      }
    })
  }
  return [...found.values()]
}

const parse = (snapshot: TournamentSnapshot) =>
  parseTournamentSnapshot(JSON.parse(JSON.stringify(snapshot)))

describe('stored reports', () => {
  const contexts = [open, scored].map((snapshot) => buildMachineContext(snapshot, 'm1'))
  const blocked = {
    ...contexts[0],
    pairing: { ...contexts[0].pairing, isResultBlocked: () => true },
  }

  it('survive parsing in every state the machine can produce', () => {
    const reports = reachableReports([...contexts, blocked])
    const states = new Set(reports.map((report) => report.state))
    expect(states.size).toBe(7)
    reports.forEach((report) => {
      const selfReport = { ...emptySelfReport(), reports: { m1: report } }
      expect(parse({ ...open, selfReport })?.selfReport?.reports.m1).toEqual(report)
    })
  })

  it('and their log entries survive parsing', () => {
    let selfReport = emptySelfReport()
    const history: MachineEvent[] = [
      playerEvent('report', 'p1', WIN_A),
      playerEvent('report', 'p2', WIN_B),
      { type: 'overdueCheck', at: atMinute(30) },
      playerEvent('reject', 'p1'),
      { type: 'unlock', at: atMinute(31) },
    ]
    history.forEach((event) => {
      const transition = reduceReport(selfReport.reports.m1, event, contexts[0])
      selfReport = applyTransition(selfReport, 'm1', transition)
    })
    expect(selfReport.log.map((entry) => entry.action)).toEqual([
      'report',
      'correct',
      'overdue',
      'reject',
      'unlock',
    ])
    expect(parse({ ...open, selfReport })?.selfReport).toEqual(selfReport)
  })

  it('keeps unchanged objects when a transition changes nothing', () => {
    const selfReport = emptySelfReport()
    const nothing = { report: undefined, effects: [] }
    expect(applyTransition(selfReport, 'm1', nothing)).toBe(selfReport)
  })

  it('removes a cleared report and leaves the others as they are', () => {
    const other: MatchReport = { state: 'open', locked: true }
    const selfReport = { ...emptySelfReport(), reports: { m1: other, m2: other } }
    const result = applyTransition(selfReport, 'm1', { report: undefined, effects: [] })
    expect(Object.keys(result.reports)).toEqual(['m2'])
    expect(result.reports.m2).toBe(other)
    expect(result.log).toBe(selfReport.log)
  })
})

describe('applying the result', () => {
  it('yields a match the store takes as a score', () => {
    const store = createTournamentStore(open)
    const context = buildMachineContext(open, 'm1')
    const report = reduceReport(undefined, playerEvent('report', 'p1', WIN_A), context).report
    const result = reduceReport(report, playerEvent('confirm', 'p2', WIN_A), context)
    result.effects.forEach((effect) => {
      if (effect.type === 'applyResult') {
        store.dispatch(updateRoundMatch(0, effect.match))
      }
    })
    expect(store.getState().tournament.rounds[0].matches[0].sets).toEqual(WIN_A.sets)
  })

  /** A semifinal, and a final that has a score although its sides are not decided. */
  const blockedBracket = (): TournamentSnapshot => {
    const base = createEmptyTournamentSnapshot()
    const config = { seeding: 'standard', thirdPlaceMatch: false, formatByRoundFromEnd: [] }
    const phase = { ...base.phases[0], mode: 'singleElimination' as const, config }
    const players = ['p1', 'p2', 'p3', 'p4'].map((id) => ({ id, name: id }))
    const snapshot = { ...base, players, phases: [phase], selfReportingEnabled: true }
    const phaseContext = buildPhaseContext(snapshot, phase.id)
    const [semifinals, final] = singleEliminationMode.initPhase(phaseContext as never, 1)
    const scoredFinal = { ...final.matches[0], sets: [{ a: '21', b: '3' }] }
    return {
      ...snapshot,
      rounds: [
        { ...semifinals, startedAt: atMinute(0) },
        { ...final, matches: [scoredFinal] },
      ],
    }
  }

  it('becomes a conflict when a scored knockout follow-up match is in the way', () => {
    const snapshot = blockedBracket()
    const [semifinal] = snapshot.rounds[0].matches
    const context = buildMachineContext(snapshot, semifinal.id)
    const entry = score(21, 5)
    const first = playerEvent('report', semifinal.a, entry)
    const report = reduceReport(undefined, first, context).report
    const confirm = playerEvent('confirm', semifinal.b, entry)
    const result = reduceReport(report, confirm, context)
    expect(result.report).toMatchObject({ state: 'conflict', locked: true })
    expect(result.effects.map((effect) => effect.type)).not.toContain('applyResult')
    expect(result.effects).toContainEqual({ type: 'notifyOrganiser', notice: 'resultBlocked' })
    const actions = result.effects.flatMap((effect) =>
      effect.type === 'log' ? [effect.entry.action] : [],
    )
    expect(actions).toEqual(['confirm', 'blocked'])
  })
})
