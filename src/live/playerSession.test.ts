import { describe, expect, it } from 'vitest'
import { makeMemoryStorage, makeRegistration } from '../test/playerFixtures'
import { createRegistrationStore } from './playerSession'

describe('registrations of a phone', () => {
  it('keeps one key per tournament, newest first', () => {
    const storage = makeMemoryStorage()
    const store = createRegistrationStore(() => storage)
    store.save(makeRegistration('t1'))
    store.save(makeRegistration('t2'))
    store.save(makeRegistration('t1', { deviceId: 'again' }))
    const reloaded = createRegistrationStore(() => storage)
    expect(reloaded.list().map((item) => item.deviceId)).toEqual(['again', 'device-t2'])
  })

  it('removes by device, so an old key does not take a newer one with it', () => {
    const storage = makeMemoryStorage()
    const store = createRegistrationStore(() => storage)
    store.save(makeRegistration('t1', { deviceId: 'new' }))
    store.remove('old')
    expect(store.list()).toHaveLength(1)
  })

  it('keeps the registration for the page when the browser refuses to store it', () => {
    const store = createRegistrationStore(() => {
      throw new Error('blocked')
    })
    expect(store.save(makeRegistration('t1'))).toBe(false)
    expect(store.list()).toHaveLength(1)
  })
})
