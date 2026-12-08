import { t, tf } from '../../i18n'
import { ChoiceFields } from './ChoiceFields'
import type { GameFieldProps } from './gameFieldProps'
import type { DraftGame } from './resultDraft'

const winners: Record<string, DraftGame> = {
  own: { own: '1', other: '0' },
  other: { own: '0', other: '1' },
  none: { own: '', other: '' },
}

/** For games without points: only who won each one. */
export function WinnerFields({ legend, game, opponent, errorId, onChange }: GameFieldProps) {
  const selected = Object.keys(winners).find(
    (key) => winners[key].own === game.own && winners[key].other === game.other,
  )
  const choices = [
    { value: 'own', label: t('phoneYouWon') },
    { value: 'other', label: tf('sportsOutcomeWins', { name: opponent }) },
    { value: 'none', label: t('phoneNotPlayed') },
  ]
  return (
    <ChoiceFields
      legend={legend}
      choices={choices}
      selected={selected ?? 'none'}
      errorId={errorId}
      onSelect={(value) => onChange(winners[value])}
    />
  )
}
