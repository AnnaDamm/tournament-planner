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
  /** Null while the text is not read as CSV. */
  preview: ParticipantCsvPreview | null
  existingNames: string[]
  participantsAreTeams: boolean
  /** The people are drawn into teams later, so members cannot be kept yet. */
  waitingForTeamDraw: boolean
}

const getCountMessage = (preview: ParticipantCsvPreview) => {
  if (preview.missingNameColumn) {
    return t('csvNoNameColumn')
  }
  const count = preview.entries.length
  if (count === 0) {
    return t('csvPreviewNone')
  }
  return count === 1 ? t('csvPreviewOne') : tf('csvPreviewCount', { count })
}

const countRatings = (preview: ParticipantCsvPreview) =>
  preview.entries.filter((entry) => entry.rating !== undefined).length

const getSkippedWarnings = (skippedLineCount: number) => {
  if (skippedLineCount === 0) {
    return []
  }
  return [
    skippedLineCount === 1
      ? t('csvSkippedOne')
      : tf('csvSkippedLines', { count: skippedLineCount }),
  ]
}

type WarningInput = Props & { preview: ParticipantCsvPreview }

const getMembersWarning = ({
  preview,
  participantsAreTeams,
  waitingForTeamDraw,
}: WarningInput): string[] => {
  if (!preview.hasMembers || participantsAreTeams) {
    return []
  }
  return [t(waitingForTeamDraw ? 'csvMembersIgnoredBeforeDraw' : 'csvMembersIgnored')]
}

const getWarnings = (props: WarningInput) => {
  const { preview, existingNames } = props
  const names = preview.entries.map((entry) => entry.name)
  const warnings: string[] = []
  warnings.push(...getSkippedWarnings(preview.skippedLineCount))
  const duplicates = findDuplicateNames(names)
  if (duplicates.length > 0) {
    warnings.push(tf('csvDuplicatesInFile', { names: duplicates.join(', ') }))
  }
  const existing = findExistingNames(names, existingNames)
  if (existing.length > 0) {
    warnings.push(tf('csvDuplicatesExisting', { names: existing.join(', ') }))
  }
  if (preview.invalidRatingCount > 0) {
    warnings.push(tf('csvInvalidRatings', { count: preview.invalidRatingCount }))
  }
  if (preview.clampedRatingCount > 0) {
    warnings.push(tf('csvClampedRatings', { count: preview.clampedRatingCount }))
  }
  if (preview.ignoredColumns.length > 0) {
    warnings.push(tf('csvIgnoredColumns', { columns: preview.ignoredColumns.join(', ') }))
  }
  warnings.push(...getMembersWarning(props))
  return warnings
}

/**
 * What the CSV text would add. The output element stays mounted so that screen readers
 * announce its changing count; the warnings are read on demand.
 */
export function CsvImportPreview(props: Props) {
  const { preview } = props
  const warnings = preview ? getWarnings({ ...props, preview }) : []
  return (
    <>
      <output className={classNames(sharedStyles, styles, 'csv-preview')}>
        {preview && (
          <p
            className={
              preview.missingNameColumn ? classNames(sharedStyles, styles, 'csv-error') : undefined
            }
          >
            {getCountMessage(preview)}
          </p>
        )}
        {preview?.hasRatings && <p>{tf('csvRatingsFound', { count: countRatings(preview) })}</p>}
        {preview?.hasHeader && (
          <p>{tf('csvHeaderDetected', { columns: preview.headerLabels.join(', ') })}</p>
        )}
      </output>
      {warnings.length > 0 && (
        <ul className={classNames(sharedStyles, styles, 'csv-preview csv-warning-list')}>
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}
    </>
  )
}
