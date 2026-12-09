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
          title: 'Notifications',
          text: [
            'The bell "Notifications" in the header of the organiser lists conflicts under "To handle"; they stay until you enter the result or discard the report. "News" lists confirmations, accepted corrections and overdue reports. "Go to match" jumps to the match. New notices also appear as popups; closing a popup does not handle a conflict.',
            'With a "Report time limit (minutes)" in the settings, a report or correction that the other side has not answered in time appears once under "News" as overdue, and the phone of that side shows a reminder. The time counts from when the entry arrived, also across a reload; an open organiser page checks it every few seconds (in a background window up to about a minute later).',
            'On the tournament computer you can choose "Turn on system notifications" in this window. They appear while no tournament tab is in the foreground.',
            'The phone shows a banner at the top when something waits for the player, counts it in the tab title and vibrates on many Android phones after the page was tapped once (not on iPhones). Phones get no system notifications because the connection is not encrypted, so keep the page open and visible.',
          ],
        },
        {
          title: 'Messages to players',
          text: [
            'While self-reporting is switched on, you can send a message to registered phones: with the envelope button of a participant in the table, with "Message" on the Registration page, or with the envelope button of a match, which offers both sides (with teams drawn per round, every player of the match). Pick a template or type up to 280 characters and press "Send". Without a registered phone nothing can be sent.',
            'The same window lists the sent messages: "Read", "Delivered", "Phone not connected" or, after the phone was revoked, "Not delivered". A phone without a connection gets the message when it reconnects. The tournament computer needs an open organiser page to note that a message arrived.',
            'The phone shows the message in a window; the player confirms it with "Read" or chooses "Later". While the player is typing, only a notice at the top appears. Messages are private: viewers and exported files never contain them, and the connection is not encrypted, so do not send secrets. The newest 200 messages are kept, and undo does not take a message back.',
          ],
        },
        {
          title: 'The organiser has the last word',
          text: [
            'A result you type in replaces the reports, also after both sides confirmed it. Every match on the Rounds page has a report button that shows its status (Reported, Corrected, Confirmed, Conflict or Locked). It opens the reported values and the history of who did what and when.',
            '"Lock" stops players from reporting a match until you choose "Unlock". "Discard report" removes what players sent; a lock of yours and an entered result stay. After a conflict, discard the report or enter the result yourself. These actions cannot be undone, and they end the undo history of earlier changes.',
            'In the settings you switch reporting on or off per tournament and can set a "Report time limit (minutes)". You can revoke a phone on the Registration page, and a player can unregister it on the phone.',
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
          title: 'Benachrichtigungen',
          text: [
            'Die Glocke „Benachrichtigungen“ in der Kopfzeile der Turnierleitung zeigt Konflikte unter „Zu klären“; sie bleiben, bis du das Ergebnis einträgst oder die Meldung verwirfst. „Neuigkeiten“ nennt Bestätigungen, angenommene Korrekturen und überfällige Meldungen. „Zur Begegnung“ springt zur Begegnung. Neue Hinweise erscheinen auch als Einblendung; sie auszublenden klärt keinen Konflikt.',
            'Mit einem „Zeitlimit für Meldungen (Minuten)“ in den Einstellungen erscheint eine Meldung oder Korrektur, die die Gegenseite nicht rechtzeitig beantwortet, einmal unter „Neuigkeiten“ als überfällig, und das Handy dieser Seite zeigt eine Erinnerung. Die Zeit zählt ab Eingang der Eingabe, auch über ein Neuladen hinweg; eine geöffnete Seite der Turnierleitung prüft sie alle paar Sekunden (in einem Fenster im Hintergrund bis zu etwa eine Minute später).',
            'Auf dem Turniercomputer kannst du in diesem Fenster „Systembenachrichtigungen einschalten“ wählen. Sie erscheinen, solange kein Tab des Turniers im Vordergrund ist.',
            'Das Handy zeigt oben einen Hinweis, wenn etwas auf den Spieler wartet, zählt ihn im Tab-Titel und vibriert auf vielen Android-Handys, nachdem die Seite einmal angetippt wurde (nicht auf iPhones). Handys bekommen keine Systembenachrichtigungen, weil die Verbindung nicht verschlüsselt ist; lass die Seite geöffnet und sichtbar.',
          ],
        },
        {
          title: 'Nachrichten an Spieler',
          text: [
            'Solange die Selbsteintragung eingeschaltet ist, kannst du registrierten Handys eine Nachricht schicken: mit dem Brief-Knopf einer Person in der Tabelle, mit „Nachricht“ auf der Seite Registrierung oder mit dem Brief-Knopf einer Begegnung, der beide Seiten anbietet (bei je Runde ausgelosten Teams alle Spieler der Begegnung). Wähle eine Vorlage oder schreibe bis zu 280 Zeichen und drücke „Senden“. Ohne registriertes Handy kann nichts gesendet werden.',
            'Dasselbe Fenster zeigt die gesendeten Nachrichten: „Gelesen“, „Zugestellt“, „Handy nicht verbunden“ oder, nachdem das Handy widerrufen wurde, „Nicht zugestellt“. Ein Handy ohne Verbindung bekommt die Nachricht beim Wiederverbinden. Damit die Ankunft vermerkt wird, muss die Seite der Turnierleitung geöffnet sein.',
            'Das Handy zeigt die Nachricht in einem Fenster; mit „Gelesen“ wird sie bestätigt, mit „Später“ bleibt sie offen. Während einer Eingabe erscheint nur ein Hinweis oben. Nachrichten sind privat: Zuschauer und exportierte Dateien enthalten sie nie, doch die Verbindung ist nicht verschlüsselt, schicke also keine Geheimnisse. Die neuesten 200 Nachrichten bleiben erhalten, und Rückgängig holt keine zurück.',
          ],
        },
        {
          title: 'Die Turnierleitung hat das letzte Wort',
          text: [
            'Ein von dir eingetragenes Ergebnis ersetzt die Meldungen, auch nachdem beide Seiten es bestätigt haben. Jede Begegnung auf der Seite Runden hat einen Meldeknopf, der den Stand zeigt (Gemeldet, Korrigiert, Bestätigt, Konflikt oder Gesperrt). Er öffnet die gemeldeten Werte und den Verlauf, wer wann was getan hat.',
            '„Sperren“ verhindert Meldungen zu einer Begegnung, bis du „Entsperren“ wählst. „Meldung verwerfen“ entfernt, was Spieler geschickt haben; deine Sperre und ein eingetragenes Ergebnis bleiben. Nach einem Konflikt verwirfst du die Meldung oder trägst das Ergebnis selbst ein. Diese Aktionen lassen sich nicht rückgängig machen und beenden den Rückgängig-Verlauf früherer Änderungen.',
            'In den Einstellungen schaltest du die Meldung je Turnier ein oder aus und kannst ein „Zeitlimit für Meldungen (Minuten)“ festlegen. Auf der Seite Registrierung kannst du ein Handy widerrufen, und Spieler können es am Handy selbst abmelden.',
          ],
        },
      ],
    },
  ],
}
