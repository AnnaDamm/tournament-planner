import styles from './RegistrationPresenter.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import type { TournamentSnapshot } from '../../domain/types'
import { useQrCode } from '../../shared/useQrCode'
import { getSignupLink } from './registrationRows'

const stageSize = 960

type StageProps = { snapshot: TournamentSnapshot; viewerUrl: string }

/** The sign-up code in large, with the name of the tournament, for everybody in the room. */
export function SignupStage({ snapshot, viewerUrl }: StageProps) {
  const qrCode = useQrCode(getSignupLink(viewerUrl, snapshot.id), stageSize)
  let image = null
  if (qrCode?.failed) {
    image = <p role="alert">{t('qrError')}</p>
  } else if (qrCode) {
    const alt = tf('signupQrAlt', { tournament: snapshot.tournamentName })
    image = <img src={qrCode.dataUrl} alt={alt} width={stageSize} height={stageSize} />
  }
  return (
    <section className={classNames(styles, 'presenter-stage')} aria-label={t('signupStageTitle')}>
      <h3 className={classNames(styles, 'presenter-name')}>{t('signupStageTitle')}</h3>
      <p>{t('signupStageScan')}</p>
      <div className={classNames(styles, 'presenter-qr')}>{image}</div>
    </section>
  )
}
