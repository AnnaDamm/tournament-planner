import { useId } from 'react'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { t, tf } from '../../../i18n'
import { useTerm } from '../../../i18n/useTerm'
import type { MessageKey } from '../../../i18n'
import { trimFormatOverrides } from '../../../domain/phases/elimination/config'
import {
  defaultDoubleEliminationConfig,
  parseDoubleEliminationConfig,
  type DoubleEliminationConfig,
} from '../../../domain/phases/elimination/double'
import type { MatchFormat } from '../../../domain/types'
import { useAppSelector } from '../../../storeHooks'
import { selectEvaluationContext, selectScoring } from '../../../tournamentSelectors'
import { RoundFormatField } from './RoundFormatField'

type Props = {
  config: unknown
  onChange: (config: unknown) => void
  disabled: boolean
  idPrefix?: string
}

/** Index 0 = grand final (and reset), 1 = finals of the winners and the losers bracket. */
const formatRounds: MessageKey[] = ['doubleEliminationGrandFinal', 'doubleEliminationBracketFinals']

export function DoubleEliminationConfigEditor({
  config,
  onChange,
  disabled,
  idPrefix: given,
}: Props) {
  const generated = useId()
  const term = useTerm()
  const hasGames = useAppSelector(selectEvaluationContext).rules.entry === 'games'
  const value = parseDoubleEliminationConfig(config) ?? defaultDoubleEliminationConfig()
  const defaultWinningGames = useAppSelector(selectScoring).format.winningGames
  const update = (patch: Partial<DoubleEliminationConfig>) => onChange({ ...value, ...patch })
  const setOverride = (index: number, override: Partial<MatchFormat>) => {
    const formats = Array.from(
      { length: Math.max(value.formatByRoundFromEnd.length, index + 1) },
      (_, position) => value.formatByRoundFromEnd[position] ?? {},
    )
    formats[index] = override
    update({ formatByRoundFromEnd: trimFormatOverrides(formats) })
  }
  const idPrefix = given ?? `double-elimination-${generated}`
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
            update({ seeding: event.target.value as DoubleEliminationConfig['seeding'] })
          }
        >
          <option value="standard">{t('eliminationSeedingStandard')}</option>
          <option value="random">{t('eliminationSeedingRandom')}</option>
        </select>
      </div>
      <div className={classNames(sharedStyles, 'round-settings-fields')}>
        <label htmlFor={`${idPrefix}-reset`} className={classNames(sharedStyles, 'check')}>
          <input
            id={`${idPrefix}-reset`}
            type="checkbox"
            disabled={disabled}
            checked={value.grandFinalReset}
            aria-describedby={`${idPrefix}-reset-help`}
            onChange={(event) => update({ grandFinalReset: event.currentTarget.checked })}
          />{' '}
          {t('doubleEliminationReset')}
        </label>
        <small id={`${idPrefix}-reset-help`}>{t('doubleEliminationResetHelp')}</small>
      </div>
      {hasGames && (
        <fieldset className={classNames(sharedStyles, 'round-settings-fields')} disabled={disabled}>
          <legend>
            <b>{t('eliminationFormats')}</b>
          </legend>
          <small>{tf('doubleEliminationFormatsHelp', { term: term('winningGames') })}</small>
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
