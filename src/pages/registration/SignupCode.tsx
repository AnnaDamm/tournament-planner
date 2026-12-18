import styles from './RegistrationPage.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import { useQrCode } from '../../shared/useQrCode'

/** The QR image of the sign-up link. */
export function SignupCode({ link, tournamentName }: { link: string; tournamentName: string }) {
  const qrCode = useQrCode(link)
  if (qrCode?.failed) {
    return <p role="alert">{t('qrError')}</p>
  }
  if (!qrCode) {
    return <p>{t('signupLoading')}</p>
  }
  const alt = tf('signupQrAlt', { tournament: tournamentName })
  return (
    <div className={classNames(styles, 'pairing-qr')}>
      <img src={qrCode.dataUrl} alt={alt} width={280} height={280} />
    </div>
  )
}
