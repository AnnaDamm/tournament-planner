import styles from './PlayerMatches.module.css'
import { classNames } from '../../styles/classNames'
import { useId } from 'react'

export type Choice = { value: string; label: string }

type Props = {
  legend: string
  choices: Choice[]
  selected: string
  errorId?: string
  onSelect: (value: string) => void
}

/** A group of large radio buttons. */
export function ChoiceFields({ legend, choices, selected, errorId, onSelect }: Props) {
  const name = useId()
  return (
    <fieldset className={classNames(styles, 'phone-choices')} aria-describedby={errorId}>
      <legend>{legend}</legend>
      {choices.map((choice) => (
        <label key={choice.value}>
          <input
            type="radio"
            name={name}
            value={choice.value}
            checked={selected === choice.value}
            onChange={() => onSelect(choice.value)}
          />
          {choice.label}
        </label>
      ))}
    </fieldset>
  )
}
