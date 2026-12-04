/**
 * Returns the value of an invariant that the surrounding code guarantees. Throws a descriptive
 * error when the invariant is broken, instead of failing later with an unrelated message.
 */
export const expectDefined = <T>(value: T | null | undefined, description: string): T => {
  if (value === undefined || value === null) {
    throw new Error(`Expected ${description} to exist`)
  }
  return value
}
