import type { Pairing } from '../../domain/selfReport/machineTypes'
import type { MatchSide } from '../../domain/types'
import type { PlayerScoring } from '../../live/playerView'
import type { Draft, DraftError } from './resultDraft'

export type ResultFieldsProps = {
  pairing: Pairing
  scoring: PlayerScoring
  side: MatchSide
  opponent: string
  draft: Draft
  error: DraftError | null
  errorId: string
  onChange: (draft: Draft) => void
}
