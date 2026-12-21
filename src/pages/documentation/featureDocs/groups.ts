import type { DocPage } from '../types'

// Documentation pages of the groups feature; getDocs inserts them before the limitations page.
export const groupsDocs: { en: DocPage[]; de: DocPage[] } = {
  en: [
    {
      slug: 'group-phase',
      title: 'Group phase',
      summary: 'Round-robin groups with a table per group and the best of every group advancing.',
      sections: [
        {
          title: 'Set up a group phase',
          items: [
            'Open Rounds, choose Edit phases, add a phase (or change the mode of a phase), choose Group phase and save the phases.',
            'Choose the number of groups (at most half as many as participants), whether every pairing meets once or twice (home and away) and how participants are distributed: in a snake by table order (A, B, B, A, ...) or drawn randomly.',
            'Groups play with the match format, the scoring rules and the tie-breakers of the phase. Draws are possible when the sport and scoring allow them.',
          ],
          links: [{ label: 'Open Rounds', to: '/rounds' }],
        },
        {
          title: 'Play the groups',
          items: [
            'If the group phase is the first phase, open Rounds and select Create groups once all participants are registered. A later group phase is created by Start next phase.',
            'All rounds exist from the start. Every match shows its group; the groups play their rounds at the same time and share the courts.',
            'In a group with an odd number of participants, one participant is free in every round; the round shows who rests as "Rests (group A): name".',
            'If a participant withdraws during the group phase, the open matches of that participant (also in later rounds) are awarded to the opponents as walkovers ("w.o."), unless this is switched off in the settings; then they still have to be entered by hand. Undoing the withdrawal takes these walkovers back. The group table counts a walkover as a win with the minimum winning score.',
          ],
          links: [{ label: 'Open Rounds', to: '/rounds' }],
        },
        {
          title: 'Tables and advancing',
          items: [
            'The table of a group phase shows one table per group, ranked by table points and the configured tie-breakers.',
            'Choose "The best N of every group" as entry of the next phase. The group winners are seeded first, then the runners-up and so on, so that a bracket pairs the winner of group A with the runner-up of the last group. Members of the same group are kept apart in the first bracket round where possible. Optionally the best remaining participants also advance: first the best of the next places, compared by table points per match so that groups of different size are treated fairly.',
          ],
          links: [{ label: 'Open Table', to: '/table' }],
        },
      ],
    },
  ],
  de: [
    {
      slug: 'group-phase',
      title: 'Gruppenphase',
      summary:
        'Jeder-gegen-jeden-Gruppen mit einer Tabelle pro Gruppe und Weiterkommen der Besten.',
      sections: [
        {
          title: 'Gruppenphase einrichten',
          items: [
            'Öffne die Runden, wähle „Phasen bearbeiten“, füge eine Phase hinzu (oder ändere den Modus einer Phase), wähle Gruppenphase und speichere die Phasen.',
            'Wähle die Anzahl der Gruppen (höchstens halb so viele wie Teilnehmende), ob jede Paarung einmal oder zweimal (Hin- und Rückspiel) stattfindet und wie verteilt wird: als Schlange nach Tabellenreihenfolge (A, B, B, A, ...) oder zufällig gelost.',
            'Die Gruppen spielen mit dem Spielformat, den Wertungsregeln und den Tie-Breakern der Phase. Unentschieden sind möglich, wenn Sportart und Wertung sie erlauben.',
          ],
          links: [{ label: 'Runden öffnen', to: '/rounds' }],
        },
        {
          title: 'Die Gruppen spielen',
          items: [
            'Ist die Gruppenphase die erste Phase, öffne Runden und wähle Gruppen erstellen, sobald alle Teilnehmenden angemeldet sind. Eine spätere Gruppenphase entsteht durch Nächste Phase starten.',
            'Alle Runden existieren von Anfang an. Jede Begegnung zeigt ihre Gruppe; die Gruppen spielen ihre Runden gleichzeitig und teilen sich die Plätze.',
            'In einer Gruppe mit ungerader Teilnehmerzahl ist in jeder Runde eine Person spielfrei; die Runde zeigt sie als „Spielfrei (Gruppe A): Name“.',
            'Zieht sich jemand während der Gruppenphase zurück, werden ihre offenen Begegnungen (auch in späteren Runden) für die Gegner kampflos gewertet, sofern das nicht in den Einstellungen abgeschaltet ist; dann müssen sie weiterhin von Hand eingetragen werden. Das Rückgängigmachen des Rückzugs nimmt diese Wertungen zurück. Die Gruppentabelle zählt eine kampflose Wertung als Sieg mit dem Mindest-Siegergebnis.',
          ],
          links: [{ label: 'Runden öffnen', to: '/rounds' }],
        },
        {
          title: 'Tabellen und Weiterkommen',
          items: [
            'Die Tabelle einer Gruppenphase zeigt eine Tabelle pro Gruppe, geordnet nach Tabellenpunkten und den eingestellten Tie-Breakern.',
            'Wähle „Die besten N jeder Gruppe“ als Zugang der nächsten Phase. Zuerst werden die Gruppensieger gesetzt, dann die Zweiten usw., sodass ein Turnierbaum den Sieger der Gruppe A gegen den Zweiten der letzten Gruppe setzt. Mitglieder derselben Gruppe werden in der ersten Runde des Turnierbaums nach Möglichkeit getrennt. Optional kommen zusätzlich die besten Übrigen weiter: zuerst die Besten der nächsten Plätze, verglichen nach Tabellenpunkten pro Spiel, damit unterschiedlich große Gruppen fair behandelt werden.',
          ],
          links: [{ label: 'Tabelle öffnen', to: '/table' }],
        },
      ],
    },
  ],
}
