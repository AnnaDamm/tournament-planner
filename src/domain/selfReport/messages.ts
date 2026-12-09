import type { ParticipantId, PlayerMessage, SelfReportState } from '../types'
import { getDeviceStatus } from './devices'
import { MAX_MESSAGE_LENGTH, MAX_MESSAGES } from './limits'

/** Plain text of limited length. Line breaks are kept, other control characters are not. */
export const cleanMessageText = (text: string) =>
  text
    .replace(/[^\P{Cc}\n]/gu, '')
    .trim()
    .slice(0, MAX_MESSAGE_LENGTH)

/** Makes room by dropping read messages first, so one that still waits for a phone survives. */
const capMessages = (messages: PlayerMessage[]) => {
  const excess = Math.max(0, messages.length - MAX_MESSAGES)
  const dropped = new Set(messages.filter((message) => message.readAt).slice(0, excess))
  const kept = messages.filter((message) => !dropped.has(message))
  return kept.slice(-MAX_MESSAGES)
}

export type NewMessage = {
  to: ParticipantId[]
  text: string
  at: string
  createMessageId: () => string
}

/**
 * Adds one message per recipient with a registered phone. The same section when there is no such
 * recipient or no text.
 */
export const addMessages = (
  section: SelfReportState,
  { to, text, at, createMessageId }: NewMessage,
): SelfReportState => {
  const cleaned = cleanMessageText(text)
  const recipients = [...new Set(to)].filter(
    (participantId) => getDeviceStatus(section, participantId).kind === 'registered',
  )
  if (!cleaned || recipients.length === 0) {
    return section
  }
  const added = recipients.map((participantId) => ({
    id: createMessageId(),
    to: participantId,
    text: cleaned,
    sentAt: at,
  }))
  return { ...section, messages: capMessages([...section.messages, ...added]) }
}

export type Receipt = {
  kind: 'delivered' | 'read'
  messageId: string
  /** Whose phone sent it; only the recipient's counts. */
  participantId: ParticipantId
  at: string
}

const withReceipt = (message: PlayerMessage, { kind, at }: Receipt): PlayerMessage => {
  const deliveredAt = message.deliveredAt ?? at
  if (kind === 'delivered') {
    return message.deliveredAt ? message : { ...message, deliveredAt }
  }
  // A message cannot be read without having arrived.
  return message.readAt ? message : { ...message, deliveredAt, readAt: at }
}

/** The same section when the receipt changes nothing, for example when it arrives again. */
export const applyReceipt = (section: SelfReportState, receipt: Receipt): SelfReportState => {
  let isChanged = false
  const messages = section.messages.map((message) => {
    if (message.id !== receipt.messageId || message.to !== receipt.participantId) {
      return message
    }
    const next = withReceipt(message, receipt)
    isChanged ||= next !== message
    return next
  })
  return isChanged ? { ...section, messages } : section
}

export type DeliveryStatus = 'read' | 'delivered' | 'waiting' | 'offline' | 'unregistered'

/** `onlineDeviceIds` is null while the host did not say which phones are connected. */
export const getDeliveryStatus = (
  section: SelfReportState | undefined,
  message: PlayerMessage,
  onlineDeviceIds: ReadonlySet<string> | null,
): DeliveryStatus => {
  if (message.readAt) {
    return 'read'
  }
  if (message.deliveredAt) {
    return 'delivered'
  }
  const device = getDeviceStatus(section, message.to)
  if (device.kind !== 'registered') {
    return 'unregistered'
  }
  const isOffline = onlineDeviceIds !== null && !onlineDeviceIds.has(device.deviceId)
  return isOffline ? 'offline' : 'waiting'
}
