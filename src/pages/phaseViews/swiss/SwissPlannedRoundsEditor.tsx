import { useState } from 'react'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { t, tf, type MessageKey } from '../../../i18n'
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
  disabled: boolean
}

const withPlannedRounds = (config: SwissConfig, plannedRounds: number | undefined) => {
  const { plannedRounds: _previous, ...rest } = config
  return plannedRounds === undefined ? rest : { ...rest, plannedRounds }
}

/** Why the suggestion cannot be used right now, if it cannot. */
const getSuggestionBlock = (
  suggestion: number,
  minimum: number,
  planned: number | undefined,
): MessageKey | undefined => {
  if (suggestion < minimum) {
    return 'swissSuggestionBelowPlayed'
  }
  return suggestion === planned ? 'swissSuggestionInUse' : undefined
}

/** The planned round count of a Swiss phase; it can be raised later but not below the played rounds. */
export function SwissPlannedRoundsEditor({
  config,
  onChange,
  playedRounds,
  entrantCount,
  idPrefix,
  disabled,
}: Props) {
  const cn = (...values: string[]) => classNames(sharedStyles, ...values)
  const value = parseSwissConfig(config) ?? { variant: 'standard' as const }
  const suggestion = suggestSwissRounds(entrantCount)
  const minimum = Math.max(1, playedRounds)
  const block = getSuggestionBlock(suggestion, minimum, value.plannedRounds)
  const helpId = `${idPrefix}-planned-help`
  const blockId = `${idPrefix}-planned-block`
  // The text is kept locally so that typing "0" or an empty field does not rewrite the input.
  const [text, setText] = useState(String(value.plannedRounds ?? ''))
  const [knownValue, setKnownValue] = useState(value.plannedRounds)
  if (knownValue !== value.plannedRounds) {
    setKnownValue(value.plannedRounds)
    if (Number(text) !== (value.plannedRounds ?? 0)) {
      setText(String(value.plannedRounds ?? ''))
    }
  }

  const change = (raw: string) => {
    setText(raw)
    if (raw.trim() === '') {
      onChange(withPlannedRounds(value, undefined))
      return
    }
    const number = Math.floor(Number(raw))
    if (Number.isFinite(number) && number >= 1) {
      onChange(withPlannedRounds(value, number))
    }
  }
  const normaliseOnBlur = () => {
    const number = Math.floor(Number(text))
    if (text.trim() === '' || !Number.isFinite(number) || number < 1) {
      setText('')
      onChange(withPlannedRounds(value, undefined))
      return
    }
    const corrected = Math.min(MAX_SWISS_ROUNDS, Math.max(minimum, number))
    setText(String(corrected))
    onChange(withPlannedRounds(value, corrected))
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
        disabled={disabled}
        placeholder={t('swissPlannedRoundsOpen')}
        aria-describedby={helpId}
        value={text}
        onChange={(event) => change(event.currentTarget.value)}
        onBlur={normaliseOnBlur}
      />
      <p id={helpId} className={cn('setting-status')}>
        {tf('swissPlannedRoundsSuggestion', { rounds: suggestion, players: entrantCount })}
        {disabled && ` ${t('swissPlannedRoundsSuperseded')}`}
      </p>
      <button
        type="button"
        className={cn('button ghost')}
        disabled={disabled || block !== undefined}
        aria-describedby={block ? blockId : undefined}
        title={tf('swissUseSuggestion', { rounds: suggestion })}
        onClick={() => onChange(withPlannedRounds(value, suggestion))}
      >
        {tf('swissUseSuggestion', { rounds: suggestion })}
      </button>
      {block && !disabled && (
        <p id={blockId} className={cn('setting-status')}>
          {t(block)}
        </p>
      )}
    </div>
  )
}
