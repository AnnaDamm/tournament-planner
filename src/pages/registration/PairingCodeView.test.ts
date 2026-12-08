import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PairingCodeView } from './PairingCodeView'

const render = (expiresAt: string, isLarge: boolean) =>
  renderToStaticMarkup(
    createElement(PairingCodeView, {
      code: { token: 'secret-token', expiresAt },
      viewerUrl: 'http://192.168.0.2:8080/',
      name: 'Anna',
      isLarge,
    }),
  )

const inFiveMinutes = () => new Date(Date.now() + 5 * 60_000).toISOString()

describe('pairing code view', () => {
  it('writes the link out only in the dialog, not on the projector', () => {
    expect(render(inFiveMinutes(), false)).toContain('secret-token')
    expect(render(inFiveMinutes(), true)).not.toContain('secret-token')
  })

  it('shows no code once it has expired', () => {
    const html = render('2020-01-01T00:00:00.000Z', true)
    expect(html).toContain('role="alert"')
    expect(html).not.toContain('<img')
  })
})
