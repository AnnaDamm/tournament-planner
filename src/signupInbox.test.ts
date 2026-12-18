import { describe, expect, it } from 'vitest'
import type { SignupAnswer } from './domain/selfReport/signupAnswer'
import { applyInboxEvent } from './live/applyInboxEvent'
import { createTournamentStore } from './store'
import { createEmptyTournamentSnapshot } from './domain/snapshot'
import { reportSnapshot } from './test/reportMachine'
import { makePlayers } from './test/fixtures'

const openSnapshot = () => ({
  ...createEmptyTournamentSnapshot(),
  players: makePlayers(2).map(({ id, name }) => ({ id, name })),
})

const setup = (snapshot = openSnapshot()) => {
  const store = createTournamentStore(snapshot)
  const answers: SignupAnswer[] = []
  const send = (name: string, signupId: string) => {
    const data = {
      tournamentId: store.getState().tournament.id,
      participantId: '',
      deviceId: 'signup:phone',
      signupId,
      name,
      members: [],
    }
    const event = { event: 'signup', data: JSON.stringify(data) }
    return applyInboxEvent(store, event, (answer) => answers.push(answer))
  }
  return { store, answers, send }
}

describe('a sign-up from the inbox', () => {
  it('adds the participant, checked in, and answers with their id', () => {
    const { store, answers, send } = setup()

    expect(send(' Neu  Person ', 's1')).toBe(true)

    const added = store.getState().tournament.players.at(-1)
    expect(added).toMatchObject({ name: 'Neu Person', checkedIn: true })
    expect(answers).toEqual([
      { signupId: 's1', accepted: true, participantId: added?.id, participantName: 'Neu Person' },
    ])
  })

  it('refuses a second sign-up with the same name without adding it', () => {
    const { store, answers, send } = setup()
    send('Neu', 's1')
    const count = store.getState().tournament.players.length

    send('neu', 's2')

    expect(store.getState().tournament.players).toHaveLength(count)
    expect(answers[1]).toEqual({ signupId: 's2', accepted: false, reason: 'duplicate' })
  })

  it('refuses once the first round has started', () => {
    const { store, answers, send } = setup(reportSnapshot())
    const count = store.getState().tournament.players.length

    send('Neu', 's1')

    expect(store.getState().tournament.players).toHaveLength(count)
    expect(answers).toEqual([{ signupId: 's1', accepted: false, reason: 'started' }])
  })

  it('drops a damaged event without an answer', () => {
    const { store, answers } = setup()
    const event = {
      event: 'signup',
      data: JSON.stringify({
        tournamentId: store.getState().tournament.id,
        participantId: '',
        deviceId: 'd',
      }),
    }

    expect(applyInboxEvent(store, event, (answer) => answers.push(answer))).toBe(true)
    expect(answers).toEqual([])
  })
})
