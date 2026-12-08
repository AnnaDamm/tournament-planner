import { createAction, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type {
  Member,
  Participant,
  Phase,
  Round,
  SelfReportState,
  TournamentSettings,
  TournamentSnapshot,
} from './tournamentTypes'
import { canDeleteParticipant } from './domain/participants'
import { selfReportAfterClear } from './domain/selfReport/section'
import { createEmptyTournamentSnapshot } from './domain/snapshot'

export type SettingsSavedPayload = {
  settings: TournamentSettings
  rounds: Round[]
  players?: Participant[]
}

export type NextPhaseStartedPayload = {
  phases: Phase[]
  rounds: Round[]
}

export type ParticipantsReorderedPayload = {
  players: Participant[]
  rounds: Round[]
}

export type ParticipantMembersPayload = {
  id: string
  members: Member[]
}

export type ParticipantRenamedPayload = {
  id: string
  name: string
}

export type ParticipantRatingChangedPayload = {
  id: string
  rating: number | undefined
}

export type ParticipantsCheckedInPayload = {
  ids: string[]
  checkedIn: boolean
}

export type ScheduledRoundStartedPayload = {
  rounds: Round[]
  scheduledStart: string
}

/**
 * Follows a hydration that brought back replaced content, e.g. the undo of an import. The payload
 * holds the ids of the notices from just before it.
 */
export const contentRestored = createAction<string[]>('tournament/contentRestored')

const tournamentSlice = createSlice({
  name: 'tournament',
  initialState: createEmptyTournamentSnapshot(true),
  reducers: {
    snapshotHydrated: (_state, action: PayloadAction<TournamentSnapshot>) => action.payload,
    snapshotImported: (_state, action: PayloadAction<TournamentSnapshot>) => action.payload,
    settingsSaved: (state, action: PayloadAction<SettingsSavedPayload>) => {
      Object.assign(state, action.payload.settings)
      state.rounds = action.payload.rounds
      if (action.payload.players) {
        state.players = action.payload.players
      }
    },
    participantsUpdated: (state, action: PayloadAction<ParticipantsReorderedPayload>) => {
      state.players = action.payload.players
      state.rounds = action.payload.rounds
    },
    participantDeleted: (state, action: PayloadAction<string>) => {
      if (!canDeleteParticipant(state.rounds, action.payload)) {
        return
      }
      state.players = state.players.filter((player) => player.id !== action.payload)
    },
    participantRenamed: (state, action: PayloadAction<ParticipantRenamedPayload>) => {
      const player = state.players.find((item) => item.id === action.payload.id)
      if (player) {
        player.name = action.payload.name
      }
    },
    participantWithdrawalToggled: (state, action: PayloadAction<string>) => {
      const player = state.players.find((item) => item.id === action.payload)
      if (player) {
        player.withdrawn = !player.withdrawn
      }
    },
    participantRatingChanged: (state, action: PayloadAction<ParticipantRatingChangedPayload>) => {
      const player = state.players.find((item) => item.id === action.payload.id)
      if (!player) {
        return
      }
      if (action.payload.rating === undefined) {
        delete player.rating
      } else {
        player.rating = action.payload.rating
      }
    },
    participantsCheckedIn: (state, action: PayloadAction<ParticipantsCheckedInPayload>) => {
      const { ids, checkedIn } = action.payload
      for (const player of state.players) {
        if (ids.includes(player.id)) {
          player.checkedIn = checkedIn
        }
      }
    },
    participantsReordered: (state, action: PayloadAction<ParticipantsReorderedPayload>) => {
      state.players = action.payload.players
      state.rounds = action.payload.rounds
    },
    teamsDrawn: (state, action: PayloadAction<ParticipantsReorderedPayload>) => {
      state.players = action.payload.players
      state.rounds = action.payload.rounds
    },
    participantMembersChanged: (state, action: PayloadAction<ParticipantMembersPayload>) => {
      const player = state.players.find((item) => item.id === action.payload.id)
      if (!player) {
        return
      }
      if (action.payload.members.length > 0) {
        player.members = action.payload.members
      } else {
        delete player.members
      }
    },
    roundCreated: (state, action: PayloadAction<Round>) => {
      state.rounds = [...state.rounds, action.payload]
    },
    roundStarted: (state, action: PayloadAction<Round[]>) => {
      state.rounds = action.payload
    },
    roundMatchesUpdated: (state, action: PayloadAction<Round[]>) => {
      state.rounds = action.payload
    },
    roundSettingsChanged: (state, action: PayloadAction<Round[]>) => {
      state.rounds = action.payload
    },
    roundDeleted: (state, action: PayloadAction<Round[]>) => {
      state.rounds = action.payload
    },
    roundUnknownParticipantsFilled: (state, action: PayloadAction<Round[]>) => {
      state.rounds = action.payload
    },
    roundRerolled: (state, action: PayloadAction<Round[]>) => {
      state.rounds = action.payload
    },
    roundByeRerolled: (state, action: PayloadAction<Round[]>) => {
      state.rounds = action.payload
    },
    roundPlayersSwapped: (state, action: PayloadAction<Round[]>) => {
      state.rounds = action.payload
    },
    nextPhaseStarted: (state, action: PayloadAction<NextPhaseStartedPayload>) => {
      state.phases = action.payload.phases
      state.rounds = action.payload.rounds
    },
    firstPhaseStarted: (state, action: PayloadAction<Round[]>) => {
      state.rounds = action.payload
    },
    tournamentCleared: (state) => {
      state.players = []
      state.rounds = []
      // Devices, reports and messages all refer to the removed participants and matches.
      const revocationsOnly = selfReportAfterClear(state.selfReport)
      if (revocationsOnly) {
        state.selfReport = revocationsOnly
      } else {
        delete state.selfReport
      }
      state.phases = state.phases.map(
        ({ entrants: _entrants, startedAt: _startedAt, ...phase }) => phase,
      )
    },
    scheduledRoundStarted: (state, action: PayloadAction<ScheduledRoundStartedPayload>) => {
      state.rounds = action.payload.rounds
      state.scheduledStart = action.payload.scheduledStart
    },
    predictedStartsUpdated: (state, action: PayloadAction<Round[]>) => {
      state.rounds = action.payload
    },
    // Bookkeeping of self-reporting (devices, reports, messages); it never ends the undo history.
    selfReportUpdated: (state, action: PayloadAction<SelfReportState>) => {
      state.selfReport = action.payload
    },
    // The organiser locked, unlocked or discarded. Unlike bookkeeping this is an edit of its own,
    // so it ends the undo history: no earlier step may bring the old lock or report back.
    reportOverridden: (state, action: PayloadAction<SelfReportState>) => {
      state.selfReport = action.payload
    },
  },
})

export const {
  snapshotHydrated,
  snapshotImported,
  settingsSaved,
  participantDeleted,
  participantsUpdated,
  participantRenamed,
  participantWithdrawalToggled,
  participantsCheckedIn,
  participantsReordered,
  participantRatingChanged,
  teamsDrawn,
  participantMembersChanged,
  roundCreated,
  roundStarted,
  roundMatchesUpdated,
  roundSettingsChanged,
  roundDeleted,
  roundUnknownParticipantsFilled,
  roundRerolled,
  roundByeRerolled,
  roundPlayersSwapped,
  nextPhaseStarted,
  firstPhaseStarted,
  tournamentCleared,
  scheduledRoundStarted,
  predictedStartsUpdated,
  selfReportUpdated,
  reportOverridden,
} = tournamentSlice.actions

export const tournamentReducer = tournamentSlice.reducer
