import type { ComponentType } from 'react'
import type { MessageKey } from '../../i18n'

/** Optional UI of a phase mode; a mode without an entry uses the defaults. */
export type PhaseView = {
  /** Mode-specific part of the phase settings. */
  ConfigEditor?: ComponentType<{
    config: unknown
    onChange: (config: unknown) => void
    disabled: boolean
    /** Prefix for the element ids of the editor; unique per phase card. */
    idPrefix?: string
  }>
  /**
   * Settings that stay editable after the phase started (for example the planned rounds of a Swiss
   * phase); rendered outside the disabled part of the phase card.
   */
  LiveConfigEditor?: ComponentType<{
    config: unknown
    onChange: (config: unknown) => void
    /** Rounds of this phase that exist already. */
    playedRounds: number
    /** Participants the phase has (or will have) at its start. */
    entrantCount: number
    idPrefix: string
    /** The phase is over (a later phase started): its settings cannot change any more. */
    disabled: boolean
  }>
  /** Replaces the default ranking table of the phase. */
  StandingsView?: ComponentType<{ phaseId: string }>
  /** Extra view above the round list of the phase (for example a bracket). */
  RoundsView?: ComponentType<{ phaseId: string }>
  /** Texts of the button that creates all rounds of the first phase (modes that plan up front). */
  start?: { labelKey: MessageKey; helpKey: MessageKey }
}
