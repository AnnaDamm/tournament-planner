import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PendingSignups } from './PendingSignups'

const render = (count: number) => {
  const signups = Array.from({ length: count }, (_, index) => ({
    signupId: `s${index}`,
    name: `Name ${index}`,
    members: [],
    tournamentId: 't',
    expiresAt: 1,
  }))
  const props = { signups, onAccept: () => undefined, onDecline: () => undefined }
  return renderToStaticMarkup(createElement(PendingSignups, props))
}

describe('the list of waiting sign-ups', () => {
  it('keeps its live region as the first element, empty and filled, so it is never mounted anew', () => {
    const empty = render(0)
    const filled = render(1)

    expect(empty.startsWith('<output')).toBe(true)
    expect(filled.startsWith('<output')).toBe(true)
    expect(filled.match(/<output/g)).toHaveLength(1)
    expect(filled.indexOf('<section')).toBeGreaterThan(filled.indexOf('</output>'))
  })
})
