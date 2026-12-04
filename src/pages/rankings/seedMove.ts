/** Role of a seeding handle while a seed is moved with the keyboard or by touch. */
export type SeedHandleMode = 'idle' | 'picked' | 'target'

export const getSeedHandleMode = (pickedId: string | null, playerId: string): SeedHandleMode => {
  if (pickedId === null) {
    return 'idle'
  }
  return pickedId === playerId ? 'picked' : 'target'
}

/** 1-based seeding position of a participant in the given seeding order, or null if unknown. */
export const getSeedPosition = (orderedIds: string[], id: string): number | null => {
  const index = orderedIds.indexOf(id)
  return index < 0 ? null : index + 1
}
