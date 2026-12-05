import { useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../i18n'
import { hasStorageFailed, subscribeToStorageStatus } from '../storageStatus'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import styles from './StorageWarning.module.css'

type Props = {
  onExport: () => void
}

/** Persistent warning while changes cannot be saved; the live region announces it when it appears. */
export function StorageWarning({ onExport }: Props) {
  const failed = useSyncExternalStore(subscribeToStorageStatus, hasStorageFailed)
  if (!failed) {
    return null
  }

  return (
    <div className={classNames(styles, 'storage-warning')} role="alert">
      <p className={classNames(styles, 'storage-warning-title')}>
        {t('libraryStorageWarningTitle')}
      </p>
      <p>{t('libraryStorageWarningText')}</p>
      <div className={classNames(styles, 'storage-warning-actions')}>
        <button
          className={classNames(sharedStyles, styles, 'button ghost storage-warning-button')}
          type="button"
          onClick={onExport}
        >
          {t('libraryStorageWarningExport')}
        </button>
        <Link
          className={classNames(sharedStyles, styles, 'button ghost storage-warning-button')}
          to="/tournaments"
        >
          {t('libraryStorageWarningLibrary')}
        </Link>
      </div>
    </div>
  )
}
