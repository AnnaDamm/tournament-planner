import { t } from '../../i18n'
import { ChoiceFields } from './ChoiceFields'
import { outcomeMessages } from './matchTexts'
import type { DraftOutcome } from './resultDraft'
import type { ResultFieldsProps } from './resultFieldsProps'

/** Won, drawn or lost, for sports without a score. */
export function OutcomeFields({ pairing, draft, error, errorId, onChange }: ResultFieldsProps) {
  const outcomes: DraftOutcome[] = pairing.rules.allowsDraw(pairing.format)
    ? ['win', 'draw', 'loss']
    : ['win', 'loss']
  return (
    <ChoiceFields
      legend={t('phoneResult')}
      choices={outcomes.map((value) => ({ value, label: t(outcomeMessages[value]) }))}
      selected={draft.outcome ?? ''}
      errorId={error ? errorId : undefined}
      onSelect={(value) => onChange({ ...draft, outcome: value as DraftOutcome })}
    />
  )
}
