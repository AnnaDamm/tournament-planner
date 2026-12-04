/** Role of a seeding handle while a seed is moved with the keyboard or by touch. */
export type SeedHandleMode = 'idle' | 'picked' | 'target'

export const getSeedHandleMode = (pickedId: string | null, playerId: string): SeedHandleMode => {
  if (pickedId === null) {
    return 'idle'
  }
  return pickedId === playerId ? 'picked' : 'target'
}

/** The picked participant only counts while seeding is possible and the participant still exists. */
export const resolvePickedId = (
  pickedId: string | null,
  orderedIds: string[],
  enabled: boolean,
): string | null =>
  enabled && pickedId !== null && orderedIds.includes(pickedId) ? pickedId : null

/** 1-based seeding position of a participant in the given seeding order, or null if unknown. */
export const getSeedPosition = (orderedIds: string[], id: string): number | null => {
  const index = orderedIds.indexOf(id)
  return index < 0 ? null : index + 1
}
