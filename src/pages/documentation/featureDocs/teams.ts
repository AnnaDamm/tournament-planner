import type { DocPage } from '../content'

// Documentation pages of the teams feature; getDocs inserts them before the limitations page.
export const teamsDocs: { en: DocPage[]; de: DocPage[] } = {
  en: [
    {
      slug: 'teams',
      title: 'Teams',
      summary: 'Teams with several players: fixed, drawn once or drawn every round.',
      sections: [
        {
          title: 'Choose how teams are formed',
          text: [
            'Set the participant type to Teams in the settings. The Teams section then offers three modes and the number of people per team. The mode can be changed until the first round has started.',
          ],
          links: [{ label: 'Open Settings', to: '/settings' }],
        },
        {
          title: 'Fixed teams',
          text: [
            'You add the teams yourself. In the table, the members button of a team row opens an editor for the members (one name per field); the members are shown in a Members column.',
          ],
        },
        {
          title: 'Draw teams once',
          text: [
            'You add the people. "Draw teams" in the table (or starting the first round) forms random teams of the chosen size; each team is named after its members. "Draw again" and "Undo draw" are available until the first score is entered.',
          ],
        },
        {
          title: 'Draw new teams every round',
          text: [
            'You add the people; they are ranked individually. Before every round new teams are drawn so that partners repeat as late as possible, and the teams are paired randomly. A match shows the drawn teams ("Anna & Ben vs ..."); a win credits every member. This mode is only available when all phases are Swiss.',
          ],
        },
        {
          title: 'Leftover people',
          text: [
            'If the number of people does not divide by the team size, then with "Draw teams once" the leftover people form one smaller team. When new teams are drawn every round no team is ever undersized: the people who cannot fill a full team sit out individually, and if the number of full teams is odd one full team sits out as well. Those who sat out the fewest times are chosen first, so everybody sits out about equally often. People sitting out get the same credit as a bye (a win plus the bye credit of the scoring rules, counted once the next round has started) and appear as "Sitting out" in their history.',
          ],
        },
      ],
    },
  ],
  de: [
    {
      slug: 'teams',
      title: 'Teams',
      summary: 'Teams aus mehreren Personen: fest, einmal oder in jeder Runde ausgelost.',
      sections: [
        {
          title: 'Teambildung wählen',
          text: [
            'Stelle den Teilnehmendentyp in den Einstellungen auf Teams. Der Bereich Teams bietet dann drei Modi und die Personenzahl pro Team. Der Modus lässt sich ändern, bis die erste Runde gestartet ist.',
          ],
          links: [{ label: 'Einstellungen öffnen', to: '/settings' }],
        },
        {
          title: 'Feste Teams',
          text: [
            'Du legst die Teams selbst an. In der Tabelle öffnet der Mitglieder-Button einer Teamzeile einen Editor für die Mitglieder (ein Name pro Feld); die Mitglieder erscheinen in einer Spalte Mitglieder.',
          ],
        },
        {
          title: 'Teams einmal auslosen',
          text: [
            'Du trägst die Personen ein. „Teams auslosen“ in der Tabelle (oder der Start der ersten Runde) bildet zufällige Teams der gewählten Größe; jedes Team heißt nach seinen Mitgliedern. „Neu auslosen“ und „Auslosung rückgängig“ sind bis zum ersten Ergebnis möglich.',
          ],
        },
        {
          title: 'Jede Runde neue Teams auslosen',
          text: [
            'Du trägst die Personen ein; sie werden einzeln gewertet. Vor jeder Runde werden neue Teams gelost, sodass sich Partner möglichst spät wiederholen, und die Teams werden zufällig gepaart. Eine Begegnung zeigt die gelosten Teams („Anna & Ben gegen ...“); ein Sieg zählt für alle Mitglieder. Dieser Modus ist nur verfügbar, wenn alle Phasen Schweizer System sind.',
          ],
        },
        {
          title: 'Übrige Personen',
          text: [
            'Geht die Personenzahl nicht durch die Teamgröße auf, bilden die übrigen Personen bei „Teams einmal auslosen“ ein kleineres Team. Wenn in jeder Runde neue Teams gelost werden, gibt es nie ein zu kleines Team: Wer kein volles Team füllen kann, setzt einzeln aus, und ist die Zahl der vollen Teams ungerade, setzt zusätzlich ein volles Team aus. Wer bisher am seltensten ausgesetzt hat, kommt zuerst, sodass alle etwa gleich oft aussetzen. Wer aussetzt, erhält dieselbe Gutschrift wie bei einem Freilos (ein Sieg plus Freilos-Gutschrift der Wertungsregeln, gezählt sobald die nächste Runde gestartet ist) und steht in seinem Verlauf als „Pausiert“.',
          ],
        },
      ],
    },
  ],
}
