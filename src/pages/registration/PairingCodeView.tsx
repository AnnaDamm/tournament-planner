import styles from './RegistrationPage.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import type { PairingCode } from '../../live/organiserApi'
import { useQrCode } from '../../shared/useQrCode'
import { formatClockTime } from './formatTime'
import { PairingLink } from './PairingLink'
import { formatRemaining, getPairingLink } from './registrationRows'
import { useNow } from './useNow'

type Props = {
  code: PairingCode
  viewerUrl: string
  name: string
}

/** A code that waits to be scanned: the QR image, until when it works, and the link. */
export function PairingCodeView({ code, viewerUrl, name }: Props) {
  const link = getPairingLink(viewerUrl, code.token)
  const qrCode = useQrCode(link)
  const remaining = formatRemaining(code.expiresAt, useNow())

  if (!remaining) {
    return <p role="alert">{t('registrationCodeExpired')}</p>
  }
  let image = null
  if (qrCode?.failed) {
    image = <p role="alert">{t('qrError')}</p>
  } else if (qrCode) {
    const alt = tf('registrationQrAlt', { name })
    image = <img src={qrCode.dataUrl} alt={alt} width="280" height="280" />
  }
  return (
    <>
      <div className={classNames(styles, 'pairing-qr')}>{image}</div>
      <p>{tf('registrationCodeExpires', { time: formatClockTime(code.expiresAt), remaining })}</p>
      <PairingLink link={link} />
    </>
  )
}
