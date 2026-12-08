import type { DocPage } from '../types'

// Documentation pages of the tieBreakers feature; getDocs inserts them before the limitations page.
export const tieBreakersDocs: { en: DocPage[]; de: DocPage[] } = {
  en: [
    {
      slug: 'tie-breakers',
      title: 'Tie-breakers',
      summary: 'How participants with equal match points are ranked, and how to configure it.',
      sections: [
        {
          title: 'How the ranking works',
          text: [
            'Participants are ranked by match points first. Participants with equal match points are separated by the tie-breakers in the configured order; if they are still equal, the name decides.',
            'The default list reproduces the ranking of earlier versions exactly: last loss, games won, games lost, points scored, points conceded. Existing tournaments therefore keep their order.',
            'The criteria that count games are named in the terms of the sport, for example sets for badminton, goals for football, maps for eSports, frames for snooker and legs for darts.',
          ],
        },
        {
          title: 'Configure the order',
          text: [
            'Open Tournament settings and use the Tie-breakers section. Add a tie-breaker, remove it, or move it up or down with the arrow buttons (they work with the keyboard; the new position is announced). Reset to default restores the original list. Changes apply with Save.',
            'Each phase can have its own list: enable "Own tie-breakers for this phase" in the phase card. Without it, the tournament list applies. Knockout and placement phases have no list of their own (the bracket decides there). Swiss pairing uses the ranking and therefore the configured tie-breakers. The table shows a column for every active Buchholz-based tie-breaker and for Sonneborn-Berger.',
          ],
        },
        {
          title: 'Available tie-breakers',
          items: [
            'Buchholz: the sum of the match points of all opponents. A bye counts as an opponent with 0 points; a rematch counts twice.',
            'Median Buchholz: the Buchholz without the strongest and the weakest opponent. With fewer than three opponents it equals the Buchholz.',
            "Opponents' performance: the average match-win percentage (match points divided by the points for all matches won) of all opponents. Each opponent counts with at least 33 %. Byes are ignored. Withdrawn participants are rated like everyone else as long as their matches count in the ranking being evaluated.",
            'Head-to-head: among exactly the participants that are still tied, the matches between them are counted like a small table by match points. The whole group is evaluated at once (not pair by pair), so the order is consistent even when three or more are tied. It is applied once: if the mini-table separates only some of them, the rest are not compared again among themselves (unlike the re-application in UEFA or FIFA rules); the next tie-breaker decides for them. Byes and matches against other participants are ignored; place it before the other criteria to use it as the first decider.',
            'Set, goal, map, frame or leg difference (depending on the sport): won minus lost. Point difference: points scored minus points conceded. Number of wins: matches won; a counted bye or walkover is a win. A counted bye also adds its bye credit to these differences.',
            'Sonneborn-Berger: the match points of all defeated opponents plus half of the match points of drawn opponents. A bye is a win against nobody and adds 0, as in the Buchholz.',
            'Rating: the stronger rating ranks higher, as set by "Rating direction" in the general settings (higher is better by default; lower is better for a German LK). Unrated participants rank last. Ratings are entered in the table edit mode or imported from CSV.',
            'Last loss, games won, games lost, points scored, points conceded: the criteria of the default ranking.',
          ],
        },
      ],
    },
  ],
  de: [
    {
      slug: 'tie-breakers',
      title: 'Tie-Breaker',
      summary:
        'Wie Teilnehmende mit gleichen Matchpunkten gereiht werden und wie man das einstellt.',
      sections: [
        {
          title: 'So funktioniert die Rangliste',
          text: [
            'Zuerst entscheiden die Matchpunkte. Bei gleichen Matchpunkten entscheiden die Tie-Breaker in der eingestellten Reihenfolge; bleibt es gleich, entscheidet der Name.',
            'Die Standardliste entspricht genau der Rangliste früherer Versionen: letzte Niederlage, gewonnene Sätze, verlorene Sätze, erzielte Punkte, kassierte Punkte. Bestehende Turniere behalten dadurch ihre Reihenfolge.',
            'Die Kriterien, die Spiele zählen, heißen wie in der Sportart, zum Beispiel Sätze beim Badminton, Tore beim Fußball, Maps im eSports, Frames beim Snooker und Legs beim Darts.',
          ],
        },
        {
          title: 'Reihenfolge einstellen',
          text: [
            'Öffne die Turniereinstellungen und nutze den Abschnitt Tie-Breaker. Füge einen Tie-Breaker hinzu, entferne ihn oder verschiebe ihn mit den Pfeil-Schaltflächen (auch per Tastatur bedienbar; die neue Position wird angesagt). Auf Standard zurücksetzen stellt die ursprüngliche Liste wieder her. Änderungen gelten nach Speichern.',
            'Jede Phase kann eine eigene Liste haben: Aktiviere „Eigene Tie-Breaker für diese Phase“ in der Phasenkarte. Ohne diese Option gilt die Liste des Turniers. Für K.-o.- und Platzierungsphasen gibt es keine eigene Liste, dort entscheidet der Spielbaum. Die Swiss-Paarung nutzt die Rangliste und damit die eingestellten Tie-Breaker. Die Tabelle zeigt für jeden aktiven Buchholz-Tie-Breaker und für Sonneborn-Berger eine Spalte.',
          ],
        },
        {
          title: 'Verfügbare Tie-Breaker',
          items: [
            'Buchholz: Summe der Matchpunkte aller Gegner. Ein Freilos zählt als Gegner mit 0 Punkten; eine Wiederbegegnung zählt doppelt.',
            'Median-Buchholz: Buchholz ohne den stärksten und den schwächsten Gegner. Bei weniger als drei Gegnern entspricht es dem Buchholz.',
            'Gegnerleistung: durchschnittliche Siegquote (Matchpunkte geteilt durch die Punkte für lauter Siege) aller Gegner. Jeder Gegner zählt mit mindestens 33 %. Freilose werden ignoriert. Zurückgezogene Teilnehmende werden wie alle anderen gewertet, solange ihre Begegnungen in der betrachteten Rangliste mitzählen.',
            'Direkter Vergleich: Unter genau den Teilnehmenden, die noch gleichauf liegen, zählen die Spiele untereinander wie eine kleine Tabelle nach Matchpunkten. Die ganze Gruppe wird auf einmal bewertet (nicht paarweise), damit die Reihenfolge auch bei drei oder mehr Gleichplatzierten stimmig bleibt. Er wird nur einmal angewendet: trennt die Mini-Tabelle nur einen Teil der Gruppe, werden die übrigen nicht erneut untereinander verglichen (anders als die erneute Anwendung nach UEFA- oder FIFA-Regeln); für sie entscheidet der nächste Tie-Breaker. Freilose und Spiele gegen andere Teilnehmende werden ignoriert; an erste Stelle gesetzt entscheidet er vor allen anderen Kriterien.',
            'Satz-, Tor-, Map-, Frame- oder Legdifferenz (je nach Sportart): gewonnene minus verlorene. Punktedifferenz: erzielte minus kassierte Punkte. Anzahl Siege: gewonnene Matches; ein gezähltes Freilos oder eine kampflose Wertung ist ein Sieg. Ein gezähltes Freilos addiert zudem seine Freilos-Gutschrift zu dieser Differenz und zur Punktedifferenz.',
            'Sonneborn-Berger: Matchpunkte aller besiegten Gegner plus die Hälfte der Matchpunkte der Gegner, gegen die unentschieden gespielt wurde. Ein Freilos ist ein Sieg gegen niemanden und zählt 0, wie beim Buchholz.',
            'Rating: Das stärkere Rating steht weiter oben, je nach „Rating-Richtung“ in den allgemeinen Einstellungen (standardmäßig ist höher besser; bei einer deutschen LK niedriger). Teilnehmende ohne Rating stehen zuletzt. Ratings trägst du im Bearbeitungsmodus der Tabelle ein oder importierst sie aus CSV.',
            'Letzte Niederlage, gewonnene Sätze, verlorene Sätze, erzielte Punkte, kassierte Punkte: die Kriterien der Standard-Rangliste.',
          ],
        },
      ],
    },
  ],
}
