import { useId } from 'react'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { t, tf } from '../../../i18n'
import { useTerm } from '../../../i18n/useTerm'
import type { MessageKey } from '../../../i18n'
import {
  defaultEliminationConfig,
  parseEliminationConfig,
  trimFormatOverrides,
  type EliminationConfig,
} from '../../../domain/phases/elimination/config'
import type { MatchFormat } from '../../../domain/types'
import { useAppSelector } from '../../../storeHooks'
import { selectEvaluationContext, selectScoring } from '../../../tournamentSelectors'
import { RoundFormatField } from '../elimination/RoundFormatField'

type Props = {
  config: unknown
  onChange: (config: unknown) => void
  disabled: boolean
  /** Prefix for the element ids; unique per phase card, so several placement phases can coexist. */
  idPrefix?: string
}

/** The rounds counted from the end that can have an own format; the rest uses the phase format. */
const formatRounds: MessageKey[] = [
  'placementLastRound',
  'placementSecondLastRound',
  'placementThirdLastRound',
]

export function PlacementConfigEditor({ config, onChange, disabled, idPrefix: given }: Props) {
  const generated = useId()
  const term = useTerm()
  const hasGames = useAppSelector(selectEvaluationContext).rules.entry === 'games'
  const value = parseEliminationConfig(config) ?? defaultEliminationConfig()
  const defaultWinningGames = useAppSelector(selectScoring).format.winningGames
  const update = (patch: Partial<EliminationConfig>) => onChange({ ...value, ...patch })
  const setOverride = (index: number, override: Partial<MatchFormat>) => {
    const formats = Array.from(
      { length: Math.max(value.formatByRoundFromEnd.length, index + 1) },
      (_, position) => value.formatByRoundFromEnd[position] ?? {},
    )
    formats[index] = override
    update({ formatByRoundFromEnd: trimFormatOverrides(formats) })
  }
  const idPrefix = given ?? `placement-${generated}`
  return (
    <>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor={`${idPrefix}-seeding`}>
          <b>{t('eliminationSeeding')}</b>
          <small>{t('eliminationSeedingHelp')}</small>
        </label>
        <select
          id={`${idPrefix}-seeding`}
          value={value.seeding}
          disabled={disabled}
          onChange={(event) =>
            update({ seeding: event.target.value as EliminationConfig['seeding'] })
          }
        >
          <option value="standard">{t('eliminationSeedingStandard')}</option>
          <option value="random">{t('eliminationSeedingRandom')}</option>
        </select>
      </div>
      {hasGames && (
        <fieldset className={classNames(sharedStyles, 'round-settings-fields')} disabled={disabled}>
          <legend>
            <b>{t('placementFormats')}</b>
          </legend>
          <small>{tf('placementFormatsHelp', { term: term('winningGames') })}</small>
          {formatRounds.map((roundKey, index) => (
            <RoundFormatField
              key={roundKey}
              idPrefix={`${idPrefix}-format-${index}`}
              roundKey={roundKey}
              override={value.formatByRoundFromEnd[index]}
              defaultWinningGames={defaultWinningGames}
              disabled={disabled}
              onChange={(override) => setOverride(index, override)}
            />
          ))}
        </fieldset>
      )}
    </>
  )
}
