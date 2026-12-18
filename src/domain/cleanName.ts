/**
 * Characters that show nothing but make two equal-looking names different: zero-width and
 * invisible operators, the soft hyphen, the byte order mark and the direction controls. The
 * joiners (U+200C, U+200D) stay, since some scripts and emoji need them.
 */
const invisibleCharacters =
  /[\u{AD}\u{180E}\u{200B}\u{200E}\u{200F}\u{202A}-\u{202E}\u{2060}-\u{2064}\u{2066}-\u{2069}\u{FEFF}]/gu

/**
 * Makes a name comparable: invisible characters are dropped, equal-looking letters are written
 * the same way (NFC), and line breaks and runs of spaces become a single space.
 */
export const cleanName = (value: string) =>
  value.replace(invisibleCharacters, '').normalize('NFC').replace(/\s+/g, ' ').trim()
