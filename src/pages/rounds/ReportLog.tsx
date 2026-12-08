import styles from './MatchReportDialog.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import type { ReportLogEntry } from '../../domain/types'
import { t } from '../../i18n'
import { formatDateTime } from '../registration/formatTime'
import { describeActor, reportActionKeys } from './reportTexts'

type LogProps = {
  entries: ReportLogEntry[]
  name: (id: string) => string
}

/** Who did what and when, oldest first. */
export function ReportLog({ entries, name }: LogProps) {
  return (
    <section
      className={classNames(sharedStyles, styles, 'report-history')}
      aria-labelledby="match-report-history"
    >
      <h3 id="match-report-history">{t('reportHistory')}</h3>
      {entries.length === 0 ? (
        <p>{t('reportHistoryEmpty')}</p>
      ) : (
        <ol>
          {entries.map((entry, index) => (
            <li key={`${entry.at}-${index}`}>
              <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
              <span>
                <b>{describeActor(entry.actor, name)}</b>: {t(reportActionKeys[entry.action])}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
