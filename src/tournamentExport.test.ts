import { describe, expect, it } from 'vitest'
import { fileSlug } from './tournamentExport'

describe('fileSlug', () => {
  it('writes lower case words separated by dashes', () => {
    expect(fileSlug('  Stadt Meisterschaft 2026!  ')).toBe('stadt-meisterschaft-2026')
  })

  it('writes German umlauts out instead of dropping them', () => {
    expect(fileSlug('Frühjahrs-Cup Größe')).toBe('fruehjahrs-cup-groesse')
    expect(fileSlug('ÄÖÜ')).toBe('aeoeue')
  })

  it('writes umlauts out that are typed as a letter and a combining mark', () => {
    const decomposed = 'Mu' + String.fromCodePoint(0x308) + 'ller'
    expect(fileSlug(decomposed)).toBe('mueller')
  })

  it('drops other accents', () => {
    expect(fileSlug('Café Zoë')).toBe('cafe-zoe')
  })

  it('falls back to "tournament" when nothing is left', () => {
    expect(fileSlug('???')).toBe('tournament')
    expect(fileSlug('   ')).toBe('tournament')
  })
})
