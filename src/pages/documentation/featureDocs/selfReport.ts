import type { DocPage } from '../types'

// Documentation pages of player self-reporting; getDocs inserts them before the limitations page.
export const selfReportDocs: { en: DocPage[]; de: DocPage[] } = {
  en: [
    {
      slug: 'self-reporting',
      title: 'Players report results',
      summary: 'Players enter and confirm the results of their own matches on their phones.',
      sections: [
        {
          title: 'Set it up',
          text: [
            'This needs the local network server. Switch on "Players can report results", open the Registration page and let every player scan their own QR code. The phones have to be in the same network.',
            'The connection is not encrypted. Use a password-protected network or your own hotspot.',
          ],
        },
        {
          title: 'Register on a projector or tablet',
          text: [
            '"Present QR codes" on the Registration page, or on the Rounds page while self-reporting is switched on, opens a full screen view. Choose a participant and press "Show QR code": the name and one large code appear. It never shows more than one code.',
            'After the scan the view confirms the registration. "Next unregistered" shows the next participant without a phone; with "Move on automatically after a scan" this happens by itself after a few seconds. "Close" or Escape returns to the page you came from.',
          ],
        },
        {
          title: 'Report and confirm',
          text: [
            'On the phone the player enters the result with the own side first, checks it and sends it. The opponent confirms or corrects it. A confirmed result is entered into the tournament.',
            'There is exactly one correction: the first player accepts or rejects it. After a rejection the match is locked and both players are asked to go to the organiser.',
            'The tournament computer needs an open organiser page to process reports. Keep the page on the phone open: without a connection it sends the entry again by itself.',
          ],
        },
        {
          title: 'The organiser has the last word',
          text: [
            'A result you type in replaces the reports. You can revoke a phone on the Registration page, and a player can unregister it on the phone.',
          ],
        },
      ],
    },
  ],
  de: [
    {
      slug: 'self-reporting',
      title: 'Spieler melden Ergebnisse',
      summary: 'Spieler tragen die Ergebnisse ihrer Spiele am Handy ein und bestätigen sie.',
      sections: [
        {
          title: 'Einrichten',
          text: [
            'Dafür braucht es den lokalen Netzwerkserver. Schalte „Spieler können Ergebnisse melden“ ein, öffne die Seite Registrierung und lass alle ihren eigenen QR-Code scannen. Die Handys müssen im selben Netz sein.',
            'Die Verbindung ist nicht verschlüsselt. Nutze ein passwortgeschütztes Netz oder einen eigenen Hotspot.',
          ],
        },
        {
          title: 'Am Beamer oder Tablet registrieren',
          text: [
            '„QR-Codes präsentieren“ auf der Seite Registrierung, oder bei eingeschalteter Selbsteintragung auf der Seite Runden, öffnet eine Vollbildansicht. Wähle Teilnehmende aus und drücke „QR-Code zeigen“: Name und ein großer Code erscheinen. Es ist nie mehr als ein Code zu sehen.',
            'Nach dem Scan bestätigt die Ansicht die Registrierung. „Nächste ohne Handy“ zeigt, wer als Nächstes noch kein Handy hat; mit „Nach dem Scan automatisch weiter“ geschieht das nach wenigen Sekunden von selbst. „Schließen“ oder Escape führt zurück zur vorherigen Seite.',
          ],
        },
        {
          title: 'Melden und bestätigen',
          text: [
            'Am Handy trägt der Spieler das Ergebnis mit der eigenen Seite zuerst ein, prüft es und sendet es. Die Gegenseite bestätigt oder korrigiert es. Ein bestätigtes Ergebnis wird ins Turnier übernommen.',
            'Es gibt genau eine Korrektur: Der erste Spieler nimmt sie an oder lehnt sie ab. Nach einer Ablehnung ist das Spiel gesperrt, und beide werden gebeten, zur Turnierleitung zu gehen.',
            'Zum Verarbeiten der Meldungen muss die Seite der Turnierleitung geöffnet sein. Lass die Seite am Handy geöffnet: Ohne Verbindung sendet sie die Eingabe von selbst erneut.',
          ],
        },
        {
          title: 'Die Turnierleitung hat das letzte Wort',
          text: [
            'Ein von dir eingetragenes Ergebnis ersetzt die Meldungen. Auf der Seite Registrierung kannst du ein Handy widerrufen, und Spieler können es am Handy selbst abmelden.',
          ],
        },
      ],
    },
  ],
}
