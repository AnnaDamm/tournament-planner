import styles from './SettingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useRef } from 'react'
import { Download, Upload } from 'lucide-react'
import { t } from '../../i18n'
import { SettingsCard } from './sections/SettingsCard'
import type { useImportFlow } from './useImportFlow'

type Props = {
  onExport: () => void
  importFlow: ReturnType<typeof useImportFlow>
  /** Present for the open tournament, which alone can import and be deleted with all the others. */
  openActions?: { onDeleteAll: () => void }
}

/** Export, import and "delete all", kept apart from the fields that the save bar applies. */
export function SettingsDataCard({ onExport, importFlow, openActions }: Props) {
  const importInputRef = useRef<HTMLInputElement>(null)
  return (
    <SettingsCard id="data" title={t('settingsSectionData')}>
      <div className={classNames(sharedStyles, styles, 'settings-actions')}>
        <button
          className={classNames(sharedStyles, styles, 'button ghost')}
          type="button"
          onClick={onExport}
          title={t('exportData')}
        >
          <Download size={16} aria-hidden="true" /> {t('exportData')}
        </button>
        {openActions && (
          <>
            <button
              className={classNames(sharedStyles, styles, 'button ghost')}
              type="button"
              title={t('importData')}
              onClick={() => importInputRef.current?.click()}
            >
              <Upload size={16} aria-hidden="true" /> {t('importData')}
            </button>
            <input
              ref={importInputRef}
              aria-label={t('importData')}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (event) => {
                await importFlow.chooseFile(event.target.files?.[0])
                event.target.value = ''
              }}
            />
          </>
        )}
      </div>
      {importFlow.error && (
        <p className={classNames(sharedStyles, styles, 'setting-status error')} role="alert">
          {importFlow.error}
        </p>
      )}
      {/* Always rendered so screen readers announce the text once it is filled in. */}
      <output className={classNames(sharedStyles, styles, 'setting-status')}>
        {importFlow.notice}
        {importFlow.canOpenImported && (
          <>
            {' '}
            <button
              className={classNames(sharedStyles, styles, 'button ghost')}
              type="button"
              onClick={importFlow.openImported}
            >
              {t('importOpen')}
            </button>
          </>
        )}
      </output>
      {openActions && (
        <button
          className={classNames(sharedStyles, styles, 'button danger delete-all-button')}
          type="button"
          onClick={openActions.onDeleteAll}
          title={t('deleteAll')}
        >
          {t('deleteAll')}
        </button>
      )}
    </SettingsCard>
  )
}
