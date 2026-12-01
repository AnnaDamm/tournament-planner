import type { DocPage } from '../content'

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
            'Choose Double elimination as the mode of a phase in Tournament settings. Seeding works as in single elimination, and the best seeds receive a bye if the number of participants is not a power of two.',
            'Whoever loses a winners bracket match drops into the losers bracket. A second loss eliminates a participant.',
            'The winners bracket champion meets the losers bracket champion in the grand final.',
            'With Play a grand final reset enabled (the default), a second grand final is played if the losers bracket champion wins the first one, because both have then lost once. Otherwise the reset is not played and stays marked as pending.',
            'Grand final and the finals of both brackets can have their own number of games to win. Matches always need a winner; draws are not available.',
          ],
          links: [{ label: 'Open Settings', to: '/settings' }],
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
            'Wähle in den Turniereinstellungen Doppel-K.-o.-System als Modus einer Phase. Die Setzung funktioniert wie im einfachen K.-o.-System; die besten Gesetzten erhalten ein Freilos, wenn die Teilnehmerzahl keine Zweierpotenz ist.',
            'Wer eine Begegnung im Gewinnerbaum verliert, wechselt in den Verliererbaum. Eine zweite Niederlage bedeutet das Ausscheiden.',
            'Der Sieger des Gewinnerbaums trifft im Großen Finale auf den Sieger des Verliererbaums.',
            'Ist Rückspiel im Großen Finale austragen aktiviert (Standard), wird ein zweites Großes Finale gespielt, wenn der Sieger des Verliererbaums das erste gewinnt, denn dann haben beide einmal verloren. Sonst entfällt das Rückspiel und bleibt als offen markiert.',
            'Das Große Finale und die Finals beider Bäume können eine eigene Anzahl zum Sieg nötiger Spiele haben. Begegnungen brauchen immer einen Sieger; Unentschieden gibt es nicht.',
          ],
          links: [{ label: 'Einstellungen öffnen', to: '/settings' }],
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
