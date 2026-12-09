import { describe, expect, it } from 'vitest'
import { stubLocalStorage } from '../test/localStorageStub'
import { createReadMemory, getPendingReceipts, getUnreadMessages } from './messageReceipts'

const message = (id: string, delivered = false) => ({
  id,
  text: 'Hi',
  sentAt: '2026-01-01T10:00:00.000Z',
  delivered,
})

describe('messages on the phone', () => {
  it('remembers read messages across a reload', () => {
    stubLocalStorage()
    createReadMemory(() => localStorage).add('n1')
    const readIds = createReadMemory(() => localStorage).list()
    expect(getUnreadMessages([message('n1'), message('n2')], readIds)).toEqual([message('n2')])
  })

  it('confirms what the organiser has not noted yet', () => {
    const messages = [message('n1', true), message('n2'), message('n3', true)]
    expect(getPendingReceipts(messages, ['n3'])).toEqual([
      { messageId: 'n2', kind: 'delivered' },
      { messageId: 'n3', kind: 'read' },
    ])
  })
})
