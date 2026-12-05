import styles from './PhasesSection.module.css'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { t } from '../../../i18n'
import { transitionResolvers } from '../../../domain/phases/transitions'
import type { Phase, PhaseTransition } from '../../../domain/types'
import { NumberField } from '../../../shared/form/NumberField'

type Props = {
  phase: Phase
  index: number
  /** Prefix of the element ids of this phase card. */
  id: string
  onChange: (phase: Phase) => void
}

const entryLabels: Record<PhaseTransition['kind'], Parameters<typeof t>[0]> = {
  all: 'phasesEntryAll',
  topN: 'phasesEntryTopN',
  topNPerGroup: 'phasesEntryTopNPerGroup',
}

const entryKinds = Object.keys(transitionResolvers) as PhaseTransition['kind'][]

const createTransition = (kind: PhaseTransition['kind'], previous: PhaseTransition) => {
  const count = 'count' in previous ? previous.count : 4
  return kind === 'all' ? { kind } : { kind, count }
}

/** How a phase is entered: everybody, the best N, or the best N of every group. */
export function PhaseEntryFields({ phase, index, id, onChange }: Props) {
  const cn = (...values: string[]) => classNames(sharedStyles, styles, ...values)
  const hasCount = phase.entry.kind === 'topN' || phase.entry.kind === 'topNPerGroup'
  const kinds = entryKinds.includes(phase.entry.kind)
    ? entryKinds
    : [...entryKinds, phase.entry.kind]

  return (
    <>
      {index === 0 ? (
        <p className={cn('setting-status')}>{t('phasesEntryFirst')}</p>
      ) : (
        <>
          <div className={cn('settings-field')}>
            <label htmlFor={`${id}-entry`}>
              <b>{t('phasesEntry')}</b>
            </label>
            <select
              id={`${id}-entry`}
              value={phase.entry.kind}
              onChange={(event) =>
                onChange({
                  ...phase,
                  entry: createTransition(
                    event.target.value as PhaseTransition['kind'],
                    phase.entry,
                  ),
                })
              }
            >
              {kinds.map((kind) => (
                <option key={kind} value={kind}>
                  {t(entryLabels[kind])}
                </option>
              ))}
            </select>
          </div>
          {hasCount && 'count' in phase.entry && (
            <div className={cn('settings-field')}>
              <label htmlFor={`${id}-entry-count`}>
                <b>{t('phasesEntryCount')}</b>
              </label>
              <NumberField
                id={`${id}-entry-count`}
                min={phase.entry.kind === 'topN' ? 2 : 1}
                value={phase.entry.count}
                onChange={(count) =>
                  onChange({ ...phase, entry: { ...phase.entry, count } as PhaseTransition })
                }
              />
            </div>
          )}
          {phase.entry.kind === 'topNPerGroup' && (
            <div className={cn('settings-field')}>
              <label htmlFor={`${id}-entry-remaining`}>
                <b>{t('groupsBestRemaining')}</b>
                <small>{t('groupsBestRemainingHelp')}</small>
              </label>
              <NumberField
                id={`${id}-entry-remaining`}
                min={0}
                value={phase.entry.bestRemaining ?? 0}
                onChange={(bestRemaining) =>
                  onChange({
                    ...phase,
                    entry: { ...phase.entry, bestRemaining } as PhaseTransition,
                  })
                }
              />
            </div>
          )}
        </>
      )}
    </>
  )
}
