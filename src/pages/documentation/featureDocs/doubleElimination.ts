import type { DocPage } from '../types'

// Documentation pages of the doubleElimination feature; getDocs inserts them before the limitations page.
export const doubleEliminationDocs: { en: DocPage[]; de: DocPage[] } = {
  en: [
    {
      slug: 'double-elimination',
      title: 'Double elimination',
      summary: 'Knock-out brackets where everybody is out only after a second loss.',
      sections: [
        {
          title: 'How it works',
          items: [
            'Choose Double elimination as the mode of a phase: open Rounds and choose Edit phases. Seeding works as in single elimination, and the best seeds receive a bye if the number of participants is not a power of two.',
            'Whoever loses a winners bracket match drops into the losers bracket. A second loss eliminates a participant.',
            'The winners bracket champion meets the losers bracket champion in the grand final.',
            'With Play a grand final reset enabled (the default), a second grand final is played if the losers bracket champion wins the first one, because both have then lost once. If the winners bracket champion wins the grand final, the reset is not played and is marked as not needed. With the option switched off, the grand final alone decides.',
            'Grand final and the finals of both brackets can have their own number of games to win. Matches always need a winner; draws are not available.',
          ],
          links: [{ label: 'Open Rounds', to: '/rounds' }],
        },
        {
          title: 'Play the bracket',
          items: [
            'Open Rounds and select Create bracket. The winners bracket, the losers bracket and the grand final are shown in separate groups; their rounds are interleaved in the round list.',
            'Sides that wait for an earlier match read for example "Winner of M3" or "Loser of M4" until that result is entered.',
            'The table shows the placements: 1 and 2 from the deciding final, 3 for the loser of the losers bracket final, then shared places such as 5 to 6.',
          ],
          links: [{ label: 'Open Rounds', to: '/rounds' }],
        },
      ],
    },
  ],
  de: [
    {
      slug: 'double-elimination',
      title: 'Doppel-K.-o.-System',
      summary: 'Turnierbäume, in denen man erst nach der zweiten Niederlage ausscheidet.',
      sections: [
        {
          title: 'So funktioniert es',
          items: [
            'Wähle Doppel-K.-o.-System als Modus einer Phase: Öffne die Runden und wähle „Phasen bearbeiten“. Die Setzung funktioniert wie im einfachen K.-o.-System; die besten Gesetzten erhalten ein Freilos, wenn die Teilnehmerzahl keine Zweierpotenz ist.',
            'Wer eine Begegnung im Gewinnerbaum verliert, wechselt in den Verliererbaum. Eine zweite Niederlage bedeutet das Ausscheiden.',
            'Der Sieger des Gewinnerbaums trifft im Großen Finale auf den Sieger des Verliererbaums.',
            'Ist Rückspiel im Großen Finale austragen aktiviert (Standard), wird ein zweites Großes Finale gespielt, wenn der Sieger des Verliererbaums das erste gewinnt, denn dann haben beide einmal verloren. Gewinnt der Sieger des Gewinnerbaums das Große Finale, entfällt das Rückspiel und wird als nicht nötig markiert. Ist die Option ausgeschaltet, entscheidet das Große Finale allein.',
            'Das Große Finale und die Finals beider Bäume können eine eigene Anzahl zum Sieg nötiger Spiele haben. Begegnungen brauchen immer einen Sieger; Unentschieden gibt es nicht.',
          ],
          links: [{ label: 'Runden öffnen', to: '/rounds' }],
        },
        {
          title: 'Den Turnierbaum spielen',
          items: [
            'Öffne Runden und wähle Turnierbaum erstellen. Gewinnerbaum, Verliererbaum und Großes Finale werden in getrennten Gruppen gezeigt; in der Rundenliste sind ihre Runden abwechselnd einsortiert.',
            'Seiten, die auf eine frühere Begegnung warten, heißen zum Beispiel "Sieger von M3" oder "Verlierer von M4", bis das Ergebnis eingetragen ist.',
            'Die Tabelle zeigt die Platzierungen: 1 und 2 aus dem entscheidenden Finale, 3 für den Verlierer des Verliererbaum-Finales, danach geteilte Plätze wie 5 bis 6.',
          ],
          links: [{ label: 'Runden öffnen', to: '/rounds' }],
        },
      ],
    },
  ],
}
