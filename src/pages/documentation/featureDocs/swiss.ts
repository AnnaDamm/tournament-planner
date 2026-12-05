import type { DocPage } from '../types'

// Documentation pages of the swiss feature; getDocs inserts them before the limitations page.
export const swissDocs: { en: DocPage[]; de: DocPage[] } = {
  en: [
    {
      slug: 'swiss-variants',
      title: 'Swiss variants',
      summary: 'Standard, accelerated and Danish pairing for Swiss phases.',
      sections: [
        {
          title: 'Choose a variant',
          text: [
            'Open Tournament settings, select the Swiss phase and choose the variant. The variant can be changed until the phase has started.',
          ],
          links: [{ label: 'Open Settings', to: '/settings' }],
        },
        {
          title: 'Planned rounds',
          text: [
            'The phase settings suggest ceil(log2 N) rounds for N participants; "Use suggestion" fills the field in. With a planned number the phase is complete after the last round: there is no further "Create round" button and the next phase or the end of the tournament follows as for other modes. The rounds, presenter and viewer show "Round x of y". Leave the field empty for an open-ended phase as before.',
            'The number can be raised later, even after the phase started, but not set below the rounds that exist. Once a later phase has started, the number is fixed. In accelerated phases only the first planned rounds are accelerated, even when more accelerated rounds are set. The rounds are numbered within the phase for "Round x of y", so a Swiss phase after another phase starts at round 1 again.',
          ],
        },
        {
          title: 'Standard',
          text: ['Participants are paired by their ranking and rematches are avoided.'],
        },
        {
          title: 'Accelerated (Baker)',
          text: [
            'In the first rounds (default: 2) the upper half of the seeding, that is the participant order of the phase, receives one virtual win. The virtual win is used for the pairing only and never appears in the table. This pairs strong against strong earlier and sorts the field faster.',
          ],
        },
        {
          title: 'Danish',
          text: [
            'The ranking is paired from the top: 1 plays 2, 3 plays 4 and so on. Rematches are allowed. The bye goes to the lowest ranked participant who has not had one yet. Because this rule always gives the same result, "Recalculate bye" is not offered in Danish phases. In standard and accelerated phases the recalculated bye follows the pairing rules of the variant.',
          ],
        },
      ],
    },
  ],
  de: [
    {
      slug: 'swiss-variants',
      title: 'Schweizer-System-Varianten',
      summary: 'Standard, beschleunigte und dänische Paarung für Schweizer Phasen.',
      sections: [
        {
          title: 'Variante wählen',
          text: [
            'Öffne die Turniereinstellungen, wähle die Schweizer Phase und die Variante. Die Variante lässt sich ändern, bis die Phase gestartet wurde.',
          ],
          links: [{ label: 'Einstellungen öffnen', to: '/settings' }],
        },
        {
          title: 'Geplante Runden',
          text: [
            'Die Phaseneinstellungen schlagen für N Teilnehmende ⌈log₂ N⌉ Runden vor; „Vorschlag übernehmen“ trägt den Wert ein. Mit geplanter Rundenzahl ist die Phase nach der letzten Runde abgeschlossen: Es gibt keinen weiteren „Runde erstellen“-Button, und die nächste Phase beziehungsweise das Turnierende folgt wie bei den anderen Modi. Runden, Presenter und Zuschauer-Ansicht zeigen „Runde x von y“. Lass das Feld leer für eine offene Phase wie bisher.',
            'Die Zahl lässt sich später erhöhen, auch nachdem die Phase gestartet wurde, aber nicht unter die vorhandenen Runden senken. Sobald eine spätere Phase begonnen hat, ist die Zahl festgelegt. In beschleunigten Phasen werden nur die geplanten Runden beschleunigt, auch wenn mehr beschleunigte Runden eingestellt sind. Für „Runde x von y“ werden die Runden innerhalb der Phase gezählt, eine Schweizer Phase nach einer anderen Phase beginnt also wieder bei Runde 1.',
          ],
        },
        {
          title: 'Standard',
          text: ['Die Teilnehmenden werden nach Ranking gepaart, Wiederholungen werden vermieden.'],
        },
        {
          title: 'Beschleunigt (Baker)',
          text: [
            'In den ersten Runden (Standard: 2) erhält die obere Hälfte der Setzliste, also der Teilnehmerreihenfolge der Phase, einen virtuellen Sieg. Er zählt nur für die Paarung und erscheint nie in der Tabelle. So treffen Starke früher aufeinander und das Feld sortiert sich schneller.',
          ],
        },
        {
          title: 'Dänisch',
          text: [
            'Das Ranking wird von oben gepaart: 1 spielt gegen 2, 3 gegen 4 und so weiter. Wiederholungen sind erlaubt. Das Freilos geht an die am schlechtesten platzierte Person, die noch keines hatte. Da diese Regel immer dasselbe Ergebnis liefert, gibt es in dänischen Phasen kein „Bye neu berechnen“. In Standard- und beschleunigten Phasen folgt das neu berechnete Freilos den Paarungsregeln der Variante.',
          ],
        },
      ],
    },
  ],
}
