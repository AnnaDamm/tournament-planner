import { describe, expect, it, vi } from 'vitest'
import { createPairingCodeSession } from './pairingCodeSession'

const target = { tournamentId: 't1', participantId: 'p1' }
const code = { token: 'abc', expiresAt: '2026-01-01T10:00:00.000Z' }

const createApi = () => ({
  createPairingCode: vi.fn(async () => code),
  cancelPairingCode: vi.fn(async () => undefined),
})

describe('codes of the QR dialog', () => {
  it('cancels its code by token when the dialog closes', async () => {
    const api = createApi()
    const session = createPairingCodeSession(api, target)
    await session.request()
    expect(api.cancelPairingCode).not.toHaveBeenCalled()
    session.close()
    expect(api.cancelPairingCode.mock.calls).toEqual([[code.token]])
  })

  it('also cancels a code that arrives after closing', async () => {
    const api = createApi()
    const session = createPairingCodeSession(api, target)
    const request = session.request()
    session.close()
    await request
    expect(api.cancelPairingCode.mock.calls).toEqual([[code.token]])
  })
})
