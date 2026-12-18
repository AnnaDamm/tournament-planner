import { afterEach, describe, expect, it } from 'vitest'
import { startServer, tournament, waitFor, type TestServer } from './serverHarness.test-support'

let server: TestServer

afterEach(async () => {
  await server.app.close()
})

const clientId = 'c'.repeat(24)
let counter = 0

const body = (extra: Record<string, unknown> = {}) => {
  counter += 1
  return {
    tournamentId: 't1',
    clientId,
    requestId: `request-number-${counter}-xxxx`,
    name: 'Neu',
    members: [],
    ...extra,
  }
}

const signUp = (extra: Record<string, unknown> = {}) =>
  server.player({ method: 'POST', path: '/api/player/signups', body: body(extra) })

const openTournament = (extra: Record<string, unknown> = {}) =>
  server.upload(tournament({ rounds: [], ...extra }))

const status = async (signupId: string) => {
  const answer = await server.player({ path: `/api/player/signups/${signupId}` })
  return JSON.parse(answer.body)
}

/** Answers as the organiser's browser does after adding the participant. */
const answerAccepted = (signupId: string, participantId = 'neu') =>
  server.master({
    method: 'POST',
    path: '/api/master/signups/answer',
    body: { signupId, accepted: true, participantId, participantName: 'Neu' },
  })

describe('signing up by QR code', () => {
  it('tells the organiser, and pairs the phone once the organiser answered', async () => {
    server = await startServer()
    await openTournament()
    const inbox = await server.inboxStream()

    const started = await signUp()
    const { signupId } = JSON.parse(started.body)

    expect(started.status).toBe(202)
    await waitFor(() => inbox.events().some((event) => event.event === 'signup'))
    const event = inbox.events().find((item) => item.event === 'signup')
    expect(event?.data).toMatchObject({ tournamentId: 't1', name: 'Neu', signupId })
    expect(await status(signupId)).toEqual({ status: 'pending' })

    expect((await answerAccepted(signupId)).status).toBe(204)

    const done = await status(signupId)
    expect(done.status).toBe('registered')
    expect(done.registration).toMatchObject({ tournamentId: 't1', participantId: 'neu' })
    await waitFor(() => inbox.events().some((item) => item.event === 'paired'))
    const credentials = done.registration
    const stream = await server.playerStream(credentials)
    await waitFor(() => stream.events().length > 0)
    stream.close()
    inbox.close()
  })

  it('answers the same request once', async () => {
    server = await startServer()
    await openTournament()
    const same = body()

    const first = JSON.parse(
      (await server.player({ method: 'POST', path: '/api/player/signups', body: same })).body,
    )
    const second = JSON.parse(
      (await server.player({ method: 'POST', path: '/api/player/signups', body: same })).body,
    )

    expect(second.signupId).toBe(first.signupId)
  })

  it('passes on a refusal of the organiser', async () => {
    server = await startServer()
    await openTournament()
    const { signupId } = JSON.parse((await signUp()).body)

    await server.master({
      method: 'POST',
      path: '/api/master/signups/answer',
      body: { signupId, accepted: false, reason: 'duplicate' },
    })

    expect(await status(signupId)).toEqual({ status: 'refused', reason: 'duplicate' })
  })

  it('refuses when the setting is off, after the start and for another tournament', async () => {
    server = await startServer()
    await openTournament({ selfSignupEnabled: false })
    expect(JSON.parse((await signUp()).body).reason).toBe('disabled')

    await server.upload(
      tournament({ rounds: [{ number: 1, startedAt: '2026-01-01T10:00:00Z', matches: [] }] }),
    )
    const started = await signUp()
    expect(started.status).toBe(409)
    expect(JSON.parse(started.body).reason).toBe('started')

    await openTournament()
    expect(JSON.parse((await signUp({ tournamentId: 'other' })).body).reason).toBe(
      'other-tournament',
    )
  })

  it('is on for a tournament that has no setting', async () => {
    server = await startServer()
    await openTournament()

    expect((await signUp()).status).toBe(202)
    const info = JSON.parse((await server.player({ path: '/api/player/signup' })).body)
    expect(info).toMatchObject({ tournamentId: 't1', status: 'open', asksForTeams: false })
  })

  it('refuses an empty or too long name and a damaged request', async () => {
    server = await startServer()
    await openTournament()

    expect(JSON.parse((await signUp({ name: '  ' })).body).reason).toBe('empty-name')
    expect(JSON.parse((await signUp({ name: 'x'.repeat(81) })).body).reason).toBe('name-too-long')
    expect((await signUp({ clientId: 'short' })).status).toBe(400)
  })

  it('lets one phone sign up three people and refuses the fourth', async () => {
    server = await startServer()
    await openTournament()

    for (const name of ['A', 'B', 'C']) {
      expect((await signUp({ name })).status).toBe(202)
    }
    const fourth = await signUp({ name: 'D' })

    expect(fourth.status).toBe(429)
    expect(JSON.parse(fourth.body).reason).toBe('device-limit')
    const other = await signUp({ name: 'E', clientId: 'd'.repeat(24) })
    expect(other.status).toBe(202)
  })

  it('tells the phone when nobody answered in time and takes the request back', async () => {
    let time = 1_000_000
    server = await startServer({ now: () => time })
    await openTournament()
    const { signupId } = JSON.parse((await signUp()).body)

    time += 60_000

    expect(await status(signupId)).toEqual({ status: 'refused', reason: 'timeout' })
    const inbox = await server.inboxStream()
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(inbox.events().filter((event) => event.event === 'signup')).toEqual([])
    inbox.close()
  })

  it('is only offered to phones, not on the organiser listener', async () => {
    server = await startServer()

    const answer = await server.master({
      method: 'POST',
      path: '/api/player/signups',
      body: body(),
    })

    expect(answer.status).toBe(404)
  })
})
