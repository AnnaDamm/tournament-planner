import type { DeviceRegistration, SelfReportState } from '../domain/types'

export const makeDevice = (
  deviceId: string,
  extra: Partial<DeviceRegistration> = {},
): DeviceRegistration => ({
  deviceId,
  keyHash: 'ab'.repeat(32),
  pairedAt: '2026-01-01T10:00:00.000Z',
  ...extra,
})

export const makeSelfReport = (): SelfReportState => ({
  devices: { p1: [makeDevice('d1', { label: 'Firefox' })] },
  reports: {
    m10: {
      state: 'corrected',
      first: {
        side: 'a',
        by: 'p1',
        entry: { sets: [{ a: '21', b: '15' }] },
        at: '2026-01-01T10:30:00.000Z',
        submissionId: 's1',
      },
      correction: {
        side: 'b',
        by: 'p2',
        entry: { scoreA: '0', scoreB: '1', outcome: 'b' },
        at: '2026-01-01T10:31:00.000Z',
        submissionId: 's2',
      },
      locked: true,
    },
  },
  log: [
    {
      at: '2026-01-01T10:30:00.000Z',
      actor: { kind: 'player', id: 'p1' },
      action: 'report',
      matchId: 'm10',
    },
  ],
  messages: [{ id: 'n1', to: 'p1', text: 'Please come over', sentAt: '2026-01-01T10:32:00.000Z' }],
  revokedDeviceIds: [],
})
