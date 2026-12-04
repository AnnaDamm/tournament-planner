import { useCallback, useEffect, useState } from 'react'
import { reorderParticipants } from '../../tournamentCommands'
import { useAppDispatch } from '../../storeHooks'
import { tf } from '../../i18n'
import type { Participant } from '../../tournamentTypes'
import { getSeedPosition } from './seedMove'

export const seedHandleId = (id: string) => `seed-handle-${id}`

/** Keyboard and touch alternative to dragging seeds: pick a participant, then pick the target position. */
export const useSeedMove = (players: Participant[], enabled: boolean) => {
  const dispatch = useAppDispatch()
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const active = enabled && pickedId !== null

  useEffect(() => {
    if (!active) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }
      event.preventDefault()
      const id = pickedId
      setPickedId(null)
      setAnnouncement(tf('seedMoveCancelled'))
      if (id) {
        document.getElementById(seedHandleId(id))?.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [active, pickedId])

  const nameOf = useCallback(
    (id: string) => players.find((player) => player.id === id)?.name ?? '',
    [players],
  )

  const activate = useCallback(
    (id: string) => {
      if (!enabled) {
        return
      }
      if (pickedId === null) {
        setPickedId(id)
        setAnnouncement(tf('seedMoveInstructions', { name: nameOf(id) }))
        return
      }
      setPickedId(null)
      if (pickedId === id) {
        setAnnouncement(tf('seedMoveCancelled'))
        return
      }
      const position = getSeedPosition(
        players.map((player) => player.id),
        id,
      )
      dispatch(reorderParticipants(pickedId, id))
      setAnnouncement(tf('seedMoved', { name: nameOf(pickedId), position: position ?? '' }))
      const movedId = pickedId
      requestAnimationFrame(() => document.getElementById(seedHandleId(movedId))?.focus())
    },
    [dispatch, enabled, nameOf, pickedId, players],
  )

  return { pickedId: active ? pickedId : null, announcement, activate }
}
