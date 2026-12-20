import { describe, expect, it } from 'vitest'
import { cleanName } from '../src/domain/cleanName'
import { readSignupRequest } from './serverSignupInput'

const ids = {
  tournamentId: 't1',
  clientId: 'client-0123456789abcdef',
  requestId: 'request-0123456789abcdef',
}

/** The name as the host cleans it; undefined when the host refuses the sign-up. */
const cleanedByHost = (name: string) => readSignupRequest({ ...ids, name }).request?.name

// The host cannot import the domain, so its copy of cleanName must be kept equal by a test.
describe('the names of the host and of the organiser are cleaned the same way', () => {
  it('for every character of the basic plane, inside a name', () => {
    const differences: string[] = []
    for (let code = 0; code < 0x10000; code += 1) {
      // Lone surrogates are not text; browsers never send them in JSON.
      if (code >= 0xd800 && code <= 0xdfff) {
        continue
      }
      const name = `a${String.fromCharCode(code)}b  c`
      if (cleanedByHost(name) !== cleanName(name)) {
        differences.push(code.toString(16))
      }
    }

    expect(differences).toEqual([])
  })

  it.each([
    ['  Anna   Bernd '],
    ['A\u{301}nna'],
    ['\u{C5}sa'],
    ['An\u{200B}na'],
    ['Team\n\tRot'],
    ['\u{1F600} Party'],
    ['\u{202E}evil'],
  ])('for %j', (name) => {
    expect(cleanedByHost(name)).toBe(cleanName(name))
  })

  it('refuses a name that is empty after cleaning, like the domain', () => {
    const invisible = '\u{200B} \u{2060}'
    expect(cleanName(invisible)).toBe('')
    expect(readSignupRequest({ ...ids, name: invisible }).refusal).toBe('empty-name')
  })
})
