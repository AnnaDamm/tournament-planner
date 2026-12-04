import type { RefObject } from 'react'
import type { LocalMasterConfig } from '../liveSharing'

export type TournamentSession = {
  localMaster: LocalMasterConfig | null
  readOnly: boolean
  isLive: boolean
}

export type TournamentDialogRefs = {
  bulkRef: RefObject<HTMLDialogElement | null>
  bulkInputRef: RefObject<HTMLTextAreaElement | null>
  confirmRef: RefObject<HTMLDialogElement | null>
}

export type TournamentDraft = {
  draft: string
  setDraft: (value: string) => void
}
