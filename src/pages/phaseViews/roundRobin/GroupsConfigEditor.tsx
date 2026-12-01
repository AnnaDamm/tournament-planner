import { useId } from 'react'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { t } from '../../../i18n'
import {
  defaultRoundRobinConfig,
  MAX_GROUPS,
  parseRoundRobinConfig,
  type RoundRobinConfig,
} from '../../../domain/phases/roundRobin/config'
import { NumberField } from '../../../shared/form/NumberField'

type Props = {
  config: unknown
  onChange: (config: unknown) => void
  disabled: boolean
  idPrefix?: string
}

export function GroupsConfigEditor({ config, onChange, disabled, idPrefix: given }: Props) {
  const generated = useId()
  const value = parseRoundRobinConfig(config) ?? defaultRoundRobinConfig()
  const update = (patch: Partial<RoundRobinConfig>) => onChange({ ...value, ...patch })
  const idPrefix = given ?? `groups-${generated}`
  return (
    <>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor={`${idPrefix}-count`}>
          <b>{t('groupsCount')}</b>
          <small>{t('groupsCountHelp')}</small>
        </label>
        <NumberField
          id={`${idPrefix}-count`}
          min={1}
          max={MAX_GROUPS}
          disabled={disabled}
          value={value.groupCount}
          onChange={(groupCount) => update({ groupCount })}
        />
      </div>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor={`${idPrefix}-legs`}>
          <b>{t('groupsLegs')}</b>
        </label>
        <select
          id={`${idPrefix}-legs`}
          value={value.legs}
          disabled={disabled}
          onChange={(event) => update({ legs: event.target.value === '2' ? 2 : 1 })}
        >
          <option value="1">{t('groupsLegsOne')}</option>
          <option value="2">{t('groupsLegsTwo')}</option>
        </select>
      </div>
      <div className={classNames(sharedStyles, 'settings-field')}>
        <label htmlFor={`${idPrefix}-seeding`}>
          <b>{t('groupsSeeding')}</b>
        </label>
        <select
          id={`${idPrefix}-seeding`}
          value={value.seeding}
          disabled={disabled}
          onChange={(event) =>
            update({ seeding: event.target.value as RoundRobinConfig['seeding'] })
          }
        >
          <option value="snake">{t('groupsSeedingSnake')}</option>
          <option value="random">{t('groupsSeedingRandom')}</option>
        </select>
      </div>
    </>
  )
}
