import styles from './AppLayout.module.css'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { t } from '../i18n'
import { isImeComposing } from '../shared/ime'

type Props = {
  participantNames: string[]
  participantTargets: { participantName: string; participantId: string }[]
  nextMatchTargets: { participantName: string; matchId: string }[]
}

const scrollToTarget = (elementId: string, attemptsLeft = 10) => {
  window.setTimeout(() => {
    const targetElement = document.getElementById(elementId)
    if (!targetElement) {
      if (attemptsLeft > 1) {
        scrollToTarget(elementId, attemptsLeft - 1)
      }
      return
    }
    targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
    targetElement.classList.add('search-target')
    window.setTimeout(() => targetElement.classList.remove('search-target'), 1800)
  }, 25)
}

const positionPopover = (trigger: HTMLElement | null, popover: HTMLElement | null) => {
  if (!trigger || !popover) {
    return
  }
  const viewportGap = 16
  const triggerRect = trigger.getBoundingClientRect()
  const popoverWidth = popover.offsetWidth
  const popoverHeight = popover.offsetHeight
  const preferredTop = triggerRect.bottom + 10
  const left = Math.min(
    Math.max(triggerRect.right - popoverWidth, viewportGap),
    window.innerWidth - popoverWidth - viewportGap,
  )
  const top =
    preferredTop + popoverHeight <= window.innerHeight - viewportGap
      ? preferredTop
      : Math.max(viewportGap, triggerRect.top - popoverHeight - 10)
  popover.style.left = `${left}px`
  popover.style.top = `${top}px`
}

/** The next finding to jump to; without a current one, start at the first or the last. */
const getNextFindingIndex = (currentIndex: number | null, direction: 1 | -1, count: number) => {
  if (currentIndex === null) {
    return direction > 0 ? 0 : count - 1
  }
  return (currentIndex + direction + count) % count
}

// The search popover with its trigger: finds players and jumps to their table row or next match.
export function PlayerSearch({ participantNames, participantTargets, nextMatchTargets }: Props) {
  const navigate = useNavigate()
  const location = useLocation()
  const searchTriggerRef = useRef<HTMLButtonElement>(null)
  const searchPopoverRef = useRef<HTMLElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const findingCursorRef = useRef({ key: '', index: -1 })
  const matchCursorRef = useRef({ key: '', index: -1 })
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState(
    () => new URLSearchParams(location.hash.slice(1)).get('search') ?? '',
  )
  const pathWithSearch = (pathname: string) => ({
    pathname,
    search: location.search,
    hash: location.hash,
  })
  const normalizedSearch = searchTerm.trim().toLocaleLowerCase()
  const isTablePage = location.pathname === '/table'
  const matchingParticipants = normalizedSearch
    ? participantTargets.filter(({ participantName }) =>
        participantName.toLocaleLowerCase().includes(normalizedSearch),
      )
    : []
  const matchingMatchIds = normalizedSearch
    ? [
        ...new Set(
          nextMatchTargets
            .filter(({ participantName }) =>
              participantName.toLocaleLowerCase().includes(normalizedSearch),
            )
            .map(({ matchId }) => matchId),
        ),
      ]
    : []
  const findingCount = matchingParticipants.length
  const navigateFinding = (direction: 1 | -1) => {
    if (matchingParticipants.length === 0) {
      return
    }
    const cursor = findingCursorRef.current
    const nextIndex = getNextFindingIndex(
      cursor.key === normalizedSearch ? cursor.index : null,
      direction,
      matchingParticipants.length,
    )
    findingCursorRef.current = { key: normalizedSearch, index: nextIndex }
    if (!isTablePage) {
      navigate(pathWithSearch('/table'))
    }
    scrollToTarget(`player-${matchingParticipants[nextIndex].participantId}`)
  }
  const updateSearch = (value: string) => {
    setSearchTerm(value)
    const hashParams = new URLSearchParams(location.hash.slice(1))
    if (value.trim()) {
      hashParams.set('search', value)
    } else {
      hashParams.delete('search')
    }
    const hash = hashParams.toString()
    navigate(
      { pathname: location.pathname, search: location.search, hash: hash ? `#${hash}` : '' },
      { replace: true },
    )
  }

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setSearchTerm(new URLSearchParams(location.hash.slice(1)).get('search') ?? '')
  }, [location.hash])

  useEffect(() => {
    if (!searchOpen) {
      return
    }
    const handleResize = () => positionPopover(searchTriggerRef.current, searchPopoverRef.current)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [searchOpen])

  const handleSearchToggle = (event: SyntheticEvent<HTMLElement>) => {
    const isOpen = (event.nativeEvent as ToggleEvent).newState === 'open'
    setSearchOpen(isOpen)
    requestAnimationFrame(() => {
      if (isOpen) {
        positionPopover(searchTriggerRef.current, searchPopoverRef.current)
        searchInputRef.current?.focus()
      } else {
        searchTriggerRef.current?.focus()
      }
    })
  }
  return (
    <div className={classNames(sharedStyles, styles, 'search-control')}>
      <button
        className={classNames(styles, `icon-btn search-trigger ${searchTerm ? 'active' : ''}`)}
        ref={searchTriggerRef}
        type="button"
        aria-label={t('playerSearch')}
        title={t('playerSearch')}
        aria-expanded={searchOpen}
        aria-controls="player-search-popover"
        popoverTarget="player-search-popover"
        popoverTargetAction="toggle"
      >
        <Search size={18} aria-hidden="true" />
      </button>
      <section
        className={classNames(sharedStyles, styles, 'search-popover')}
        ref={searchPopoverRef}
        id="player-search-popover"
        aria-label={t('playerSearch')}
        onToggle={handleSearchToggle}
        popover="auto"
      >
        <div className={classNames(sharedStyles, styles, 'search-input-wrap')}>
          <Search size={16} aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            list="participant-search-options"
            value={searchTerm}
            placeholder={t('playerSearch')}
            aria-label={t('playerSearch')}
            onChange={(event) => updateSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !isImeComposing(event)) {
                navigateFinding(1)
              }
            }}
          />
          {searchTerm && (
            <button
              type="button"
              aria-label={t('clearSearch')}
              title={t('clearSearch')}
              onClick={() => updateSearch('')}
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
        <datalist id="participant-search-options">
          {participantNames.map((name, index) => (
            <option value={name} key={`${name}-${index}`}>
              {name}
            </option>
          ))}
        </datalist>
        {findingCount > 1 && (
          <div className={classNames(sharedStyles, styles, 'finding-navigation')}>
            <button
              type="button"
              aria-label={t('previousFinding')}
              title={t('previousFinding')}
              onClick={() => navigateFinding(-1)}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <span aria-live="polite">
              {findingCount} {t('searchResults')}
            </span>
            <button
              type="button"
              aria-label={t('nextFinding')}
              title={t('nextFinding')}
              onClick={() => navigateFinding(1)}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        )}
        <button
          className={classNames(sharedStyles, styles, 'next-match-button')}
          type="button"
          disabled={matchingMatchIds.length === 0}
          title={matchingMatchIds.length ? t('nextMatch') : t('noNextMatch')}
          onClick={() => {
            if (matchingMatchIds.length === 0) {
              return
            }
            const cursor = matchCursorRef.current
            const nextIndex =
              cursor.key === normalizedSearch ? (cursor.index + 1) % matchingMatchIds.length : 0
            matchCursorRef.current = { key: normalizedSearch, index: nextIndex }
            if (location.pathname !== '/rounds') {
              navigate(pathWithSearch('/rounds'))
            }
            scrollToTarget(`match-${matchingMatchIds[nextIndex]}`)
          }}
        >
          {matchingMatchIds.length ? t('nextMatch') : t('noNextMatch')}{' '}
          <ChevronDown size={15} aria-hidden="true" />
        </button>
      </section>
    </div>
  )
}
