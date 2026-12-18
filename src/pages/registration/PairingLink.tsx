import styles from './RegistrationPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useId, useState } from 'react'
import { Copy } from 'lucide-react'
import { t } from '../../i18n'

const feedbackMs = 4000

/** The link of the QR code as text, for phones that cannot scan and for sending it on. */
export function PairingLink({ link, label }: { link: string; label?: string }) {
  const inputId = useId()
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    if (!feedback) {
      return
    }
    const timer = window.setTimeout(() => setFeedback(''), feedbackMs)
    return () => window.clearTimeout(timer)
  }, [feedback])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setFeedback(t('registrationCopied'))
    } catch {
      setFeedback(t('registrationCopyFailed'))
    }
  }

  return (
    <div className={classNames(styles, 'pairing-link')}>
      <label htmlFor={inputId}>{label ?? t('registrationLink')}</label>
      <input id={inputId} readOnly value={link} onFocus={(event) => event.target.select()} />
      <button type="button" className={classNames(sharedStyles, 'button ghost')} onClick={copy}>
        <Copy size={16} aria-hidden="true" /> {t('registrationCopy')}
      </button>
      {/* Always rendered so screen readers announce the text once it is filled in. */}
      <output className={classNames(styles, 'pairing-feedback')}>{feedback}</output>
    </div>
  )
}
