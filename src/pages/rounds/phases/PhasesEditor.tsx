import styles from './PhasesPanel.module.css'
import sharedStyles from '../../../styles/shared.module.css'
import { classNames } from '../../../styles/classNames'
import { Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { t, tf } from '../../../i18n'
import { createId } from '../../../domain/ids'
import { phaseModes } from '../../../domain/phases/registry'
import { estimateEntrantCount } from '../../../domain/phases/entrantEstimate'
import { isPhaseLocked, isPhaseSuperseded } from '../../../domain/phases/scope'
import type { Phase, Participant, Round } from '../../../domain/types'
import { clampFormat } from '../../../domain/format'
import { savePhases } from '../../../tournamentCommands'
import { useAppDispatch, useAppSelector } from '../../../storeHooks'
import {
  selectParticipantType,
  selectScoring,
  selectTeams,
  selectTieBreakers,
} from '../../../tournamentSelectors'
import { getPhaseName } from '../../phaseViews/phaseName'
import { PhaseCard } from './PhaseCard'
import { getTeamsPhaseHint } from './teamsPhaseHint'
import { usePhasesDraft } from './usePhasesDraft'
import { useLeaveGuard } from '../../../shared/useLeaveGuard'

const createPhase = (): Phase => ({
  id: createId(),
  name: '',
  mode: 'swiss',
  config: phaseModes.swiss?.defaultConfig(),
  entry: { kind: 'all' },
})

type Props = {
  /** The stored phases the draft starts from. */
  storedPhases: Phase[]
  players: Participant[]
  rounds: Round[]
  /** Leaves the editor, after saving or cancelling. */
  onClose: () => void
}

/** Phases with a match format of their own keep it within the limits of the sport. */
const clampPhaseFormats = (phases: Phase[]) =>
  phases.map((phase) => (phase.format ? { ...phase, format: clampFormat(phase.format) } : phase))

// oxlint-disable-next-line eslint/max-lines-per-function
export function PhasesEditor({ storedPhases, players, rounds, onClose }: Props) {
  const dispatch = useAppDispatch()
  const scoring = useAppSelector(selectScoring)
  const tieBreakers = useAppSelector(selectTieBreakers)
  const participantType = useAppSelector(selectParticipantType)
  const teams = useAppSelector(selectTeams)
  const { draft: phases, setDraft, changedUnderneath, isDirty } = usePhasesDraft(storedPhases)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const focusHeading = () => headingRef.current?.focus()
  const guard = useLeaveGuard(isDirty, { focusFallback: focusHeading })
  const started = rounds.some((round) => round.startedAt)
  const teamsHint = getTeamsPhaseHint({
    participantType,
    teamMode: teams.mode,
    phases,
    started,
  })
  const [announcement, setAnnouncement] = useState('')
  const [focusRequest, setFocusRequest] = useState<
    { id: string; direction: -1 | 1 } | { id: string | null; direction: 0 } | null
  >(null)
  const setPhases = (update: (phases: Phase[]) => Phase[]) => setDraft(update)
  const locked = (phase: Phase) => isPhaseLocked(phase, rounds)

  useEffect(() => {
    // The editor replaces the button that opened it, so the focus moves to the editor.
    headingRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!focusRequest) {
      return
    }
    const { id, direction } = focusRequest
    if (direction === 0) {
      // After a removal: the neighbouring remove button, otherwise "Add phase".
      const remove = id && document.getElementById(`phase-${id}-remove`)
      const target = remove && !(remove as HTMLButtonElement).disabled ? remove : null
      ;(target ?? document.getElementById('phase-add'))?.focus()
      // oxlint-disable-next-line react/set-state-in-effect
      setFocusRequest(null)
      return
    }
    const first = document.getElementById(`phase-${id}-${direction < 0 ? 'up' : 'down'}`)
    const other = document.getElementById(`phase-${id}-${direction < 0 ? 'down' : 'up'}`)
    const target = first && !(first as HTMLButtonElement).disabled ? first : other
    target?.focus()
    // Focus is restored once per move.
    // oxlint-disable-next-line react/set-state-in-effect
    setFocusRequest(null)
  }, [focusRequest, phases])

  const move = (phase: Phase, direction: -1 | 1) => {
    const from = phases.findIndex((item) => item.id === phase.id)
    const to = from + direction
    if (to < 0 || to >= phases.length) {
      return
    }
    setPhases((current) => {
      const next = [...current]
      next.splice(to, 0, ...next.splice(from, 1))
      return next
    })
    setFocusRequest({ id: phase.id, direction })
    setAnnouncement(
      tf('phasesMoved', {
        name: getPhaseName(phase),
        position: to + 1,
        count: phases.length,
      }),
    )
  }

  const remove = (phase: Phase) => {
    const index = phases.findIndex((item) => item.id === phase.id)
    const neighbour = phases[index + 1] ?? phases[index - 1]
    setPhases((current) => current.filter((item) => item.id !== phase.id))
    setFocusRequest({ id: neighbour?.id ?? null, direction: 0 })
    setAnnouncement(tf('phasesRemoved', { name: getPhaseName(phase) }))
  }

  const save = () => {
    dispatch(savePhases(clampPhaseFormats(phases)))
    onClose()
  }

  // Escape closes the editor like Cancel, but asks first when edits would be lost. Keys that are
  // meant for something inside (an open select, a dialog) have been handled there already.
  // The listener is registered once and reads the latest callbacks through a ref, so its place in
  // the order of document listeners never changes. A keyboard move cancels itself with Escape
  // in the capture phase first and stops the event, so that one key press never does both.
  const escapeActionRef = useRef(() => {})
  useEffect(() => {
    escapeActionRef.current = () => guard.askBeforeDiscarding(onClose)
  })
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) {
        return
      }
      if (document.querySelector('dialog[open]')) {
        return
      }
      // Handled here, so the browser must not also treat this Escape as a request to close the
      // confirmation that opens in response to it.
      event.preventDefault()
      escapeActionRef.current()
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [])

  const add = () => {
    const phase = createPhase()
    setPhases((current) => [...current, phase])
    setAnnouncement(tf('phasesAdded', { name: getPhaseName(phase) }))
  }

  return (
    <>
      <div
        className={classNames(sharedStyles, styles, 'phases-section round-card')}
        role="group"
        aria-labelledby="phases-title"
      >
        <h2 id="phases-title" ref={headingRef} tabIndex={-1}>
          {t('phasesTitle')}
        </h2>
        <p className={classNames(sharedStyles, styles, 'setting-status')}>{t('phasesHelp')}</p>
        {teamsHint && (
          <p className={classNames(sharedStyles, styles, 'setting-status error')} role="alert">
            {t(teamsHint)}
          </p>
        )}
        <output className={classNames(sharedStyles, styles, 'setting-status')}>
          {changedUnderneath ? t('phasesChangedUnderneath') : ''}
        </output>
        {phases.map((phase, index) => (
          <PhaseCard
            key={phase.id}
            phase={phase}
            index={index}
            sportId={scoring.sport}
            rulesId={scoring.rules}
            defaultFormat={scoring.format}
            tieBreakers={tieBreakers}
            locked={locked(phase)}
            playedRounds={rounds.filter((round) => round.phaseId === phase.id).length}
            entrantCount={estimateEntrantCount(
              phases,
              index,
              players.filter((player) => !player.withdrawn).length,
            )}
            superseded={isPhaseSuperseded(phases, index, rounds)}
            canMoveUp={index > 0 && !locked(phase) && !locked(phases[index - 1])}
            canMoveDown={index < phases.length - 1 && !locked(phase) && !locked(phases[index + 1])}
            canRemove={phases.length > 1 && !locked(phase)}
            onChange={(next) =>
              setPhases((current) => current.map((item) => (item.id === phase.id ? next : item)))
            }
            onMove={(direction) => move(phase, direction)}
            onRemove={() => remove(phase)}
          />
        ))}
        <button
          id="phase-add"
          className={classNames(sharedStyles, styles, 'button ghost')}
          type="button"
          onClick={add}
        >
          <Plus size={16} aria-hidden="true" /> {t('phasesAdd')}
        </button>
        <div className={classNames(sharedStyles, styles, 'dialog-actions')}>
          <button
            className={classNames(sharedStyles, styles, 'button ghost')}
            type="button"
            onClick={onClose}
          >
            {t('cancel')}
          </button>
          <button
            className={classNames(sharedStyles, styles, 'button primary')}
            type="button"
            onClick={save}
          >
            {t('phasesSave')}
          </button>
        </div>
        <output className={classNames(sharedStyles, styles, 'sr-only')} aria-live="polite">
          {announcement}
        </output>
      </div>
      {guard.confirmDialog}
    </>
  )
}
