import styles from './PhasesPanel.module.css'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react'
import { t, tf } from '../../../i18n'
import { phaseModes } from '../../../domain/phases/registry'
import type { ScoringRuleId } from '../../../domain/scoring/types'
import type { SportId } from '../../../domain/sports/types'
import type { Phase, PhaseModeId } from '../../../domain/types'
import { MatchFormatFields } from '../../../shared/form/MatchFormatFields'
import { DEFAULT_TIE_BREAKERS } from '../../../domain/ranking/registry'
import { phaseViews } from '../../phaseViews/registry'
import { getPhaseName } from '../../phaseViews/phaseName'
import { PhaseEntryFields } from './PhaseEntryFields'
import { TieBreakerListEditor } from '../../settings/sections/TieBreakerListEditor'

type Props = {
  phase: Phase
  index: number
  sportId: SportId
  rulesId?: ScoringRuleId
  defaultFormat: NonNullable<Phase['format']>
  tieBreakers: NonNullable<Phase['tieBreakers']>
  locked: boolean
  /** Rounds this phase already has. */
  playedRounds: number
  /** Participants the phase has, or will have when it starts. */
  entrantCount: number
  /** A later phase has started: settings that stay editable in a started phase are locked too. */
  superseded: boolean
  canMoveUp: boolean
  canMoveDown: boolean
  canRemove: boolean
  onChange: (phase: Phase) => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
}

// oxlint-disable-next-line eslint/max-lines-per-function
export function PhaseCard({
  phase,
  index,
  sportId,
  rulesId,
  defaultFormat,
  tieBreakers,
  locked,
  playedRounds,
  entrantCount,
  superseded,
  canMoveUp,
  canMoveDown,
  canRemove,
  onChange,
  onMove,
  onRemove,
}: Props) {
  const cn = (...values: string[]) => classNames(sharedStyles, styles, ...values)
  const mode = phaseModes[phase.mode]
  const ConfigEditor = phaseViews[phase.mode]?.ConfigEditor
  const LiveConfigEditor = phaseViews[phase.mode]?.LiveConfigEditor
  const id = `phase-${phase.id}`
  const title = tf('phasesPhaseLabel', { number: index + 1 })
  // Bracket phases are ranked by the bracket, not by tie-breakers.
  const hasOwnTieBreakers = phase.mode === 'swiss' || phase.mode === 'roundRobin'

  return (
    <fieldset className={cn('phase-card')} aria-labelledby={`${id}-title`}>
      <div className={cn('phase-card-head')}>
        <h3 id={`${id}-title`}>
          {title}
          <small>{getPhaseName(phase)}</small>
        </h3>
        <div className={cn('phase-card-actions')}>
          <button
            id={`${id}-up`}
            className={cn('icon-btn')}
            type="button"
            disabled={!canMoveUp}
            aria-label={`${t('phasesMoveUp')}: ${title}`}
            title={`${t('phasesMoveUp')}: ${title}`}
            onClick={() => onMove(-1)}
          >
            <ChevronUp size={16} aria-hidden="true" />
          </button>
          <button
            id={`${id}-down`}
            className={cn('icon-btn')}
            type="button"
            disabled={!canMoveDown}
            aria-label={`${t('phasesMoveDown')}: ${title}`}
            title={`${t('phasesMoveDown')}: ${title}`}
            onClick={() => onMove(1)}
          >
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          <button
            id={`${id}-remove`}
            className={cn('icon-btn')}
            type="button"
            disabled={!canRemove}
            aria-label={`${t('phasesRemove')}: ${title}`}
            title={`${t('phasesRemove')}: ${title}`}
            onClick={onRemove}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {locked && <p className={cn('setting-status')}>{t('phasesLocked')}</p>}
      <fieldset className={cn('phase-card-group')} disabled={locked}>
        <div className={cn('settings-field')}>
          <label htmlFor={`${id}-name`}>
            <b>{t('phasesName')}</b>
            <small>{t('phasesNameHelp')}</small>
          </label>
          <input
            id={`${id}-name`}
            type="text"
            maxLength={60}
            value={phase.name}
            onChange={(event) => onChange({ ...phase, name: event.target.value })}
          />
        </div>
        <div className={cn('settings-field')}>
          <label htmlFor={`${id}-mode`}>
            <b>{t('phasesMode')}</b>
          </label>
          <select
            id={`${id}-mode`}
            value={phase.mode}
            onChange={(event) => {
              const next = phaseModes[event.target.value as PhaseModeId]
              onChange({
                ...phase,
                mode: event.target.value as PhaseModeId,
                config: next ? next.defaultConfig() : undefined,
              })
            }}
          >
            {!mode && <option value={phase.mode}>{phase.mode}</option>}
            {Object.values(phaseModes).map((item) => (
              <option key={item.id} value={item.id}>
                {t(item.labelKey)}
              </option>
            ))}
          </select>
        </div>
        {ConfigEditor && (
          <ConfigEditor
            config={phase.config}
            disabled={locked}
            idPrefix={`${id}-config`}
            onChange={(config) => onChange({ ...phase, config })}
          />
        )}
      </fieldset>
      {LiveConfigEditor && (
        <LiveConfigEditor
          config={phase.config}
          idPrefix={`${id}-config`}
          playedRounds={playedRounds}
          entrantCount={entrantCount}
          disabled={superseded}
          onChange={(config) => onChange({ ...phase, config })}
        />
      )}
      <fieldset className={cn('phase-card-group')} disabled={locked}>
        <PhaseEntryFields phase={phase} index={index} id={id} onChange={onChange} />
        <label htmlFor={`${id}-own-format`} className={cn('check')}>
          <input
            id={`${id}-own-format`}
            type="checkbox"
            checked={phase.format !== undefined}
            onChange={(event) => {
              const { format: _format, ...rest } = phase
              onChange(
                event.currentTarget.checked ? { ...rest, format: { ...defaultFormat } } : rest,
              )
            }}
          />{' '}
          {t('phasesOwnFormat')}
        </label>
        {phase.format && (
          <div className={cn('round-settings-fields')}>
            <MatchFormatFields
              idPrefix={`${id}-format`}
              sportId={sportId}
              rulesId={rulesId}
              noDraws={Boolean(mode?.capabilities.resolvesRounds)}
              format={phase.format}
              variant="dialog"
              onChange={(format) => onChange({ ...phase, format })}
            />
          </div>
        )}
        {hasOwnTieBreakers && (
          <label htmlFor={`${id}-own-tie-breakers`} className={cn('check')}>
            <input
              id={`${id}-own-tie-breakers`}
              type="checkbox"
              checked={phase.tieBreakers !== undefined}
              onChange={(event) => {
                const { tieBreakers: _tieBreakers, ...rest } = phase
                onChange(
                  event.currentTarget.checked
                    ? {
                        ...rest,
                        tieBreakers: [...(tieBreakers.length ? tieBreakers : DEFAULT_TIE_BREAKERS)],
                      }
                    : rest,
                )
              }}
            />{' '}
            {t('tieBreakersOwn')}
          </label>
        )}
        {hasOwnTieBreakers && phase.tieBreakers && (
          <TieBreakerListEditor
            idPrefix={`${id}-tie-breakers`}
            sportId={sportId}
            value={phase.tieBreakers}
            onChange={(next) => onChange({ ...phase, tieBreakers: next })}
          />
        )}
      </fieldset>
    </fieldset>
  )
}
