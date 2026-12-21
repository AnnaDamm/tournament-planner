import { describe, expect, it } from 'vitest'
import { playerMatches } from '../../../server/serverPlayerMatches'
import type { PlayerMatch, PlayerReportView, PlayerSubmissionView } from '../../live/playerView'
import { parsePlayerView } from '../../live/playerView'
import { makePlayerMatch, makePlayerView } from '../../test/playerViewFixtures'
import { actionButtons, actionsKey } from './actionButtons'
import { groupMatches, situationOf } from './matchModel'

const scoring = { sport: 'badminton' } as const
const sent = (side: 'a' | 'b'): PlayerSubmissionView => ({
  side,
  entry: { sets: [{ a: '15', b: '1' }] },
  at: 'then',
  submissionId: `s-${side}`,
})

const labelsFor = (report: PlayerReportView | undefined) => {
  const match = makePlayerMatch({ report })
  const buttons = actionButtons(match, situationOf(match, scoring), undefined)
  return buttons.map((button) => button.label)
}

describe('what a player can do', () => {
  it('follows the report from the own side', () => {
    expect(labelsFor(undefined)).toEqual(['phoneEnterResult'])
    expect(labelsFor({ state: 'reported', first: sent('b') })).toEqual(['phoneChangeResult'])
    expect(labelsFor({ state: 'reported', first: sent('a') })).toEqual([
      'phoneConfirmResult',
      'phoneCorrectResult',
    ])
    expect(labelsFor({ state: 'corrected', first: sent('b'), correction: sent('a') })).toEqual([
      'phoneAcceptCorrection',
      'phoneRejectCorrection',
    ])
    expect(labelsFor({ state: 'corrected', first: sent('a'), correction: sent('b') })).toEqual([])
    expect(labelsFor({ state: 'conflict', first: sent('a') })).toEqual([])
  })

  it('offers nothing for a locked or not yet started match', () => {
    expect(situationOf(makePlayerMatch({ locked: true }), scoring)).toBe('locked')
    expect(situationOf(makePlayerMatch({ isRoundStarted: false }), scoring)).toBe('upcoming')
  })
})

describe('an open entry step', () => {
  const keyOf = (change: Partial<PlayerMatch>) => actionsKey(makePlayerMatch(change), 'enter')

  it('stays while only the court changes', () => {
    expect(keyOf({ court: 4 })).toBe(keyOf({}))
  })

  it('is closed by another opponent or swapped sides', () => {
    expect(keyOf({ names: { a: ['Cem'], b: ['Anna'] } })).not.toBe(keyOf({}))
    expect(keyOf({ side: 'a' })).not.toBe(keyOf({}))
  })
})

describe('the lists of the page', () => {
  it('keeps a partly typed best of three among the running matches', () => {
    const partly = makePlayerMatch({ result: { sets: [{ a: '15', b: '1' }] } })
    const walkover = makePlayerMatch({ matchId: 'm2', result: { walkover: 'a' } })
    const later = makePlayerMatch({ matchId: 'm3', isRoundStarted: false })
    const { current, next, past } = groupMatches(makePlayerView([partly, walkover, later]))

    expect(current).toEqual([partly])
    expect(past).toEqual([walkover])
    expect(next).toEqual(later)
    expect(situationOf(partly, scoring)).toBe('organiserEntering')
  })

  it('reads the matches as the host sends them', () => {
    const snapshot = {
      players: [
        { id: 'p1', name: 'Anna' },
        { id: 'p2', name: 'Ben' },
      ],
      rounds: [
        {
          number: 1,
          startedAt: '2026-01-01T10:00:00.000Z',
          format: { winningGames: 1 },
          matches: [{ id: 'm1', a: 'p2', b: 'p1', scoreA: '', scoreB: '', court: 2 }],
        },
      ],
    }
    const data = { tournamentId: 't1', participantId: 'p1', scoring }
    const view = parsePlayerView(
      JSON.stringify({ ...data, matches: playerMatches(snapshot, 'p1'), byes: [] }),
    )

    expect(view?.matches[0]).toMatchObject({ side: 'b', court: 2, names: { a: ['Ben'] } })
  })
})
