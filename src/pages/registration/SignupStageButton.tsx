import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { QrCode } from 'lucide-react'
import { t } from '../../i18n'

type Props = { isShown: boolean; onShow: () => void }

/** Switches the stage to the one code of the whole tournament; apart from the per-player codes. */
export function SignupStageButton({ isShown, onShow }: Props) {
  return (
    <button
      type="button"
      className={classNames(sharedStyles, 'button ghost')}
      aria-pressed={isShown}
      onClick={onShow}
    >
      <QrCode size={16} aria-hidden="true" /> {t('registrationPresenterSignup')}
    </button>
  )
}
