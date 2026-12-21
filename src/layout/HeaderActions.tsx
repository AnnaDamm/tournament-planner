import styles from './AppLayout.module.css'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { ArrowLeft, BookOpen, LockOpen, Settings2 } from 'lucide-react'
import { useNavigate, type To } from 'react-router-dom'
import { useLeaveSettings } from '../shared/leaveSettings'
import { HeaderTooltip } from './HeaderTooltip'
import { OrganiserNoticeCentre } from './notices/OrganiserNoticeCentre'
import { PlayerSearch } from './PlayerSearch'
import { UndoButton } from './UndoButton'
import { ViewModeButtons } from './ViewModeButtons'
import { t } from '../i18n'
import type { LocalMasterConfig } from '../liveSharing'

type Props = {
  readOnly: boolean
  localMaster: LocalMasterConfig | null
  isLive: boolean
  participantNames: string[]
  participantTargets: { participantName: string; participantId: string }[]
  nextMatchTargets: { participantName: string; matchId: string }[]
  isSettingsPage: boolean
  isReadOnlyTab: boolean
  readOnlyUrl: URL
  focusMode: boolean
  rotationMode: boolean
  pathWithSearch: (pathname: string) => To
  onToggleViewParam: (param: 'focus' | 'rotate', enabled: boolean) => void
}

/** The buttons and search in the header: documentation, live state, view modes and settings. */
export function HeaderActions({
  readOnly,
  localMaster,
  isLive,
  participantNames,
  participantTargets,
  nextMatchTargets,
  isSettingsPage,
  isReadOnlyTab,
  readOnlyUrl,
  focusMode,
  rotationMode,
  pathWithSearch,
  onToggleViewParam,
}: Props) {
  const navigate = useNavigate()
  const leaveSettings = useLeaveSettings()
  return (
    <>
      <PlayerSearch
        participantNames={participantNames}
        participantTargets={participantTargets}
        nextMatchTargets={nextMatchTargets}
      />
      {!readOnly && <UndoButton disabled={isSettingsPage} />}
      <OrganiserNoticeCentre readOnly={readOnly} localMaster={localMaster} />
      {!readOnly && (
        <button
          className={classNames(sharedStyles, styles, 'icon-btn docs-trigger')}
          aria-label={t('documentation')}
          title={t('documentation')}
          onClick={() => navigate(pathWithSearch('/docs'))}
        >
          <BookOpen size={18} aria-hidden="true" />
        </button>
      )}
      {localMaster && (
        <>
          <output
            className={classNames(styles, `live-indicator ${isLive ? 'is-live' : 'is-offline'}`)}
            aria-label={isLive ? t('liveConnectionOnline') : t('liveConnectionOffline')}
            title={isLive ? t('liveConnectionOnline') : t('liveConnectionOffline')}
          >
            <span aria-hidden="true" />
          </output>
        </>
      )}
      {readOnly && (
        <ViewModeButtons
          focusMode={focusMode}
          rotationMode={rotationMode}
          onToggle={onToggleViewParam}
        />
      )}
      {!readOnly && (
        <HeaderTooltip label={t('enableReadOnly')}>
          <a
            className={classNames(
              sharedStyles,
              styles,
              `icon-btn ${isReadOnlyTab ? 'active' : ''}`,
            )}
            href={readOnlyUrl.toString()}
            aria-label={t('enableReadOnly')}
            title={t('enableReadOnly')}
          >
            <LockOpen size={18} aria-hidden="true" />
          </a>
        </HeaderTooltip>
      )}
      {!readOnly && (
        <HeaderTooltip label={isSettingsPage ? t('back') : t('settings')}>
          <button
            className={classNames(sharedStyles, styles, 'icon-btn settings-trigger')}
            aria-label={isSettingsPage ? t('back') : t('settings')}
            title={isSettingsPage ? t('back') : t('settings')}
            onClick={() =>
              isSettingsPage ? leaveSettings() : navigate(pathWithSearch('/settings'))
            }
          >
            {isSettingsPage ? (
              <ArrowLeft size={18} aria-hidden="true" />
            ) : (
              <Settings2 size={18} aria-hidden="true" />
            )}
          </button>
        </HeaderTooltip>
      )}
    </>
  )
}
