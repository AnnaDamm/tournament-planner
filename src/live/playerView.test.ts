import { describe, expect, it } from 'vitest'
import { parsePlayerView } from './playerView'
import { makePlayerView } from '../test/playerViewFixtures'

const parseWith = (refusals: unknown) =>
  parsePlayerView(JSON.stringify({ ...makePlayerView([]), refusals }))

describe('the refusals of a phone view', () => {
  const refusal = { submissionId: 's1', matchId: 'm1', reason: 'has-result', at: 'now' }

  it('are read', () => {
    expect(parseWith([refusal])?.refusals).toEqual([refusal])
  })

  it('leave out unknown reasons and damaged entries', () => {
    const unknown = { ...refusal, reason: 'new-reason' }
    expect(parseWith([unknown, 3, { reason: 'locked' }, refusal])?.refusals).toEqual([refusal])
  })

  it('are empty when an older host sends none', () => {
    const { refusals: _none, ...older } = makePlayerView([])
    expect(parsePlayerView(JSON.stringify(older))?.refusals).toEqual([])
  })
})
