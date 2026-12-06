import styles from './PrintPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import { formatStartTime } from '../rounds/formatStartTime'
import { describeMatchFormat } from './printText'
import type { PrintMatch } from './printSheetData'

type Props = {
  match: PrintMatch
  gamesTerm: string
}

/** Court, time, match label or group and the format of a match as a list of facts. */
export function SheetFacts({ match, gamesTerm }: Props) {
  const badge = [match.label, match.group ? tf('phasesGroupBadge', { group: match.group }) : '']
  const facts = [
    { label: t('court'), value: match.court === undefined ? '' : String(match.court) },
    { label: t('printTime'), value: match.startTime ? formatStartTime(match.startTime) : '' },
    { label: t('printMatch'), value: badge.filter(Boolean).join(' · ') },
    { label: t('printFormat'), value: describeMatchFormat(match, { games: gamesTerm }) },
  ]
  return (
    <dl className={classNames(sharedStyles, styles, 'sheet-facts')}>
      {facts
        .filter((fact) => fact.value !== '')
        .map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
    </dl>
  )
}
