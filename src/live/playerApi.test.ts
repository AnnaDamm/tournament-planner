import { describe, expect, it } from 'vitest'
import { makeMemoryStorage, makeRegistration } from '../test/playerFixtures'
import { createPlayerApi } from './playerApi'
import { redeemPairingCode } from './playerPairing'
import { createRegistrationStore } from './playerSession'

const answering = (status: number, body: unknown = {}) =>
  createPlayerApi(async () => new Response(JSON.stringify(body), { status }))

describe('redeeming a code', () => {
  it.each([
    [401, 'badCode'],
    [403, 'disabled'],
    [409, 'otherTournament'],
    [429, 'tooMany'],
    [503, 'notReady'],
    [500, 'unreachable'],
  ])('explains the answer %i as %s', async (status, kind) => {
    expect(await answering(status).pair('code')).toEqual({ kind })
  })

  it('keeps the retry-after of the host', async () => {
    const api = createPlayerApi(
      async () => new Response('{}', { status: 503, headers: { 'retry-after': '5' } }),
    )
    expect(await api.pair('code')).toEqual({ kind: 'notReady', retryAfterMs: 5_000 })
  })

  it('stores the new key', async () => {
    const storage = makeMemoryStorage()
    const store = createRegistrationStore(() => storage)
    const api = answering(200, makeRegistration('t1'))
    expect(await redeemPairingCode({ api, store }, 'code')).toEqual({
      kind: 'paired',
      isStored: true,
    })
    expect(store.list()).toEqual([makeRegistration('t1')])
  })
})

describe('ending a registration', () => {
  const signal = new AbortController().signal

  it('only believes "revoked" when the host says so', async () => {
    const registration = makeRegistration('t1')
    const unknown = answering(401, { reason: 'unknown' })
    const revoked = answering(401, { reason: 'revoked' })
    expect(await unknown.openStream(registration, signal)).toEqual({
      kind: 'refused',
      refusal: 'unknownDevice',
    })
    expect(await revoked.openStream(registration, signal)).toEqual({
      kind: 'refused',
      refusal: 'revoked',
    })
    expect(await unknown.unpair(registration)).toBe(false)
    expect(await revoked.unpair(registration)).toBe(true)
  })
})
