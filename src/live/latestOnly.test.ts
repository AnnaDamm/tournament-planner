import { describe, expect, it } from 'vitest'
import { createLatestOnly } from './latestOnly'

describe('answers of requests', () => {
  it('ignores one that arrives after a newer request was started', async () => {
    const run = createLatestOnly()
    const received: string[] = []
    const receive = (answer: string) => received.push(answer)
    let answerFirst = (_answer: string) => {}
    const first = new Promise<string>((resolve) => (answerFirst = resolve))
    const firstDone = run(first, receive)
    await run(Promise.resolve('second'), receive)
    answerFirst('first')
    await firstDone
    expect(received).toEqual(['second'])
  })
})
