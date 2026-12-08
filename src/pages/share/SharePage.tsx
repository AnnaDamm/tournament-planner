import styles from './SharePage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { QrCode } from 'lucide-react'
import { t } from '../../i18n'
import { PageTitle } from '../../shared/PageTitle'
import { useQrCode } from '../../shared/useQrCode'

type Props = { viewerUrl: string }

export function SharePage({ viewerUrl }: Props) {
  const currentQrCode = useQrCode(viewerUrl)
  let qrContent = null
  if (currentQrCode?.failed) {
    qrContent = <p role="alert">{t('qrError')}</p>
  } else if (currentQrCode?.dataUrl) {
    qrContent = <img src={currentQrCode.dataUrl} alt={t('viewerQrCode')} width="280" height="280" />
  }

  return (
    <>
      <PageTitle title={t('shareTournament')} />
      <section
        className={classNames(sharedStyles, styles, 'share-card')}
        aria-labelledby="share-title"
      >
        <div className={classNames(sharedStyles, styles, 'share-copy')}>
          <div className={classNames(sharedStyles, styles, 'share-icon')} aria-hidden="true">
            <QrCode size={24} />
          </div>
          <h2 id="share-title">{t('scanToView')}</h2>
          <p>{t('shareHelp')}</p>
          <div className={classNames(sharedStyles, styles, 'share-address')}>
            <span>{t('viewerAddress')}</span>
            <code>{viewerUrl}</code>
          </div>
        </div>
        <div className={classNames(sharedStyles, styles, 'share-qr')}>{qrContent}</div>
      </section>
    </>
  )
}
