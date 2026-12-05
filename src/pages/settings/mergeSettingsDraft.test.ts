import { describe, expect, it } from 'vitest'
import { mergeSettingsDraft } from './mergeSettingsDraft'
import { createDefaultSettingsParts } from '../../domain/defaults'
import type { TournamentSettings } from '../../domain/types'

const baseline: TournamentSettings = {
  tournamentName: 'Tourny',
  participantType: 'players',
  courtCount: 1,
  expectedDurationMinutes: 30,
  breakBetweenMatchesMinutes: 5,
  scheduledStart: '',
  ...createDefaultSettingsParts(),
}

describe('mergeSettingsDraft', () => {
  it('takes the incoming settings when the draft is unmodified', () => {
    const incoming = { ...baseline, scheduledStart: '' }
    const result = mergeSettingsDraft({ ...baseline }, baseline, incoming)
    expect(result.draft).toEqual(incoming)
    expect(result.keptUserEdits).toBe(false)
  })

  it('keeps edited fields and takes external changes for untouched fields', () => {
    const draft = { ...baseline, tournamentName: 'My cup' }
    const incoming = { ...baseline, scheduledStart: '2030-01-01T10:00' }
    const result = mergeSettingsDraft(draft, baseline, incoming)
    expect(result.draft.tournamentName).toBe('My cup')
    expect(result.draft.scheduledStart).toBe('2030-01-01T10:00')
    expect(result.keptUserEdits).toBe(true)
  })

  it('prefers the draft when both sides changed the same field', () => {
    const draft = { ...baseline, tournamentName: 'Mine' }
    const incoming = { ...baseline, tournamentName: 'Theirs' }
    const result = mergeSettingsDraft(draft, baseline, incoming)
    expect(result.draft.tournamentName).toBe('Mine')
  })

  it('treats a nested change as a change of the whole field', () => {
    const draft = {
      ...baseline,
      scoring: { ...baseline.scoring, matchPoints: { win: 7, draw: 1, loss: 0 } },
    }
    const incoming = { ...baseline, tournamentName: 'Renamed' }
    const result = mergeSettingsDraft(draft, baseline, incoming)
    expect(result.draft.scoring.matchPoints.win).toBe(7)
    expect(result.draft.tournamentName).toBe('Renamed')
  })
})
