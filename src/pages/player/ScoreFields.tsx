import styles from './PlayerMatches.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'
import type { GameFieldProps } from './gameFieldProps'

/** The two scores of one game. */
export function ScoreFields(props: GameFieldProps) {
  const { legend, game, opponent, errorId, isLast, onChange } = props
  const fields = [
    { key: 'own', label: t('phoneYou') },
    { key: 'other', label: opponent },
  ] as const
  return (
    <fieldset className={classNames(styles, 'phone-scores')}>
      <legend>{legend}</legend>
      {fields.map(({ key, label }) => (
        <label key={key}>
          <span>{label}</span>
          <input
            // A number field would add spin buttons and accept "1e3".
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            maxLength={7}
            enterKeyHint={isLast && key === 'other' ? 'done' : 'next'}
            value={game[key]}
            aria-invalid={errorId ? true : undefined}
            aria-describedby={errorId}
            onChange={(event) => onChange({ ...game, [key]: event.target.value.trim() })}
          />
        </label>
      ))}
    </fieldset>
  )
}
