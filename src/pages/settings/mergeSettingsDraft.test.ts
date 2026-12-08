import { describe, expect, it } from 'vitest'
import { lockSportToStored, mergeSettingsDraft } from './mergeSettingsDraft'
import { createDefaultSettingsParts } from '../../domain/defaults'
import type { TournamentSettings } from '../../domain/types'

const unlocked = { sportLocked: false }
const locked = { sportLocked: true }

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
  it('keeps an edited report time limit while the switch changes outside', () => {
    const stored = { ...baseline, reportOverdueMinutes: 15 }
    const draft = { ...stored, reportOverdueMinutes: undefined }
    const incoming = { ...stored, selfReportingEnabled: true }
    const result = mergeSettingsDraft(draft, stored, incoming, unlocked)
    expect(result.draft.reportOverdueMinutes).toBeUndefined()
    expect(result.draft.selfReportingEnabled).toBe(true)
  })

  it('takes the incoming settings when the draft is unmodified', () => {
    const incoming = { ...baseline, scheduledStart: '' }
    const result = mergeSettingsDraft({ ...baseline }, baseline, incoming, unlocked)
    expect(result.draft).toEqual(incoming)
    expect(result.keptUserEdits).toBe(false)
  })

  it('keeps edited fields and takes external changes for untouched fields', () => {
    const draft = { ...baseline, tournamentName: 'My cup' }
    const incoming = { ...baseline, scheduledStart: '2030-01-01T10:00' }
    const result = mergeSettingsDraft(draft, baseline, incoming, unlocked)
    expect(result.draft.tournamentName).toBe('My cup')
    expect(result.draft.scheduledStart).toBe('2030-01-01T10:00')
    expect(result.keptUserEdits).toBe(true)
  })

  it('prefers the draft when both sides changed the same field', () => {
    const draft = { ...baseline, tournamentName: 'Mine' }
    const incoming = { ...baseline, tournamentName: 'Theirs' }
    const result = mergeSettingsDraft(draft, baseline, incoming, unlocked)
    expect(result.draft.tournamentName).toBe('Mine')
  })

  it('treats a nested change as a change of the whole field', () => {
    const draft = {
      ...baseline,
      scoring: { ...baseline.scoring, matchPoints: { win: 7, draw: 1, loss: 0 } },
    }
    const incoming = { ...baseline, tournamentName: 'Renamed' }
    const result = mergeSettingsDraft(draft, baseline, incoming, unlocked)
    expect(result.draft.scoring.matchPoints.win).toBe(7)
    expect(result.draft.tournamentName).toBe('Renamed')
  })

  it('ignores a snapshot whose settings equal the baseline', () => {
    const draft = { ...baseline, tournamentName: 'My cup' }
    const incoming = structuredClone(baseline)
    const result = mergeSettingsDraft(draft, baseline, incoming, unlocked)
    expect(result.draft).toBe(draft)
    expect(result.keptUserEdits).toBe(false)
  })

  it('shows no notice after the own save', () => {
    const draft = { ...baseline, tournamentName: 'My cup' }
    const result = mergeSettingsDraft(draft, baseline, { ...draft }, unlocked)
    expect(result.keptUserEdits).toBe(false)
  })

  it('drops a sport edit once the stored sport is locked', () => {
    const draft = { ...baseline, scoring: { ...baseline.scoring, sport: 'darts' as const } }
    const incoming = { ...baseline, tournamentName: 'Renamed' }
    const result = mergeSettingsDraft(draft, baseline, incoming, locked)
    expect(result.draft.scoring).toEqual(incoming.scoring)
    expect(result.draft.tournamentName).toBe('Renamed')
    expect(result.keptUserEdits).toBe(true)
  })

  it('keeps a sport edit while the sport is unlocked', () => {
    const draft = { ...baseline, scoring: { ...baseline.scoring, sport: 'darts' as const } }
    const incoming = { ...baseline, tournamentName: 'Renamed' }
    const result = mergeSettingsDraft(draft, baseline, incoming, unlocked)
    expect(result.draft.scoring.sport).toBe('darts')
  })

  it('replaces an edited sport by the stored one when the lock appears without a settings change', () => {
    const draft = { ...baseline, scoring: { ...baseline.scoring, sport: 'darts' as const } }
    const result = lockSportToStored(draft, baseline, true)
    expect(result.scoring).toEqual(baseline.scoring)
    expect(lockSportToStored(draft, baseline, false)).toBe(draft)
    expect(lockSportToStored(baseline, baseline, true)).toBe(baseline)
  })
})
