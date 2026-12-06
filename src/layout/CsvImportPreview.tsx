import styles from './AppDialogs.module.css'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { t, tf } from '../i18n'
import {
  findDuplicateNames,
  findExistingNames,
  type ParticipantCsvPreview,
} from '../domain/csv/participantImport'

type Props = {
  preview: ParticipantCsvPreview
  existingNames: string[]
  participantsAreTeams: boolean
}

const getCountMessage = (count: number) => {
  if (count === 0) {
    return t('csvPreviewNone')
  }
  return count === 1 ? t('csvPreviewOne') : tf('csvPreviewCount', { count })
}

const getWarnings = ({ preview, existingNames, participantsAreTeams }: Props) => {
  const names = preview.entries.map((entry) => entry.name)
  const warnings: string[] = []
  if (preview.skippedLineCount === 1) {
    warnings.push(t('csvSkippedOne'))
  } else if (preview.skippedLineCount > 1) {
    warnings.push(tf('csvSkippedLines', { count: preview.skippedLineCount }))
  }
  const duplicates = findDuplicateNames(names)
  if (duplicates.length > 0) {
    warnings.push(tf('csvDuplicatesInFile', { names: duplicates.join(', ') }))
  }
  const existing = findExistingNames(names, existingNames)
  if (existing.length > 0) {
    warnings.push(tf('csvDuplicatesExisting', { names: existing.join(', ') }))
  }
  if (preview.ignoredColumns.length > 0) {
    warnings.push(tf('csvIgnoredColumns', { columns: preview.ignoredColumns.join(', ') }))
  }
  if (preview.hasMembers && !participantsAreTeams) {
    warnings.push(t('csvMembersIgnored'))
  }
  return warnings
}

/** What the CSV text would add, with warnings, announced politely while the text changes. */
export function CsvImportPreview(props: Props) {
  const { preview } = props
  const warnings = getWarnings(props)
  return (
    <output className={classNames(sharedStyles, styles, 'csv-preview')} aria-live="polite">
      {preview.missingNameColumn ? (
        <p className={classNames(sharedStyles, styles, 'csv-error')}>{t('csvNoNameColumn')}</p>
      ) : (
        <p>{getCountMessage(preview.entries.length)}</p>
      )}
      {warnings.map((warning) => (
        <p key={warning} className={classNames(sharedStyles, styles, 'csv-warning')}>
          {warning}
        </p>
      ))}
    </output>
  )
}
