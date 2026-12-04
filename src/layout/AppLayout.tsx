import styles from './AppLayout.module.css'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { useRef, type ReactNode } from 'react'
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Library,
  LockOpen,
  Menu,
  RefreshCw,
  Settings2,
  Trophy,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AppFooter } from './AppFooter'
import { HeaderTooltip } from './HeaderTooltip'
import { PlayerSearch } from './PlayerSearch'
import { useDisplayModeEffects, useViewRotation } from './useDisplayModeEffects'
import { t } from '../i18n'
import type { LocalMasterConfig } from '../liveSharing'

type Props = {
  tournamentName: string
  localMaster: LocalMasterConfig | null
  readOnly: boolean
  isLive: boolean
  participantNames: string[]
  participantTargets: { participantName: string; participantId: string }[]
  nextMatchTargets: { participantName: string; matchId: string }[]
  roundCount: number
  currentRound: number
  keyboardMoveActive: boolean
  children: ReactNode
}

// The layout owns the persistent cross-route search controls and their page-specific navigation.
// oxlint-disable-next-line eslint/max-lines-per-function
export function AppLayout({
  tournamentName,
  localMaster,
  readOnly,
  isLive,
  participantNames,
  participantTargets,
  nextMatchTargets,
  roundCount,
  currentRound,
  keyboardMoveActive,
  children,
}: Props) {
  const navigate = useNavigate()
  const location = useLocation()
  const isSettingsPage = location.pathname === '/settings'
  const locationSearchParams = new URLSearchParams(location.search)
  const isReadOnlyTab = locationSearchParams.get('readonly') === '1'
  const readonlyFocusMode = readOnly && locationSearchParams.get('focus') === '1'
  const readonlyRotationMode = readOnly && locationSearchParams.get('rotate') === '1'
  const mobileNavRef = useRef<HTMLElement>(null)
  const mobileNavTriggerRef = useRef<HTMLButtonElement>(null)
  const mobileNavCloseRef = useRef<HTMLButtonElement>(null)
  const pathWithSearch = (pathname: string) => ({
    pathname,
    search: location.search,
    hash: location.hash,
  })
  const toggleViewParam = (param: 'focus' | 'rotate', enabled: boolean) => {
    const nextSearchParams = new URLSearchParams(location.search)
    if (enabled) {
      nextSearchParams.set(param, '1')
    } else {
      nextSearchParams.delete(param)
    }
    const nextSearch = nextSearchParams.toString()
    navigate(
      {
        pathname: location.pathname,
        search: nextSearch ? `?${nextSearch}` : '',
        hash: location.hash,
      },
      { replace: true },
    )
  }
  const readOnlyUrl = new URL(window.location.href)
  readOnlyUrl.searchParams.set('readonly', '1')
  useDisplayModeEffects(readonlyFocusMode)
  useViewRotation(readonlyRotationMode)
  const navigation = [
    { label: t('table'), target: '/table', icon: BarChart3 },
    { label: t('rounds'), target: '/rounds', icon: Trophy },
    ...(readOnly ? [] : [{ label: t('libraryNav'), target: '/tournaments', icon: Library }]),
  ]

  const closeMobileNav = () => {
    mobileNavRef.current?.hidePopover()
    requestAnimationFrame(() => mobileNavTriggerRef.current?.focus())
  }
  const handleMobileNavToggle = () => {
    if (mobileNavRef.current?.matches(':popover-open')) {
      requestAnimationFrame(() => mobileNavCloseRef.current?.focus())
    } else {
      requestAnimationFrame(() => mobileNavTriggerRef.current?.focus())
    }
  }

  const renderNavigation = (mobile = false) => (
    <>
      {mobile && (
        <div className={classNames(sharedStyles, styles, 'mobile-nav-head')}>
          <button
            className={classNames(sharedStyles, styles, 'icon-btn mobile-nav-close')}
            id="mobile-nav-close"
            ref={mobileNavCloseRef}
            type="button"
            aria-label={t('close')}
            title={t('close')}
            popoverTarget="mobile-nav"
            popoverTargetAction="hide"
            onClick={closeMobileNav}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
      )}
      {navigation.map(({ label, target, icon: Icon }) => (
        <NavLink
          key={target}
          to={pathWithSearch(target)}
          onClick={mobile ? closeMobileNav : undefined}
          className={classNames(
            sharedStyles,
            styles,
            `nav-item ${location.pathname === target ? 'active' : ''}`,
          )}
        >
          <Icon size={18} aria-hidden="true" />
          {label}
          {target === '/rounds' && (
            <span className={classNames(sharedStyles, styles, 'nav-badge')}>
              {currentRound} / {roundCount}
            </span>
          )}
        </NavLink>
      ))}
    </>
  )

  return (
    <div
      className={classNames(
        sharedStyles,
        styles,
        `app-shell ${readonlyFocusMode ? 'readonly-focus-mode' : ''}`,
      )}
    >
      <a
        className={classNames(sharedStyles, styles, 'skip-link')}
        href="#main-content"
        inert={keyboardMoveActive}
      >
        {t('skipToContent')}
      </a>
      <div className={classNames(sharedStyles, styles, 'top-menu-slot')} inert={keyboardMoveActive}>
        <header
          id="top-menu-header"
          className={classNames(sharedStyles, styles, 'top-menu-header')}
        >
          <button
            className={classNames(sharedStyles, styles, 'icon-btn mobile-nav-trigger')}
            ref={mobileNavTriggerRef}
            type="button"
            aria-label={t('menu')}
            title={t('menu')}
            aria-controls="mobile-nav"
            popoverTarget="mobile-nav"
            popoverTargetAction="toggle"
          >
            <Menu size={21} aria-hidden="true" />
          </button>
          <div className={classNames(sharedStyles, styles, 'brand')}>
            <div className={classNames(sharedStyles, styles, 'brand-mark')}>
              <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" aria-hidden="true" />
            </div>
            <div className={classNames(sharedStyles, styles, 'brand-title')} title={tournamentName}>
              <Link to={pathWithSearch('/table')}>{tournamentName}</Link>
            </div>
          </div>
          <div className={classNames(sharedStyles, styles, 'header-actions')}>
            <PlayerSearch
              participantNames={participantNames}
              participantTargets={participantTargets}
              nextMatchTargets={nextMatchTargets}
            />
            {!readOnly && (
              <button
                className={classNames(sharedStyles, styles, 'icon-btn')}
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
                  className={classNames(
                    styles,
                    `live-indicator ${isLive ? 'is-live' : 'is-offline'}`,
                  )}
                  aria-label={isLive ? t('liveConnectionOnline') : t('liveConnectionOffline')}
                  title={isLive ? t('liveConnectionOnline') : t('liveConnectionOffline')}
                >
                  <span aria-hidden="true" />
                </output>
              </>
            )}
            {readOnly && (
              <HeaderTooltip label={t(readonlyFocusMode ? 'disableFocusMode' : 'enableFocusMode')}>
                <button
                  className={classNames(
                    sharedStyles,
                    styles,
                    `icon-btn ${readonlyFocusMode ? 'active' : ''}`,
                  )}
                  type="button"
                  aria-label={t(readonlyFocusMode ? 'disableFocusMode' : 'enableFocusMode')}
                  title={t(readonlyFocusMode ? 'disableFocusMode' : 'enableFocusMode')}
                  aria-pressed={readonlyFocusMode}
                  onClick={() => toggleViewParam('focus', !readonlyFocusMode)}
                >
                  {readonlyFocusMode ? (
                    <ZoomOut size={18} aria-hidden="true" />
                  ) : (
                    <ZoomIn size={18} aria-hidden="true" />
                  )}
                </button>
              </HeaderTooltip>
            )}
            {readOnly && (
              <HeaderTooltip
                label={t(readonlyRotationMode ? 'disableRotationMode' : 'enableRotationMode')}
              >
                <button
                  className={classNames(
                    styles,
                    `icon-btn ${readonlyRotationMode ? 'active view-rotation-active' : ''}`,
                  )}
                  type="button"
                  aria-label={t(
                    readonlyRotationMode ? 'disableRotationMode' : 'enableRotationMode',
                  )}
                  title={t(readonlyRotationMode ? 'disableRotationMode' : 'enableRotationMode')}
                  aria-pressed={readonlyRotationMode}
                  onClick={() => toggleViewParam('rotate', !readonlyRotationMode)}
                >
                  <RefreshCw size={18} aria-hidden="true" />
                </button>
              </HeaderTooltip>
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
                    isSettingsPage ? navigate(-1) : navigate(pathWithSearch('/settings'))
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
          </div>
        </header>
      </div>
      <div
        className={classNames(sharedStyles, styles, 'focus-left-reveal-zone')}
        aria-hidden="true"
      />
      <main id="main-content" tabIndex={-1}>
        <nav
          className={classNames(sharedStyles, styles, 'desktop-side-nav')}
          aria-label={t('tournamentNavigation')}
          inert={keyboardMoveActive}
        >
          {renderNavigation()}
        </nav>
        <nav
          id="mobile-nav"
          ref={mobileNavRef}
          onToggle={handleMobileNavToggle}
          className={classNames(sharedStyles, styles, 'mobile-side-nav')}
          aria-label={t('tournamentNavigation')}
          popover="auto"
          inert={keyboardMoveActive}
        >
          {renderNavigation(true)}
        </nav>
        <div className={classNames(sharedStyles, styles, 'content')}>{children}</div>
      </main>
      <AppFooter inert={keyboardMoveActive} />
    </div>
  )
}
