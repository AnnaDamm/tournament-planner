import { describe, expect, it } from 'vitest'
import { cleanName } from './cleanName'

describe('cleaning a name', () => {
  it('trims and joins white space', () => {
    expect(cleanName('  Anna \n  Berg ')).toBe('Anna Berg')
  })

  it('drops zero-width and direction control characters', () => {
    expect(cleanName('An\u{200B}na\u{202E}\u{FEFF}')).toBe('Anna')
    expect(cleanName('\u{200B}\u{200E}')).toBe('')
  })

  it('writes equal-looking letters the same way', () => {
    expect(cleanName('Jose\u{301}')).toBe(cleanName('Jos\u{E9}'))
  })

  it('keeps the joiners that emoji and some scripts need', () => {
    const family = '\u{1F468}\u{200D}\u{1F469}'
    expect(cleanName(family)).toBe(family)
  })
})
