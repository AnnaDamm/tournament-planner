import type { PlayerAction } from '../domain/selfReport/machineTypes'
import type { ReportEntry } from '../domain/types'
import type { SendProblem } from './playerApi'
import { createStoredList } from './storedList'

/** Something a player sent that the tournament does not show yet. */
export type Submission = {
  tournamentId: string
  participantId: string
  matchId: string
  submissionId: string
  kind: PlayerAction
  entry?: ReportEntry
  /** Who played whom on which side, as the player saw it. */
  pairing: string
  /** The state of the report the player answered. */
  basis: string
  /** Earlier submissions of this match that this one replaced. */
  replaces: string[]
  /** The host has taken it at least once. */
  isAccepted: boolean
  problem?: SendProblem
  failures: number
  nextTryAt: number
}

export const outboxStorageKey = 'tourny-player-submissions'

const textFields = [
  'tournamentId',
  'participantId',
  'matchId',
  'submissionId',
  'kind',
  'pairing',
  'basis',
] as const

const isSubmission = (value: unknown): value is Submission => {
  const candidate = value as Partial<Submission> | null
  const hasTexts = textFields.every((field) => typeof candidate?.[field] === 'string')
  return hasTexts && Array.isArray(candidate?.replaces)
}

const isSameMatch = (first: Submission, second: Submission) =>
  first.tournamentId === second.tournamentId &&
  first.participantId === second.participantId &&
  first.matchId === second.matchId

/** The unsent submissions of this browser, at most one per match. */
export const createReportOutbox = (getStorage: () => Storage) => {
  const { list, write } = createStoredList(getStorage, outboxStorageKey, isSubmission)
  return {
    list,
    put: (submission: Submission) => {
      const others = list().filter((item) => !isSameMatch(item, submission))
      write([...others, submission])
    },
    /** Changes a submission that has not been replaced or removed meanwhile. */
    update: (submissionId: string, changes: Partial<Submission>) => {
      const apply = (item: Submission) =>
        item.submissionId === submissionId ? { ...item, ...changes } : item
      write(list().map(apply))
    },
    remove: (submissionId: string) => {
      write(list().filter((item) => item.submissionId !== submissionId))
    },
    removeTournament: (tournamentId: string) => {
      write(list().filter((item) => item.tournamentId !== tournamentId))
    },
  }
}

export type ReportOutbox = ReturnType<typeof createReportOutbox>
