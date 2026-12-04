import { useCallback, useRef, useState, type FocusEvent } from 'react'
import { t } from '../../i18n'
import type { Match } from '../../tournamentTypes'
import { isRoundUpdateBlocked, updateRoundMatch } from '../../tournamentCommands'
import { useAppDispatch, useAppStore } from '../../storeHooks'

/** Match updates that the tournament refuses keep their typed draft until the match loses focus. */
export const useBlockedMatchUpdates = () => {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [notice, setNotice] = useState('')
  const [matchResetKeys, setMatchResetKeys] = useState<Record<string, number>>({})
  // Matches whose typed scores were refused: the draft stays until the match loses the focus.
  const blockedMatchIds = useRef(new Set<string>())
  const handleUpdate = useCallback(
    (roundIndex: number, match: Match) => {
      const state = store.getState().tournament
      const matches = (state.rounds[roundIndex]?.matches ?? []).map((item) =>
        item.id === match.id ? match : item,
      )
      if (isRoundUpdateBlocked(state, roundIndex, matches)) {
        // Keep the typed draft, show the reason and do not store anything.
        blockedMatchIds.current.add(match.id)
        setNotice(t('eliminationChangeBlocked'))
        return
      }
      if (blockedMatchIds.current.delete(match.id) && blockedMatchIds.current.size === 0) {
        setNotice('')
      }
      // The update was just checked against this very state: do not compute the conflicts again.
      dispatch(updateRoundMatch(roundIndex, match, true))
    },
    [dispatch, store],
  )
  // Leaving a match drops its refused draft: the inputs show the stored result again.
  const handleMatchBlur = useCallback((event: FocusEvent<HTMLDivElement>) => {
    const fieldset = (event.target as HTMLElement).closest('fieldset[id^="match-"]')
    if (!fieldset || fieldset.contains(event.relatedTarget as Node | null)) {
      return
    }
    const id = fieldset.id.slice('match-'.length)
    if (!blockedMatchIds.current.delete(id)) {
      return
    }
    setMatchResetKeys((keys) => ({ ...keys, [id]: (keys[id] ?? 0) + 1 }))
    if (blockedMatchIds.current.size === 0) {
      setNotice('')
    }
  }, [])
  return { notice, matchResetKeys, handleUpdate, handleMatchBlur }
}
