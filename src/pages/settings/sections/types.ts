import type { ComponentType } from 'react'
import type { MessageKey } from '../../../i18n'
import type { SportLock } from '../../../domain/sports/lock'
import type { Participant, TournamentSettings } from '../../../domain/types'

export type SettingsSectionProps = {
  draft: TournamentSettings
  setDraft: (update: (draft: TournamentSettings) => TournamentSettings) => void
  /** Any round started: structure-changing fields are locked. */
  started: boolean
  /** Participants and sport lock of the tournament being edited (open or only stored). */
  players: Participant[]
  sportLock: SportLock
}

export type SettingsSection = {
  /** Also the id of the card, so the heading and the navigation link are derived from it. */
  id: string
  order: number
  /** Message key of the card heading, shown in the section navigation too. */
  titleKey: MessageKey
  /** Sections that do not apply to the draft (for example teams) are left out. */
  isVisible?: (draft: TournamentSettings) => boolean
  Component: ComponentType<SettingsSectionProps>
}
