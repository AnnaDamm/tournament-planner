import styles from './MatchReportDialog.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import type { MatchReport, ReportSubmission } from '../../domain/types'
import { tf } from '../../i18n'
import { describeEntry, type SideNames } from './reportTexts'

type ValuesProps = {
  report: MatchReport | undefined
  names: SideNames
  name: (id: string) => string
}

/** What each side sent. */
export function ReportedEntries({ report, names, name }: ValuesProps) {
  if (!report?.first) {
    return null
  }
  const describe = (key: 'reportFirstBy' | 'reportCorrectionBy', submission: ReportSubmission) => (
    <div>
      <dt>{tf(key, { name: name(submission.by) })}</dt>
      <dd>{describeEntry(submission.entry, names)}</dd>
    </div>
  )
  return (
    <dl className={classNames(sharedStyles, styles, 'report-values')}>
      {describe('reportFirstBy', report.first)}
      {report.correction && describe('reportCorrectionBy', report.correction)}
    </dl>
  )
}
