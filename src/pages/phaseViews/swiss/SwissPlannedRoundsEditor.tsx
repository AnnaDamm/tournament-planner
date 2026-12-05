import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { t, tf } from '../../../i18n'
import {
  MAX_SWISS_ROUNDS,
  parseSwissConfig,
  suggestSwissRounds,
  type SwissConfig,
} from '../../../domain/phases/swiss/config'

type Props = {
  config: unknown
  onChange: (config: unknown) => void
  playedRounds: number
  entrantCount: number
  idPrefix: string
}

const withPlannedRounds = (config: SwissConfig, plannedRounds: number | undefined) => {
  const { plannedRounds: _previous, ...rest } = config
  return plannedRounds === undefined ? rest : { ...rest, plannedRounds }
}

/** The planned round count of a Swiss phase; it can be raised later but not below the played rounds. */
export function SwissPlannedRoundsEditor({
  config,
  onChange,
  playedRounds,
  entrantCount,
  idPrefix,
}: Props) {
  const cn = (...values: string[]) => classNames(sharedStyles, ...values)
  const value = parseSwissConfig(config) ?? { variant: 'standard' as const }
  const suggestion = suggestSwissRounds(entrantCount)
  const minimum = Math.max(1, playedRounds)
  const canUseSuggestion = suggestion >= minimum && suggestion !== value.plannedRounds
  const helpId = `${idPrefix}-planned-help`

  const change = (raw: string) => {
    // Empty or 0 is open-ended; a value below the played rounds is corrected when leaving the field.
    onChange(withPlannedRounds(value, raw === '' ? undefined : Number(raw)))
  }
  const correctOnBlur = () => {
    if (value.plannedRounds !== undefined && value.plannedRounds < minimum) {
      onChange(withPlannedRounds(value, minimum))
    }
  }

  return (
    <div className={cn('settings-field')}>
      <label htmlFor={`${idPrefix}-planned`}>
        <b>{t('swissPlannedRounds')}</b>
        <small>{t('swissPlannedRoundsHelp')}</small>
      </label>
      <input
        id={`${idPrefix}-planned`}
        type="number"
        min={minimum}
        max={MAX_SWISS_ROUNDS}
        step="1"
        placeholder={t('swissPlannedRoundsOpen')}
        aria-describedby={helpId}
        value={value.plannedRounds ?? ''}
        onChange={(event) => change(event.currentTarget.value)}
        onBlur={correctOnBlur}
      />
      <p id={helpId} className={cn('setting-status')}>
        {tf('swissPlannedRoundsSuggestion', { rounds: suggestion, players: entrantCount })}
      </p>
      <button
        type="button"
        className={cn('button ghost')}
        disabled={!canUseSuggestion}
        title={tf('swissUseSuggestion', { rounds: suggestion })}
        onClick={() => onChange(withPlannedRounds(value, suggestion))}
      >
        {tf('swissUseSuggestion', { rounds: suggestion })}
      </button>
    </div>
  )
}
