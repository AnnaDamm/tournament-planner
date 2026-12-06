import { createSelector } from '@reduxjs/toolkit'
import type { RootState } from './store'

const isShallowEqual = (first: object, second: object) => {
  const firstEntries = Object.entries(first)
  const secondRecord = second as Record<string, unknown>
  return (
    firstEntries.length === Object.keys(second).length &&
    firstEntries.every(([key, value]) => Object.is(value, secondRecord[key]))
  )
}

/** The tournament parts the phase computations work on; the same object while they are unchanged. */
export const selectSnapshotParts = createSelector(
  [(state: RootState) => state.tournament],
  ({ players, rounds, scoring, tieBreakers, phases, ratingDirection }) => ({
    players,
    rounds,
    scoring,
    tieBreakers,
    phases,
    ratingDirection,
  }),
  { memoizeOptions: { resultEqualityCheck: isShallowEqual } },
)
