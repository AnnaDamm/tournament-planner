import styles from './AppLayout.module.css'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { RefreshCw, ZoomIn, ZoomOut } from 'lucide-react'
import { HeaderTooltip } from './HeaderTooltip'
import { t } from '../i18n'

type Props = {
  focusMode: boolean
  rotationMode: boolean
  onToggle: (param: 'focus' | 'rotate', enabled: boolean) => void
}

/** The viewer-only header buttons for the focus and the rotation mode. */
export function ViewModeButtons({ focusMode, rotationMode, onToggle }: Props) {
  return (
    <>
      <HeaderTooltip label={t(focusMode ? 'disableFocusMode' : 'enableFocusMode')}>
        <button
          className={classNames(sharedStyles, styles, `icon-btn ${focusMode ? 'active' : ''}`)}
          type="button"
          aria-label={t(focusMode ? 'disableFocusMode' : 'enableFocusMode')}
          title={t(focusMode ? 'disableFocusMode' : 'enableFocusMode')}
          aria-pressed={focusMode}
          onClick={() => onToggle('focus', !focusMode)}
        >
          {focusMode ? (
            <ZoomOut size={18} aria-hidden="true" />
          ) : (
            <ZoomIn size={18} aria-hidden="true" />
          )}
        </button>
      </HeaderTooltip>
      <HeaderTooltip label={t(rotationMode ? 'disableRotationMode' : 'enableRotationMode')}>
        <button
          className={classNames(
            styles,
            `icon-btn ${rotationMode ? 'active view-rotation-active' : ''}`,
          )}
          type="button"
          aria-label={t(rotationMode ? 'disableRotationMode' : 'enableRotationMode')}
          title={t(rotationMode ? 'disableRotationMode' : 'enableRotationMode')}
          aria-pressed={rotationMode}
          onClick={() => onToggle('rotate', !rotationMode)}
        >
          <RefreshCw size={18} aria-hidden="true" />
        </button>
      </HeaderTooltip>
    </>
  )
}
