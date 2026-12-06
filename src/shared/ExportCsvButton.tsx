import styles from './PageTitle.module.css'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { Download } from 'lucide-react'
import { t } from '../i18n'

type Props = {
  /** Describes what is exported, shown as the tooltip. */
  title: string
  onExport: () => void
  disabled?: boolean
}

/** The button of the page actions that downloads the page's data as a CSV file. */
export function ExportCsvButton({ title, onExport, disabled = false }: Props) {
  return (
    <button
      className={classNames(sharedStyles, styles, 'button ghost')}
      type="button"
      title={title}
      disabled={disabled}
      onClick={onExport}
    >
      <Download size={16} aria-hidden="true" /> {t('csvExport')}
    </button>
  )
}
