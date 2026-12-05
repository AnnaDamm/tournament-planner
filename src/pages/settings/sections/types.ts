import type { ComponentType } from 'react'
import type { SportLock } from '../../../domain/sports/lock'
import type { Participant, Round, TournamentSettings } from '../../../domain/types'

export type SettingsSectionProps = {
  draft: TournamentSettings
  setDraft: (update: (draft: TournamentSettings) => TournamentSettings) => void
  /** Any round started: structure-changing fields are locked. */
  started: boolean
  /** Participants, rounds and sport lock of the tournament being edited (open or only stored). */
  players: Participant[]
  rounds: Round[]
  sportLock: SportLock
}

export type SettingsSection = {
  id: string
  order: number
  Component: ComponentType<SettingsSectionProps>
}
