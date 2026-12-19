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
    expect(await status(signupId)).toEqual({ status: 'pending', awaitsApproval: false })

    expect((await answerAccepted(signupId)).status).toBe(200)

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
    // Another phone signs up afterwards; once its event arrived, an earlier one would have too.
    const marker = JSON.parse((await signUp({ clientId: 'd'.repeat(24) })).body)
    const inbox = await server.inboxStream()
    await waitFor(() => inbox.events().some((event) => event.data.signupId === marker.signupId))
    const signupIds = inbox.events().map((event) => event.data.signupId)
    expect(signupIds).not.toContain(signupId)
    inbox.close()
  })

  it('still pairs the phone when the answer comes just after the time ran out', async () => {
    let time = 1_000_000
    server = await startServer({ now: () => time })
    await openTournament()
    const { signupId } = JSON.parse((await signUp()).body)
    time += 60_000
    expect(await status(signupId)).toEqual({ status: 'refused', reason: 'timeout' })

    expect((await answerAccepted(signupId)).status).toBe(200)

    const late = await status(signupId)
    expect(late.status).toBe('registered')
    expect(late.registration).toMatchObject({ participantId: 'neu' })
  })

  it('lets the phone try again after a timeout and keeps the late answer apart', async () => {
    let time = 1_000_000
    server = await startServer({ now: () => time })
    await openTournament()
    const first = JSON.parse((await signUp({ requestId: 'same-request-xxxxxxxx' })).body)
    time += 60_000

    const second = JSON.parse((await signUp({ requestId: 'same-request-xxxxxxxx' })).body)

    expect(second.signupId).not.toBe(first.signupId)
    expect(await status(second.signupId)).toEqual({ status: 'pending', awaitsApproval: false })
  })

  it('ignores an answer to an unknown or an already answered sign-up', async () => {
    server = await startServer()
    await openTournament()
    const { signupId } = JSON.parse((await signUp()).body)

    expect((await answerAccepted('unknown-signup-id')).status).toBe(200)
    await answerAccepted(signupId, 'first')
    await answerAccepted(signupId, 'second')

    const done = await status(signupId)
    expect(done.registration.participantId).toBe('first')
  })

  it('limits the attempts of one address per minute, also the refused ones', async () => {
    server = await startServer()
    await openTournament()
    const answers = []
    for (let index = 0; index < 21; index += 1) {
      answers.push(await signUp({ name: ' ' }))
    }

    expect(
      answers.slice(0, 20).every((answer) => answer.status === 200 || answer.status === 400),
    ).toBe(true)
    expect(answers[20].status).toBe(429)
    expect(Number(answers[20].headers['retry-after'])).toBeGreaterThan(0)
  })

  it('limits the people of one address per tournament, whatever identifiers they use', async () => {
    server = await startServer()
    await openTournament()
    const answers = []
    for (let index = 0; index < 11; index += 1) {
      const phone = String(index).padStart(2, '0').repeat(12)
      answers.push(await signUp({ clientId: phone, name: `Name ${index}` }))
    }

    expect(answers.slice(0, 10).every((answer) => answer.status === 202)).toBe(true)
    expect(answers[10].status).toBe(429)
    expect(JSON.parse(answers[10].body).reason).toBe('address-limit')
  })

  it('tells the organiser how long the sign-up lasts, also when the event is sent again', async () => {
    server = await startServer()
    await openTournament()
    const first = await server.inboxStream()
    const { signupId } = JSON.parse((await signUp({ name: 'Anna' })).body)
    await waitFor(() => first.events().some((event) => event.data.signupId === signupId))

    const again = await server.inboxStream()
    await waitFor(() => again.events().some((event) => event.data.signupId === signupId))

    for (const stream of [first, again]) {
      const event = stream.events().find((item) => item.data.signupId === signupId)
      const remaining = Number(event?.data.expiresInMs)
      expect(remaining).toBeGreaterThan(30_000)
      expect(remaining).toBeLessThanOrEqual(45_000)
    }
  })

  it('drops invisible characters from names', async () => {
    server = await startServer()
    await openTournament()

    const hidden = await signUp({ name: '\u{200B}\u{202E}\u{FEFF}' })
    const inbox = await server.inboxStream()
    const { signupId } = JSON.parse((await signUp({ name: 'An\u{200B}na' })).body)
    await waitFor(() => inbox.events().some((event) => event.data.signupId === signupId))

    expect(JSON.parse(hidden.body).reason).toBe('empty-name')
    expect(inbox.events().find((event) => event.data.signupId === signupId)?.data.name).toBe('Anna')
    inbox.close()
  })

  it('asks for members of teams drawn once only after the draw', async () => {
    server = await startServer()
    await openTournament({ participantType: 'teams', teams: { mode: 'drawOnce', teamSize: 2 } })
    const before = JSON.parse((await server.player({ path: '/api/player/signup' })).body)

    await openTournament({
      participantType: 'teams',
      teams: { mode: 'drawOnce', teamSize: 2 },
      players: [{ id: 'team', members: [{ id: 'a' }, { id: 'b' }] }],
    })
    const after = JSON.parse((await server.player({ path: '/api/player/signup' })).body)

    expect(before.asksForTeams).toBe(false)
    expect(after.asksForTeams).toBe(true)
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

describe('sign-ups that the organiser confirms', () => {
  const runningRound = { number: 1, startedAt: '2026-01-01T10:00:00Z', matches: [] }

  it('tells the phone that a person decides, and keeps the sign-up for a long time', async () => {
    let time = 1_000_000
    server = await startServer({ now: () => time })
    await openTournament({ selfSignupApproval: true })
    const info = JSON.parse((await server.player({ path: '/api/player/signup' })).body)
    const { signupId } = JSON.parse((await signUp()).body)

    time += 10 * 60_000

    expect(info).toMatchObject({ status: 'open', needsApproval: true, hasStarted: false })
    expect(await status(signupId)).toEqual({ status: 'pending', awaitsApproval: true })
    expect((await answerAccepted(signupId)).status).toBe(200)
    expect((await status(signupId)).status).toBe('registered')
  })

  it('tells the phone when the organiser declines', async () => {
    server = await startServer()
    await openTournament({ selfSignupApproval: true })
    const { signupId } = JSON.parse((await signUp()).body)

    await server.master({
      method: 'POST',
      path: '/api/master/signups/answer',
      body: { signupId, accepted: false, reason: 'declined' },
    })

    expect(await status(signupId)).toEqual({ status: 'refused', reason: 'declined' })
  })

  it('takes late sign-ups after the start only when allowed, and always with approval', async () => {
    server = await startServer()
    await server.upload(tournament({ rounds: [runningRound] }))
    expect(JSON.parse((await signUp()).body).reason).toBe('started')

    await server.upload(tournament({ rounds: [runningRound], selfSignupAfterStart: true }))
    const info = JSON.parse((await server.player({ path: '/api/player/signup' })).body)
    const late = await signUp({ name: 'Spaet' })

    expect(info).toMatchObject({ status: 'open', needsApproval: true, hasStarted: true })
    expect(late.status).toBe(202)
    const { signupId } = JSON.parse(late.body)
    expect(await status(signupId)).toEqual({ status: 'pending', awaitsApproval: true })
  })

  it('does not ask for approval when it is off and the tournament has not started', async () => {
    server = await startServer()
    await openTournament({ selfSignupAfterStart: true })

    const info = JSON.parse((await server.player({ path: '/api/player/signup' })).body)

    expect(info).toMatchObject({ needsApproval: false, hasStarted: false })
  })

  it('forgets the event of the organiser when the sign-up is answered', async () => {
    server = await startServer()
    await openTournament({ selfSignupApproval: true })
    const { signupId } = JSON.parse((await signUp()).body)
    await answerAccepted(signupId)

    const inbox = await server.inboxStream()
    const marker = JSON.parse((await signUp({ clientId: 'd'.repeat(24) })).body)
    await waitFor(() => inbox.events().some((event) => event.data.signupId === marker.signupId))

    const signupIds = inbox.events().map((event) => event.data.signupId)
    expect(signupIds).not.toContain(signupId)
    inbox.close()
  })
})
