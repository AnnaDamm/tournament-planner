import styles from './AppLayout.module.css'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { useRef, type ReactNode } from 'react'
import { BarChart3, BookOpen, Library, Menu, Share2, Smartphone, Trophy, X } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AppFooter } from './AppFooter'
import { HeaderActions } from './HeaderActions'
import { useDisplayModeEffects, useViewRotation } from './useDisplayModeEffects'
import { t } from '../i18n'
import type { LocalMasterConfig } from '../liveSharing'
import { usePendingSignups } from '../live/usePendingSignups'
import { useAppSelector } from '../storeHooks'
import { isSettingsPath } from '../shared/leaveSettings'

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
  const tournamentId = useAppSelector((state) => state.tournament.id)
  const pendingSignupCount = usePendingSignups(tournamentId).length
  const isSettingsPage = isSettingsPath(location.pathname)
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
    // Phones can only pair with the local network host, and only the organiser hands out codes.
    ...(localMaster && !readOnly
      ? [{ label: t('registrationNav'), target: '/registration', icon: Smartphone }]
      : []),
    // The address and QR code for viewers only exist with the local network host.
    ...(localMaster && !readOnly ? [{ label: t('shareNav'), target: '/share', icon: Share2 }] : []),
    ...(readOnly ? [] : [{ label: t('libraryNav'), target: '/tournaments', icon: Library }]),
  ]
  // A narrow header has no room for its documentation button, so the menu offers the page.
  const mobileNavigation = readOnly
    ? navigation
    : [
        ...navigation,
        { label: t('documentation'), target: '/docs', icon: BookOpen, extraClass: 'compact-only' },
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
      {(mobile ? mobileNavigation : navigation).map(({ label, target, icon: Icon, ...item }) => (
        <NavLink
          key={target}
          to={pathWithSearch(target)}
          onClick={mobile ? closeMobileNav : undefined}
          className={classNames(
            sharedStyles,
            styles,
            `nav-item ${location.pathname === target ? 'active' : ''}`,
            'extraClass' in item && String(item.extraClass),
          )}
        >
          <Icon size={18} aria-hidden="true" />
          {label}
          {/* An output is a live region, so the count is announced when a sign-up arrives. */}
          {target === '/registration' && (
            <>
              {' '}
              {/* On the registration page the list announces itself. */}
              <output
                className={
                  pendingSignupCount > 0 ? classNames(sharedStyles, styles, 'nav-badge') : ''
                }
                aria-live={location.pathname === '/registration' ? 'off' : 'polite'}
              >
                {pendingSignupCount > 0 && (
                  <>
                    {pendingSignupCount}
                    <span className={classNames(sharedStyles, 'sr-only')}>
                      {' '}
                      {t('pendingSignupsNav')}
                    </span>
                  </>
                )}
              </output>
            </>
          )}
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
            {/* The logo belongs to the link: narrow headers show only the logo. */}
            <Link
              className={classNames(styles, 'brand-link')}
              to={pathWithSearch('/table')}
              title={tournamentName}
            >
              <span className={classNames(sharedStyles, styles, 'brand-mark')}>
                <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" aria-hidden="true" />
              </span>
              <span className={classNames(sharedStyles, styles, 'brand-title')}>
                {tournamentName}
              </span>
            </Link>
          </div>
          <div className={classNames(sharedStyles, styles, 'header-actions')}>
            <HeaderActions
              readOnly={readOnly}
              localMaster={localMaster}
              isLive={isLive}
              participantNames={participantNames}
              participantTargets={participantTargets}
              nextMatchTargets={nextMatchTargets}
              isSettingsPage={isSettingsPage}
              isReadOnlyTab={isReadOnlyTab}
              readOnlyUrl={readOnlyUrl}
              focusMode={readonlyFocusMode}
              rotationMode={readonlyRotationMode}
              pathWithSearch={pathWithSearch}
              onToggleViewParam={toggleViewParam}
            />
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
