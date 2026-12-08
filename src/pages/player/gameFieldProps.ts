import type { DraftGame } from './resultDraft'

export type GameFieldProps = {
  legend: string
  game: DraftGame
  opponent: string
  errorId?: string
  isLast: boolean
  onChange: (game: DraftGame) => void
}
