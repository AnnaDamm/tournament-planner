import { describe, expect, it } from 'vitest'
import { emptySelfReport } from './domain/selfReport/merge'
import { applyInboxEvent } from './live/applyInboxEvent'
import { createTournamentStore, type AppStore } from './store'
import { makeDevice } from './test/selfReportFixtures'
import { reportSnapshot } from './test/reportMachine'
import { serializeTournament } from './tournamentExport'
import { sendPlayerMessage, toggleParticipantWithdrawal } from './tournamentCommands'
import { undoLastChange } from './undoHistory'

const storeWithPhone = () => {
  const selfReport = { ...emptySelfReport(), devices: { p1: [makeDevice('d1')] } }
  return createTournamentStore(reportSnapshot({ snapshot: { selfReport } }))
}

const messagesOf = (store: AppStore) => store.getState().tournament.selfReport?.messages ?? []

const undo = (store: AppStore) =>
  undoLastChange(store.undoHistory, store.dispatch, () => store.getState().tournament)

const receive = (store: AppStore, kind: 'delivered' | 'read') => {
  const data = {
    tournamentId: store.getState().tournament.id,
    participantId: 'p1',
    deviceId: 'd1',
    messageId: messagesOf(store)[0].id,
    at: '2026-01-01T10:05:00.000Z',
  }
  return applyInboxEvent(store, { event: kind, data: JSON.stringify(data) })
}

describe('messages to players', () => {
  it('stores a message for a registered phone and its receipts', () => {
    const store = storeWithPhone()

    store.dispatch(sendPlayerMessage(['p1', 'p2'], 'Court 3'))
    expect(messagesOf(store)).toMatchObject([{ to: 'p1', text: 'Court 3' }])

    expect(receive(store, 'delivered')).toBe(true)
    expect(receive(store, 'read')).toBe(true)
    expect(messagesOf(store)[0].readAt).toBe('2026-01-01T10:05:00.000Z')
  })

  it('neither loses nor repeats a message on undo, and keeps the undo history', () => {
    const store = storeWithPhone()
    store.dispatch(toggleParticipantWithdrawal('p3'))

    store.dispatch(sendPlayerMessage(['p1'], 'Court 3'))
    receive(store, 'read')
    const sent = messagesOf(store)

    expect(undo(store)).toBeDefined()
    expect(messagesOf(store)).toEqual(sent)
  })

  it('never exports messages', () => {
    const store = storeWithPhone()
    store.dispatch(sendPlayerMessage(['p1'], 'TOP-SECRET-TEXT'))

    expect(serializeTournament(store.getState().tournament)).not.toContain('TOP-SECRET-TEXT')
  })
})
