export type PrintKind = 'pairings' | 'sheets'

/** The view named by the "kind" query parameter; the pairing list unless sheets are asked for. */
export const parsePrintKind = (value: string | null): PrintKind =>
  value === 'sheets' ? 'sheets' : 'pairings'
