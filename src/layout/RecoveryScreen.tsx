import { Link } from 'react-router-dom'
import { t } from '../i18n'
import { classNames } from '../styles/classNames'
import sharedStyles from '../styles/shared.module.css'
import styles from './ErrorBoundary.module.css'

export type RecoveryProps = {
  canOpenLibrary: boolean
  onExport: () => void
}

/** What the person sees instead of a blank page after an unexpected error. */
export function RecoveryScreen({ canOpenLibrary, onExport }: RecoveryProps) {
  const buttonClass = classNames(sharedStyles, styles, 'button ghost error-button')
  return (
    <section className={classNames(styles, 'error-screen')} aria-labelledby="error-title">
      <h2 id="error-title">{t('errorTitle')}</h2>
      <p role="alert">{t('errorText')}</p>
      <div className={classNames(styles, 'error-actions')}>
        <button className={buttonClass} type="button" onClick={onExport}>
          {t('errorExport')}
        </button>
        {canOpenLibrary && (
          <Link className={buttonClass} to="/tournaments">
            {t('errorLibrary')}
          </Link>
        )}
        <button className={buttonClass} type="button" onClick={() => window.location.reload()}>
          {t('errorReload')}
        </button>
      </div>
    </section>
  )
}
