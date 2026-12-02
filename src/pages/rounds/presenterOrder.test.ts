import { describe, expect, it } from 'vitest'
import { getPresenterRange, splitForPresenter } from './presenterOrder'

type Item = { key: string; roundIndex?: number }
const phase = (key: string): Item => ({ key })
const round = (key: string, roundIndex: number): Item => ({ key, roundIndex })
const keys = (items: Item[]) => items.map((item) => item.key)
const none = { start: -1, end: -1 }

describe('presenter order', () => {
  it('single-phase knockout: the running round leads, the bracket and finished rounds follow', () => {
    const items = [phase('bracket'), round('r1', 0), round('r2', 1), round('r3', 2)]
    const { group, after } = splitForPresenter(items, 2, 2)
    expect(keys(group)).toEqual(['r2'])
    expect(keys(after)).toEqual(['r3', 'bracket', 'r1'])
  })

  it('keeps the phase view of the running round right behind it', () => {
    const items = [phase('bracket'), round('r1', 0), round('r2', 1)]
    const { group, after } = splitForPresenter(items, 1, 1)
    expect(keys(group)).toEqual(['r1'])
    expect(keys(after)).toEqual(['bracket', 'r2'])
  })

  it('multi-phase with phase 2 running: finished phase 1 comes last, newest round first', () => {
    const items = [
      phase('h1'),
      round('r1', 0),
      round('r2', 1),
      phase('h2'),
      round('r3', 2),
      round('r4', 3),
    ]
    const { group, after } = splitForPresenter(items, 4, 4)
    expect(keys(group)).toEqual(['r3'])
    expect(keys(after)).toEqual(['h2', 'r4', 'h1', 'r2', 'r1'])
  })

  it('without a running round the first unfinished round leads', () => {
    const items = [round('r1', 0), round('r2', 1), round('r3', 2)]
    const range = getPresenterRange(items, none, (index) => index >= 1)
    expect(range).toEqual({ start: 1, end: 1 })
    expect(keys(splitForPresenter(items, range.start, range.end).after)).toEqual(['r3', 'r1'])
  })

  it('with everything finished the latest round leads, older rounds newest first', () => {
    const items = [phase('h1'), round('r1', 0), round('r2', 1), round('r3', 2)]
    const range = getPresenterRange(items, none, () => false)
    expect(range).toEqual({ start: 3, end: 3 })
    const { group, after } = splitForPresenter(items, range.start, range.end)
    expect(keys(group)).toEqual(['r3'])
    expect(keys(after)).toEqual(['h1', 'r2', 'r1'])
  })

  it('a skipped grand final reset never leads, neither as open nor as latest round', () => {
    const items = [phase('bracket'), round('gf', 0), round('reset', 1)]
    const skipped = (index: number) => index === 1
    // The skipped reset is never complete, so it would otherwise count as the first open round.
    expect(getPresenterRange(items, none, (index) => index === 1, skipped)).toEqual({
      start: 1,
      end: 1,
    })
    const range = getPresenterRange(items, none, () => false, skipped)
    expect(range).toEqual({ start: 1, end: 1 })
    expect(keys(splitForPresenter(items, range.start, range.end).group)).toEqual(['gf'])
  })

  it('returns the items unchanged when there are no rounds', () => {
    const items = [phase('h1')]
    const range = getPresenterRange(items, none, () => false)
    expect(keys(splitForPresenter(items, range.start, range.end).after)).toEqual(['h1'])
  })
})
