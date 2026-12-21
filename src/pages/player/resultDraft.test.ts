import { describe, expect, it } from 'vitest'
import { makePlayerMatch } from '../../test/playerViewFixtures'
import type { PlayerScoring } from '../../live/playerView'
import { toPairing } from './matchModel'
import { checkDraft, countGameFields, describeFromSide, toDraft, type Draft } from './resultDraft'

const badminton = toPairing(makePlayerMatch(), { sport: 'badminton' })

const games = (...scores: [string, string][]): Draft => ({
  games: scores.map(([own, other]) => ({ own, other })),
})

const errorOf = (draft: Draft, scoring: PlayerScoring = { sport: 'badminton' }) => {
  const checked = checkDraft(toPairing(makePlayerMatch(), scoring), draft, 'b')
  return 'error' in checked ? checked.error : null
}

describe('building an entry from the form', () => {
  it('sends the games in the order a, b', () => {
    const checked = checkDraft(badminton, games(['15', '11'], ['15', '09'], ['', '']), 'b')

    expect(checked).toEqual({
      entry: {
        sets: [
          { a: '11', b: '15' },
          { a: '9', b: '15' },
        ],
      },
    })
  })

  it('shows a reported entry from the own side again', () => {
    const entry = { sets: [{ a: '11', b: '15' }] }

    expect(toDraft(entry, 'b').games).toEqual([{ own: '15', other: '11' }])
    expect(describeFromSide(badminton, entry, 'a').games).toEqual([{ own: '11', other: '15' }])
  })

  it('turns "I won" into the side that won', () => {
    const pairing = toPairing(makePlayerMatch(), { sport: 'other', rules: 'outcomeOnly' })

    expect(checkDraft(pairing, { games: [], outcome: 'win' }, 'b')).toEqual({
      entry: { outcome: 'b' },
    })
    expect(describeFromSide(pairing, { outcome: 'b' }, 'a').outcome).toBe('loss')
  })

  it.each([
    ['nothing', games(['', '']), 'phoneErrorEmpty', 0],
    ['one side only', games(['15', '']), 'phoneErrorBothScores', 0],
    ['letters', games(['15', 'x']), 'phoneErrorBothScores', 0],
    ['a tied game', games(['15', '11'], ['14', '14']), 'phoneErrorNoGameWinner', 1],
    ['an undecided match', games(['15', '11']), 'phoneErrorNotFinished', null],
    [
      'a game after the deciding one',
      games(['15', '1'], ['15', '2'], ['15', '3']),
      'phoneErrorExtraGames',
      null,
    ],
  ])('refuses %s', (_name, draft, key, gameIndex) => {
    expect(errorOf(draft)).toEqual({ message: { key }, gameIndex })
  })

  it('uses the messages of the scoring rules', () => {
    expect(errorOf(games(['3', '4']), { sport: 'darts' })?.message.key).toBe(
      'sportsCountdownOneZero',
    )
  })

  it('asks for the winner of a skipped game when games have no points', () => {
    const error = errorOf(games(['', ''], ['1', '0']), { sport: 'esports' })

    expect(error).toEqual({ message: { key: 'phoneErrorGameSkipped' }, gameIndex: 0 })
  })

  it('says that a draw is not allowed', () => {
    const match = makePlayerMatch({ format: { winningGames: 1, noDraws: true } })
    const checked = checkDraft(toPairing(match, { sport: 'football' }), games(['2', '2']), 'b')

    expect(checked).toEqual({ error: { message: { key: 'phoneErrorNoDraw' }, gameIndex: 0 } })
  })

  it('offers a third game once the first two are shared', () => {
    expect(countGameFields(badminton, games(['', '']), 'b')).toBe(2)
    expect(countGameFields(badminton, games(['15', '1'], ['1', '15']), 'b')).toBe(3)
  })
})
