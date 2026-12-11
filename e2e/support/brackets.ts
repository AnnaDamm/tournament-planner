import type { Page } from 'puppeteer'

/** One side of a match in the bracket overview. */
export type BracketSide = {
  /** The participant, or where the side comes from ("Sieger von M1"). */
  name: string
  /** The games won, "kampflos" for a walkover, empty while there is no result. */
  score: string
  /** Marked as the winner of the match (screen readers hear "(Sieger)"). */
  winner: boolean
}

/** One match box of the bracket overview, for example M3 with both sides. */
export type BracketMatch = { label: string; sides: BracketSide[] }

/**
 * One list of match boxes: a round of a bracket ("Halbfinale"), or a group of places of a round
 * of the placement bracket ("Platzierungsrunde 2 Plätze 1–3"). The title is the accessible name of the list.
 */
export type BracketList = { title: string; matches: BracketMatch[] }

const winnerMark = '(Sieger)'

/**
 * Reads the bracket overview of the rounds page: the section headed `heading` ("Turnierbaum",
 * or "Platzierungsturnier" for a placement bracket). With several such sections (one per
 * phase) `index` chooses one. Every list of matches is named by its round (and its places), and
 * every match box lists its label and both sides.
 */
export const readBracket = (page: Page, heading = 'Turnierbaum', index = 0) =>
  page.$$eval(
    'main section[aria-labelledby]',
    (sections, wanted: string, position: number, mark: string): BracketList[] => {
      const textOf = (element: Element | null | undefined) =>
        (element?.textContent ?? '').replaceAll(/\s+/g, ' ').trim()
      const nameOf = (element: Element) =>
        (element.getAttribute('aria-labelledby') ?? '')
          .split(' ')
          .map((id) => textOf(document.getElementById(id)))
          .join(' ')
      const bracket = sections.filter((section) => nameOf(section) === wanted)[position]
      const readSide = (side: Element): { name: string; score: string; winner: boolean } => {
        const [name, score] = [...side.children]
        const scoreText = textOf(score)
        return {
          name: textOf(name),
          score: scoreText.replace(mark, '').trim(),
          winner: scoreText.includes(mark),
        }
      }
      const lists = [...(bracket?.querySelectorAll('ol[aria-labelledby]') ?? [])]
      return lists.map((list) => ({
        title: nameOf(list),
        matches: [...list.children].map((item) => {
          const [label, ...sides] = [...item.children]
          return { label: textOf(label), sides: sides.map(readSide) }
        }),
      }))
    },
    heading,
    index,
    winnerMark,
  )

/** A short text per match box, such as "M2: Anna 1 (Sieger) – Dieter 0", for compact checks. */
export const describeBracket = (lists: BracketList[]) =>
  lists.map((list) => ({
    title: list.title,
    matches: list.matches.map((match) => {
      const sides = match.sides.map((side) =>
        [side.name, side.score, side.winner ? winnerMark : ''].filter(Boolean).join(' '),
      )
      return `${match.label}: ${sides.join(' – ')}`
    }),
  }))
