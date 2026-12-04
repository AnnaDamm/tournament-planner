import { useCallback, useEffect, useState } from 'react'
import { reorderParticipants } from '../../tournamentCommands'
import { useAppDispatch } from '../../storeHooks'
import { tf } from '../../i18n'
import type { Participant } from '../../tournamentTypes'
import { getSeedPosition, resolvePickedId } from './seedMove'

export const seedHandleId = (id: string) => `seed-handle-${id}`

/** Escape belongs to an open dialog or to whatever already handled it. */
const shouldIgnoreEscape = (event: KeyboardEvent) =>
  event.defaultPrevented || document.querySelector('dialog[open], :popover-open') !== null

/** Keyboard and touch alternative to dragging seeds: pick a participant, then pick the target position. */
export const useSeedMove = (players: Participant[], enabled: boolean) => {
  const dispatch = useAppDispatch()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState({ text: '', count: 0 })
  const orderedIds = players.map((player) => player.id)
  const pickedId = resolvePickedId(selectedId, orderedIds, enabled)
  if (selectedId !== null && pickedId === null) {
    // Reset during render: a deleted participant or disabled seeding must not resurrect later.
    setSelectedId(null)
  }

  // A changing counter makes screen readers repeat an identical message.
  const announce = useCallback(
    (text: string) => setAnnouncement((current) => ({ text, count: current.count + 1 })),
    [],
  )

  useEffect(() => {
    if (pickedId === null) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || shouldIgnoreEscape(event)) {
        return
      }
      event.preventDefault()
      setSelectedId(null)
      announce(tf('seedMoveCancelled'))
      document.getElementById(seedHandleId(pickedId))?.focus()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [announce, pickedId])

  const nameOf = useCallback(
    (id: string) => players.find((player) => player.id === id)?.name ?? '',
    [players],
  )

  const cancel = useCallback(() => setSelectedId(null), [])

  const activate = useCallback(
    (id: string) => {
      if (!enabled) {
        return
      }
      if (pickedId === null) {
        setSelectedId(id)
        announce(tf('seedMoveInstructions', { name: nameOf(id) }))
        return
      }
      setSelectedId(null)
      if (pickedId === id) {
        announce(tf('seedMoveCancelled'))
        return
      }
      const position = getSeedPosition(
        players.map((player) => player.id),
        id,
      )
      dispatch(reorderParticipants(pickedId, id))
      announce(tf('seedMoved', { name: nameOf(pickedId), position: position ?? '' }))
      requestAnimationFrame(() => document.getElementById(seedHandleId(pickedId))?.focus())
    },
    [announce, dispatch, enabled, nameOf, pickedId, players],
  )

  const liveText = announcement.count % 2 === 0 ? announcement.text : announcement.text + '\xa0'
  return { pickedId, announcement: liveText, activate, cancel }
}
