import type { MessageReceipt } from './playerApi'
import type { PlayerMessageView } from './playerView'
import { createStoredList } from './storedList'

// More than the host ever sends one phone, so a read message cannot show up again.
const maxRememberedIds = 200

const isText = (value: unknown): value is string => typeof value === 'string'

/**
 * Which messages were read on this phone. Kept because the host lists a message until the
 * organiser's computer has noted the receipt, which may take long.
 */
export const createReadMemory = (getStorage: () => Storage) => {
  const stored = createStoredList(getStorage, 'tourny-phone-read-messages', isText)
  return {
    list: stored.list,
    add: (messageId: string) => {
      const others = stored.list().filter((id) => id !== messageId)
      stored.write([...others, messageId].slice(-maxRememberedIds))
    },
  }
}

export const getUnreadMessages = (messages: PlayerMessageView[], readIds: string[]) =>
  messages.filter((message) => !readIds.includes(message.id))

/** What the organiser has not noted yet about the listed messages. */
export const getPendingReceipts = (
  messages: PlayerMessageView[],
  readIds: string[],
): MessageReceipt[] =>
  messages.flatMap(({ id, delivered }): MessageReceipt[] => {
    if (readIds.includes(id)) {
      return [{ messageId: id, kind: 'read' }]
    }
    return delivered ? [] : [{ messageId: id, kind: 'delivered' }]
  })
