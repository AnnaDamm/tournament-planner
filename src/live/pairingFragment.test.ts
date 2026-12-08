import { describe, expect, it, vi } from 'vitest'
import { isPlayerPath, takePairingToken } from './pairingFragment'

const createHistory = () => ({ state: null, replaceState: vi.fn() })

describe('pairing code in the link', () => {
  it('takes the code and removes it from the address bar', () => {
    const history = createHistory()
    const location = { pathname: '/player', search: '', hash: '#pair=abc-_1' }
    expect(takePairingToken(location, history)).toBe('abc-_1')
    expect(history.replaceState.mock.calls).toEqual([[null, '', '/player']])
  })

  it('leaves an address without a code alone', () => {
    const history = createHistory()
    expect(takePairingToken({ pathname: '/player', search: '', hash: '' }, history)).toBeNull()
    expect(history.replaceState).not.toHaveBeenCalled()
  })

  it('recognises the page of the players under any base path', () => {
    expect(isPlayerPath('/player', '/')).toBe(true)
    expect(isPlayerPath('/app/player/', '/app/')).toBe(true)
    expect(isPlayerPath('/table', '/')).toBe(false)
  })
})
