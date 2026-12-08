import styles from './RegistrationPage.module.css'
import presenterStyles from './RegistrationPresenter.module.css'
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
  /** The projector layout: a large code and no link, which nobody could type from a screen. */
  isLarge?: boolean
}

const smallSize = 280
const largeSize = 960

/** A code that waits to be scanned: the QR image, until when it works, and the link. */
export function PairingCodeView({ code, viewerUrl, name, isLarge = false }: Props) {
  const link = getPairingLink(viewerUrl, code.token)
  const size = isLarge ? largeSize : smallSize
  const qrCode = useQrCode(link, size)
  const remaining = formatRemaining(code.expiresAt, useNow())

  if (!remaining) {
    return <p role="alert">{t('registrationCodeExpired')}</p>
  }
  let image = null
  if (qrCode?.failed) {
    image = <p role="alert">{t('qrError')}</p>
  } else if (qrCode) {
    const alt = tf('registrationQrAlt', { name })
    image = <img src={qrCode.dataUrl} alt={alt} width={size} height={size} />
  }
  const frameClass = isLarge
    ? classNames(presenterStyles, 'presenter-qr')
    : classNames(styles, 'pairing-qr')
  return (
    <>
      <div className={frameClass}>{image}</div>
      <p>{tf('registrationCodeExpires', { time: formatClockTime(code.expiresAt), remaining })}</p>
      {!isLarge && <PairingLink link={link} />}
    </>
  )
}
