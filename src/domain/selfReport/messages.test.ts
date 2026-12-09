import { describe, expect, it } from 'vitest'
import { makeSelfReport } from '../../test/selfReportFixtures'
import type { SelfReportState } from '../types'
import { MAX_MESSAGE_LENGTH, MAX_MESSAGES } from './limits'
import { addMessages, applyReceipt, cleanMessageText, getDeliveryStatus } from './messages'

const at = '2026-02-01T10:00:00.000Z'

const withPhones = (...participantIds: string[]): SelfReportState => ({
  ...makeSelfReport(),
  devices: Object.fromEntries(
    participantIds.map((id) => [
      id,
      [{ deviceId: `device-${id}`, keyHash: 'a'.repeat(64), pairedAt: at }],
    ]),
  ),
  messages: [],
})

const send = (section: SelfReportState, to: string[], text = 'Please come over') => {
  let count = 0
  const createMessageId = () => `new${(count += 1)}`
  return addMessages(section, { to, text, at, createMessageId })
}

describe('sending messages', () => {
  it('cleans the text, keeping line breaks, and limits it', () => {
    expect(cleanMessageText('  Court\x07 3\nnow\t ')).toBe('Court 3\nnow')
    expect(cleanMessageText('x'.repeat(1000))).toHaveLength(MAX_MESSAGE_LENGTH)
    expect(cleanMessageText(' \x00 ')).toBe('')
  })

  it('writes one message per recipient with a registered phone', () => {
    const next = send(withPhones('p1', 'p2'), ['p1', 'p2', 'p3', 'p1'])
    expect(next.messages.map((message) => message.to)).toEqual(['p1', 'p2'])
  })

  it('changes nothing without a text or a registered recipient', () => {
    const section = withPhones('p1')
    expect(send(section, ['p3'])).toBe(section)
    expect(send(section, ['p1'], '  ')).toBe(section)
  })

  it('stays within the limit and drops read messages first', () => {
    const messages = Array.from({ length: MAX_MESSAGES }, (_, index) => ({
      id: `old${index}`,
      to: 'p1',
      text: 'x',
      sentAt: at,
      ...(index === 5 ? { readAt: at } : {}),
    }))
    const next = send({ ...withPhones('p1'), messages }, ['p1'])
    expect(next.messages).toHaveLength(MAX_MESSAGES)
    expect(next.messages[0].id).toBe('old0')
    expect(next.messages.some((message) => message.id === 'old5')).toBe(false)
  })
})

describe('receipts and status', () => {
  const sent = send(withPhones('p1'), ['p1'])
  const receipt = { messageId: 'new1', participantId: 'p1', at }
  const statusOf = (section: SelfReportState, online: string[] | null) =>
    getDeliveryStatus(section, section.messages[0], online && new Set(online))

  it('goes from waiting or offline to delivered and read', () => {
    expect(statusOf(sent, null)).toBe('waiting')
    expect(statusOf(sent, ['device-p1'])).toBe('waiting')
    expect(statusOf(sent, [])).toBe('offline')
    const delivered = applyReceipt(sent, { ...receipt, kind: 'delivered' })
    expect(statusOf(delivered, [])).toBe('delivered')
    const read = applyReceipt(delivered, { ...receipt, kind: 'read' })
    expect(statusOf(read, [])).toBe('read')
    expect(applyReceipt(read, { ...receipt, kind: 'read' })).toBe(read)
    expect(applyReceipt(read, { ...receipt, kind: 'delivered' })).toBe(read)
  })

  it('counts a read message as delivered', () => {
    const read = applyReceipt(sent, { ...receipt, kind: 'read' })
    expect(read.messages[0]).toMatchObject({ deliveredAt: at, readAt: at })
  })

  it('ignores receipts of somebody else', () => {
    expect(applyReceipt(sent, { ...receipt, participantId: 'p2', kind: 'read' })).toBe(sent)
  })

  it('says when the phone was revoked before the message arrived', () => {
    expect(statusOf({ ...sent, devices: {} }, null)).toBe('unregistered')
  })
})
