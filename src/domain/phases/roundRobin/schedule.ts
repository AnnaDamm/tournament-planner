import type { ParticipantId } from '../../types'

export const getGroupLabel = (index: number) => String.fromCharCode(65 + index)

/**
 * Splits the seeded participants into groups. Snake: seeds 1..g go to groups A.., the next g seeds
 * in reverse order and so on, so every group gets a similar strength. A group needs two players,
 * so there are never more groups than half of the participants.
 */
export const distributeToGroups = (ids: ParticipantId[], groupCount: number) => {
  const count = Math.max(1, Math.min(groupCount, Math.floor(ids.length / 2)))
  const groups: ParticipantId[][] = Array.from({ length: count }, () => [])
  ids.forEach((id, index) => {
    const row = Math.floor(index / count)
    const column = index % count
    groups[row % 2 === 0 ? column : count - 1 - column].push(id)
  })
  return groups
}

export type Pairing = { a: ParticipantId; b: ParticipantId }

/**
 * Round robin by the circle method: every pair meets once. Odd groups rest one participant per
 * round. Returns the pairings per round (one entry per round, the resting participant is left out).
 */
export const getCircleSchedule = (ids: ParticipantId[]): Pairing[][] => {
  const slots: (ParticipantId | null)[] = ids.length % 2 === 0 ? [...ids] : [...ids, null]
  const size = slots.length
  if (size < 2) {
    return []
  }
  const rounds: Pairing[][] = []
  for (let round = 0; round < size - 1; round += 1) {
    const pairings: Pairing[] = []
    for (let index = 0; index < size / 2; index += 1) {
      const first = slots[index]
      const second = slots[size - 1 - index]
      if (first === null || second === null) {
        continue
      }
      // Alternate the sides of the first board so nobody is always side A.
      pairings.push(
        index === 0 && round % 2 === 1 ? { a: second, b: first } : { a: first, b: second },
      )
    }
    rounds.push(pairings)
    // Rotate everybody except the first slot.
    const lastSlot = slots.pop()
    if (lastSlot !== undefined) {
      slots.splice(1, 0, lastSlot)
    }
  }
  return rounds
}
