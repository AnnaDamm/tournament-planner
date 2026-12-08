import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RegistrationRow } from './RegistrationRow'

const row = {
  id: 'p1',
  name: 'Anna',
  members: '',
  isWithdrawn: false,
  status: { kind: 'none' as const },
}

describe('registration row', () => {
  it('points from the disabled code button to the explanation', () => {
    const html = renderToStaticMarkup(
      createElement(RegistrationRow, {
        row,
        canShowCode: false,
        explanationIds: 'why',
        onShowCode: () => undefined,
        onRevoke: () => undefined,
      }),
    )
    expect(html).toContain('aria-disabled="true"')
    expect(html).toContain('aria-describedby="why"')
  })
})
