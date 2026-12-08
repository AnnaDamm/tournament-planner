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
