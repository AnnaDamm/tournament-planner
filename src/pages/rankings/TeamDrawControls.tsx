import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Shuffle, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { t, tf } from '../../i18n'
import { hasDrawnTeams } from '../../domain/teams/draw'
import { canChangeDrawnTeams } from '../../domain/teams/drawPermissions'
import { drawTeams, undoTeamDraw } from '../../tournamentCommands'
import { useAppDispatch, useAppSelector, useAppStore } from '../../storeHooks'
import {
  selectParticipantType,
  selectPhases,
  selectPlayers,
  selectRounds,
  selectTeams,
} from '../../tournamentSelectors'

/** "Draw teams" and its undo for the draw-once mode; announces the result for screen readers. */
export function TeamDrawControls() {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const participantType = useAppSelector(selectParticipantType)
  const teams = useAppSelector(selectTeams)
  const players = useAppSelector(selectPlayers)
  const rounds = useAppSelector(selectRounds)
  const phases = useAppSelector(selectPhases)
  const [status, setStatus] = useState('')
  if (participantType !== 'teams' || teams.mode !== 'drawOnce') {
    return null
  }

  const drawn = hasDrawnTeams(players)
  const editable = canChangeDrawnTeams({ rounds, phases })
  const enough = players.filter((player) => !player.withdrawn).length >= 2
  const drawLabel = drawn ? t('teamsDrawAgain') : t('teamsDraw')
  const lockedHint = editable ? undefined : t('teamsDrawLocked')
  // Why a button is disabled (also read by screen readers through aria-describedby).
  const hint = lockedHint ?? (enough ? undefined : t('teamsDrawNeedsPeople'))
  const countTeams = () =>
    store.getState().tournament.players.filter((p) => p.members?.length).length

  return (
    <>
      <button
        className={classNames(sharedStyles, styles, 'button ghost')}
        type="button"
        disabled={!editable || !enough}
        title={hint ?? drawLabel}
        aria-describedby={hint ? 'team-draw-hint' : undefined}
        onClick={() => {
          dispatch(drawTeams())
          setStatus(tf('teamsAnnounceDrawn', { count: countTeams() }))
        }}
      >
        <Shuffle size={16} aria-hidden="true" /> {drawLabel}
      </button>
      {drawn && (
        <button
          className={classNames(sharedStyles, styles, 'button ghost')}
          type="button"
          disabled={!editable}
          title={lockedHint ?? t('teamsUndoDraw')}
          aria-describedby={lockedHint ? 'team-draw-hint' : undefined}
          onClick={() => {
            dispatch(undoTeamDraw())
            setStatus(t('teamsAnnounceUndone'))
          }}
        >
          <Undo2 size={16} aria-hidden="true" /> {t('teamsUndoDraw')}
        </button>
      )}
      {hint && (
        <small id="team-draw-hint" className={classNames(sharedStyles, styles, 'setting-status')}>
          {hint}
        </small>
      )}
      <output className={classNames(sharedStyles, styles, 'sr-only')}>{status}</output>
    </>
  )
}
