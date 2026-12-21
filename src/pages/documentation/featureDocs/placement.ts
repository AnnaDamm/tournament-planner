import type { DocPage } from '../types'

// Documentation pages of the placement feature; getDocs inserts them before the limitations page.
export const placementDocs: { en: DocPage[]; de: DocPage[] } = {
  en: [
    {
      slug: 'placement-bracket',
      title: 'Placement bracket',
      summary: 'Everybody keeps playing until every participant has an exact place.',
      sections: [
        {
          title: 'How it works',
          items: [
            'Open Rounds, choose Edit phases, add a phase (or change the mode of a phase), choose Placement bracket and save the phases.',
            'In every round all participants play. The winners of a match keep playing for the upper half of the places of that match, the losers for the lower half. With 16 participants round 1 decides between places 1 to 8 and 9 to 16, round 2 between 1 to 4, 5 to 8, 9 to 12 and 13 to 16, and so on until every place is exact.',
            'N participants need ceil(log2 N) rounds, for example 4 rounds for 9 to 16 participants. Every match is labelled with the places it decides, for example "M19 · 5–8".',
            'Seeding: by the order of the table (the best seed plays the weakest) or drawn randomly when the bracket is created. In every group the first entry meets the last one.',
          ],
          links: [{ label: 'Open Rounds', to: '/rounds' }],
        },
        {
          title: 'Odd numbers and byes',
          text: [
            'If a group of places has an odd number of participants (for example 12 participants: 6, then 3), the middle entry has no opponent. It gets a bye and keeps playing for the upper half, which is therefore the larger one (3 players: places 1 to 2 and place 3). A bye is not a match and counts nowhere. The bracket lists the byes per group of places, and the table narrows the places of that participant right away (with 5 participants the bye seed is placed 1 to 3).',
          ],
        },
        {
          title: 'Play and placements',
          items: [
            'Create the bracket in Rounds. All rounds exist from the start; sides that wait for an earlier match read for example "Winner of M3" or "Loser of M3".',
            'A match always needs a winner; draws and a fixed number of games are not available. The last three rounds can have their own number of games to win.',
            'The table shows the places that are still possible, for example 5 to 8 after a first loss in the semifinal group, and exact places 1 to N when everything is played.',
            'A result cannot be changed while a follow-up match already has scores.',
          ],
          links: [{ label: 'Open Table', to: '/table' }],
        },
      ],
    },
  ],
  de: [
    {
      slug: 'placement-bracket',
      title: 'Platzierungsturnier',
      summary: 'Alle spielen weiter, bis jede Person einen genauen Platz hat.',
      sections: [
        {
          title: 'So funktioniert es',
          items: [
            'Öffne die Runden, wähle „Phasen bearbeiten“, füge eine Phase hinzu (oder ändere den Modus einer Phase), wähle Platzierungsturnier und speichere die Phasen.',
            'In jeder Runde spielen alle. Die Sieger eines Spiels spielen weiter um die obere Hälfte der Plätze dieses Spiels, die Verlierer um die untere Hälfte. Bei 16 Teilnehmenden entscheidet Runde 1 zwischen den Plätzen 1 bis 8 und 9 bis 16, Runde 2 zwischen 1 bis 4, 5 bis 8, 9 bis 12 und 13 bis 16, und so weiter, bis jeder Platz genau feststeht.',
            'N Teilnehmende brauchen ceil(log2 N) Runden, zum Beispiel 4 Runden für 9 bis 16 Teilnehmende. Jedes Spiel nennt die Plätze, die es entscheidet, zum Beispiel „M19 · 5–8“.',
            'Setzung: nach Tabellenreihenfolge (Bester gegen Schwächsten) oder beim Erstellen zufällig gelost. In jeder Gruppe spielt der erste Eintrag gegen den letzten.',
          ],
          links: [{ label: 'Runden öffnen', to: '/rounds' }],
        },
        {
          title: 'Ungerade Zahlen und Freilose',
          text: [
            'Hat eine Platzgruppe eine ungerade Zahl von Teilnehmenden (zum Beispiel bei 12 Teilnehmenden: 6, dann 3), hat der mittlere Eintrag keinen Gegner. Er erhält ein Freilos und spielt weiter um die obere Hälfte, die deshalb die größere ist (3 Personen: Plätze 1 bis 2 und Platz 3). Ein Freilos ist kein Spiel und wird nirgends gezählt. Der Turnierbaum nennt die Freilose pro Platzgruppe, und die Tabelle grenzt die Plätze dieser Person sofort ein (bei 5 Teilnehmenden hat das Freilos Platz 1 bis 3).',
          ],
        },
        {
          title: 'Spielen und Platzierungen',
          items: [
            'Erstelle das Turnier unter Runden. Alle Runden existieren von Anfang an; Seiten, die auf ein früheres Spiel warten, zeigen zum Beispiel „Sieger von M3“ oder „Verlierer von M3“.',
            'Ein Spiel braucht immer einen Sieger; Unentschieden und eine feste Spielanzahl gibt es nicht. Die letzten drei Runden können eine eigene Anzahl zum Sieg nötiger Spiele haben.',
            'Die Tabelle zeigt die noch möglichen Plätze, zum Beispiel 5 bis 8, und am Ende die genauen Plätze 1 bis N.',
            'Ein Ergebnis kann nicht geändert werden, solange ein Folgespiel schon Ergebnisse hat.',
          ],
          links: [{ label: 'Tabelle öffnen', to: '/table' }],
        },
      ],
    },
  ],
}
