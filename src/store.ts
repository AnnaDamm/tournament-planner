import { configureStore } from '@reduxjs/toolkit'
import type { TournamentSnapshot } from './tournamentTypes'
import { knownNoticesMiddleware } from './knownNoticesMiddleware'
import { reportSyncMiddleware } from './reportSyncMiddleware'
import { tournamentReducer } from './tournamentSlice'
import { createUndoHistory, createUndoMiddleware } from './undoHistory'

/** One store per open tournament; its undo history ends with it when another one is opened. */
export const createTournamentStore = (snapshot: TournamentSnapshot) => {
  const undoHistory = createUndoHistory()
  const store = configureStore({
    reducer: { tournament: tournamentReducer },
    preloadedState: { tournament: snapshot },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(
        knownNoticesMiddleware,
        reportSyncMiddleware,
        createUndoMiddleware(undoHistory),
      ),
  })
  return Object.assign(store, { undoHistory })
}

export type AppStore = ReturnType<typeof createTournamentStore>
export type RootState = ReturnType<AppStore['getState']>
export type AppDispatch = AppStore['dispatch']
