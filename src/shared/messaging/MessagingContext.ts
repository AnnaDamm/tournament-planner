import { createContext, useContext } from 'react'

export type MessageRequest = {
  participantIds: string[]
  /** The court of the match the message is sent from, offered as a template. */
  court?: number
}

type Messaging = { open: (request: MessageRequest) => void }

/** Null where messages cannot be sent: without the local network server and for viewers. */
export const MessagingContext = createContext<Messaging | null>(null)

export const useMessaging = () => useContext(MessagingContext)
