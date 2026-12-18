import type { DocPage } from '../types'

// Documentation page of player self-reporting; getDocs inserts it before the limitations page.
export const selfReportDocs: { en: DocPage[]; de: DocPage[] } = {
  en: [
    {
      slug: 'self-reporting',
      title: 'Players report results',
      summary:
        'Players register their phones by QR code, then enter and confirm the results of their own matches.',
      sections: [
        {
          title: 'Set it up',
          text: [
            'This needs the local network server (start it with the start script of the project, see the README); the live version in the browser alone cannot do this. Open the organiser page on the tournament computer, switch on "Players can report results" in the settings (off by default) and open the Registration page. The phones have to be in the same network.',
            'With a "Report time limit (minutes)" in the settings you set how long a report or correction may wait for an answer; enter 0 for no limit.',
            'You switch reporting on or off per tournament. While it is off, players cannot report or answer, nothing becomes overdue and the Registration page asks you to switch it on; existing reports stay as they are.',
          ],
        },
        {
          title: 'Register phones by QR code',
          text: [
            'The Registration page lists every player or team with its status. "Show QR code" shows a code and a link; scanning it registers the phone for this tournament. A code works once and only while it is shown, for 10 minutes at most; "New code" replaces it. Fixed teams and teams drawn once register one phone per team (draw the teams first; any member can use it). With teams drawn every round, every player registers.',
            'A new registration replaces the phone registered before; the old phone loses access at once. If a phone is lost or handed over, show a new code. With "Revoke" you remove a phone without a replacement.',
            '"Present QR codes" on the Registration page, or on the Rounds page while reporting is switched on, opens a full screen view for a projector or tablet. Choose a participant and press "Show QR code": the name and one large code appear. It never shows more than one code.',
            'After the scan the view confirms the registration. "Next unregistered" shows the next participant without a phone; with "Move on automatically after a scan" this happens by itself after a few seconds. "Close" or Escape returns to the page you came from.',
          ],
        },
        {
          title: 'Self sign-up by QR code',
          text: [
            'The Registration page shows one QR code and a link for the whole tournament, headed "Self sign-up" and apart from the one-time codes of single players. In the large view, "Show sign-up QR code" puts it on the screen. Players scan it, type their name (for fixed teams the team name and, if they like, the members, one per line) and press "Sign up". They appear in the table as checked in, and their phone is registered at once. If "Players can report results" is on, it shows its matches and can report results without a second scan; otherwise it only says that the sign-up worked and that reporting is switched off for this tournament. The self sign-up is independent of that setting.',
            'The rules are those of "Add players": names are trimmed, an empty name or a name that is taken (capital letters do not matter) is refused with a message on the phone, a name may have 80 characters and a team 20 members. Signing up only works before the first round has started and while a bracket or groups can still take participants; afterwards the phone says that sign-up is closed.',
            'The setting "Self sign-up by QR code" (in the settings, with the player reports) is on by default, also for earlier tournaments and imported backups. Switch it off if you want to add everybody yourself; then the page shows no code and the phones are told so. The organiser page has to be open, because it adds the people.',
            'Against misuse: each phone can sign up 3 people per tournament, but that limit only keeps things fair, because the phone chooses its own identifier and a determined person can get around it. The real limits are those of the host: at most 20 attempts per minute per network address, 120 per minute in total and 500 open sign-ups at a time. Everybody in the Wi-Fi who has the link can sign up; switch the setting off when you do not want that. Names that contain only invisible characters count as empty, and names that differ only by invisible characters count as the same. A phone that signs up again replaces its registration. Where teams are drawn, the drawing ends the registrations of the people who are replaced by teams, so sign up the teams afterwards or register their phones with their own codes.',
          ],
        },
        {
          title: 'Report and confirm on the phone',
          text: [
            'The page on the phone shows who it is registered as, the current and next match (opponent, court, start time) and the own past matches. The player enters the result according to the scoring rules of the sport, with the own side first. The entry is checked like yours, and nothing is sent before a second step to check it.',
            'The opponent confirms the result or corrects it. A confirmed result is entered into the tournament like a typed one. Without a connection the phone keeps the newest entry of a match and sends it again by itself; it gives it up when the match has changed meanwhile. If the organiser’s computer refuses an entry that the server had already taken (the entry was not valid, self-reporting was switched off meanwhile, the match was locked or already has a result, or the opponent’s report changed), the phone stops sending it and says why, and tells you to go to the organiser or to look at the current state and try again. The tournament computer needs an open organiser page to process reports, so keep it open.',
          ],
        },
        {
          title: 'One correction, then the organiser decides',
          text: [
            'A report can be corrected exactly once, by the opponent. The first player then accepts the correction, and it counts, or rejects it (sending different values instead counts as a rejection). A correction with the same values as the first report is no correction but a confirmation, and the result counts. A rejected correction locks the match for good: both players are asked to go to the organiser, and nothing is entered. A player who changes the own report before the opponent has answered does not use up the correction.',
          ],
        },
        {
          title: 'The organiser has the last word',
          text: [
            'A result you type in always replaces the reports, also after both sides confirmed it. Every match on the Rounds page has a report button that shows its status (Reported, Corrected, Confirmed, Conflict or Locked). It opens the reported values and the history of who did what and when.',
            '"Lock" stops players from reporting a match until you choose "Unlock". "Discard report" removes what players sent; a lock of yours and an entered result stay. A conflict is final, whether a correction was rejected or an agreed result could not be stored (for example because the format changed): it can be neither unlocked nor discarded, you have to check it and enter the result yourself (remove that result again and the conflict is back). Locking, unlocking and discarding cannot be undone, and they end the undo history of earlier changes.',
          ],
        },
        {
          title: 'Notifications',
          text: [
            'The bell "Notifications" in the header of the organiser lists conflicts under "To handle"; they stay until you enter the result. "News" lists confirmations, accepted corrections and overdue reports. "Go to match" jumps to the match. New notices also appear as popups; closing a popup does not handle a conflict.',
            'On the tournament computer you can choose "Turn on system notifications" in this window. They only work on the organiser page at localhost and appear while no tournament tab is in the foreground.',
            'The phone shows a banner at the top when something waits for the player, counts it in the tab title and vibrates on many Android phones after the page was tapped once (not on iPhones). Phones get no system notifications because the connection is not encrypted, so the page has to stay open and visible.',
          ],
        },
        {
          title: 'Time limit for answers',
          text: [
            'With a "Report time limit (minutes)", a report or correction that the other side has not answered in time appears once under "News" as overdue, and the phone of that side shows a reminder. The time counts from when the entry arrived, also across a reload; an open organiser page checks it every few seconds (in a background window up to about a minute later).',
          ],
        },
        {
          title: 'Messages to players',
          text: [
            'While reporting is switched on, you can send a message to registered phones: with the envelope button of a participant in the table, with "Message" on the Registration page, or with the envelope button of a match, which offers both sides (with teams drawn per round, every player of the match). Pick a template or type up to 280 characters and press "Send". Without a registered phone nothing can be sent.',
            'The same window lists the sent messages: "Read", "Delivered", "Phone not connected" or, after the phone was revoked, "Not delivered". A phone without a connection gets the message when it reconnects. The tournament computer needs an open organiser page to note that a message arrived.',
            'The phone shows the message in a window; the player confirms it with "Read" or chooses "Later". While the player is typing, only a notice at the top appears. The newest 200 messages are kept, and undo does not take a message back. The connection is not encrypted, so do not send secrets.',
          ],
        },
        {
          title: 'Privacy and unregistering',
          text: [
            'On the phone, the browser stores the registration (a device key, the tournament and player name) entries that were not sent yet, and which messages and alerts it has already shown in localStorage. On the tournament computer, the codes and the list of registered phones are only held in memory by the server and are rebuilt from the organiser page after a restart; the organiser page keeps the registrations (only a hash of the device key), the reports, their history and the messages with the tournament in its browser.',
            'Exported files and copies of a tournament contain no registered phones, no messages and no refusals; the reports and their history stay in them. Viewers never see registrations, reports, locks, the history or messages; they only get the public tournament data. Deleting a participant or all data, drawing teams (for the people who are replaced) and replacing the tournament by another file revoke the affected phones for good.',
            'A player unregisters on the phone with "Unregister this phone". If the tournament computer does not confirm, "Remove from this phone only" deletes the data on the phone, and the organiser can still revoke the phone on the Registration page. To register again, a new code is needed.',
          ],
        },
        {
          title: 'Requirements and limits',
          text: [
            'The connection between phones and the tournament computer is plain HTTP in the local network, not encrypted: use a password-protected network or your own hotspot. Codes and device keys could be read on an open network. A device key only works for the own matches of one tournament, and you can revoke it at any time.',
            'The organiser page has to be open to process reports and messages. Phones need a current browser: the page uses the method toSorted, which needs Chrome 110, Safari or iOS 16, or Firefox 115 or newer. A browser remembers one registration per tournament. There are no system notifications on phones, and none of this works without the local network server.',
          ],
        },
      ],
    },
  ],
  de: [
    {
      slug: 'self-reporting',
      title: 'Spieler melden Ergebnisse',
      summary:
        'Spieler registrieren ihr Handy per QR-Code, tragen dann die Ergebnisse ihrer Spiele ein und bestätigen sie.',
      sections: [
        {
          title: 'Einrichten',
          text: [
            'Dafür braucht es den lokalen Netzwerkserver (Start mit dem Start-Skript des Projekts, siehe README); die Live-Version allein im Browser kann das nicht. Öffne die Seite der Turnierleitung auf dem Turniercomputer, schalte in den Einstellungen „Spieler können Ergebnisse melden“ ein (standardmäßig aus) und öffne die Seite Registrierung. Die Handys müssen im selben Netz sein.',
            'Mit einem „Zeitlimit für Meldungen (Minuten)“ in den Einstellungen legst du fest, wie lange eine Meldung oder Korrektur auf eine Antwort warten darf; bei 0 gibt es kein Limit.',
            'Du schaltest die Meldung je Turnier ein oder aus. Solange sie aus ist, können Spieler weder melden noch antworten, nichts wird überfällig und die Seite Registrierung bittet dich, sie einzuschalten; vorhandene Meldungen bleiben, wie sie sind.',
          ],
        },
        {
          title: 'Handys per QR-Code registrieren',
          text: [
            'Die Seite Registrierung listet alle Spieler oder Teams mit ihrem Stand. „QR-Code zeigen“ zeigt einen Code und einen Link; das Scannen registriert das Handy für dieses Turnier. Ein Code gilt einmal und nur, solange er angezeigt wird, höchstens 10 Minuten; „Neuer Code“ ersetzt ihn. Feste Teams und einmal ausgeloste Teams registrieren je Team ein Handy (lose die Teams zuerst aus; jedes Mitglied kann es nutzen). Bei je Runde ausgelosten Teams registriert sich jeder Spieler.',
            'Eine neue Registrierung ersetzt das zuvor registrierte Handy; das alte verliert sofort den Zugriff. Ist ein Handy verloren oder weitergegeben, zeige einen neuen Code. Mit „Widerrufen“ entfernst du ein Handy ohne Ersatz.',
            '„QR-Codes präsentieren“ auf der Seite Registrierung, oder bei eingeschalteter Meldung auf der Seite Runden, öffnet eine Vollbildansicht für Beamer oder Tablet. Wähle Teilnehmende aus und drücke „QR-Code zeigen“: Name und ein großer Code erscheinen. Es ist nie mehr als ein Code zu sehen.',
            'Nach dem Scan bestätigt die Ansicht die Registrierung. „Nächste ohne Handy“ zeigt, wer als Nächstes noch kein Handy hat; mit „Nach dem Scan automatisch weiter“ geschieht das nach wenigen Sekunden von selbst. „Schließen“ oder Escape führt zurück zur vorherigen Seite.',
          ],
        },
        {
          title: 'Selbstanmeldung per QR-Code',
          text: [
            'Die Seite Registrierung zeigt einen QR-Code und einen Link für das ganze Turnier, unter der Überschrift „Selbstanmeldung“ und getrennt von den einmaligen Codes einzelner Spieler. In der großen Ansicht legt „Anmelde-QR-Code zeigen“ ihn auf den Bildschirm. Spieler scannen ihn, tippen ihren Namen (bei festen Teams den Teamnamen und, wenn sie möchten, die Mitglieder, eines pro Zeile) und drücken „Anmelden“. Sie stehen eingecheckt in der Tabelle, und ihr Handy ist sofort registriert. Ist „Spieler können Ergebnisse melden“ an, zeigt es die Spiele und kann ohne zweiten Scan Ergebnisse melden; sonst sagt es nur, dass die Anmeldung geklappt hat und die Ergebnismeldung für dieses Turnier ausgeschaltet ist. Die Selbstanmeldung ist von dieser Einstellung unabhängig.',
            'Es gelten die Regeln von „Spieler hinzufügen“: Namen werden gekürzt, ein leerer oder schon vergebener Name (Groß-/Kleinschreibung zählt nicht) wird mit einer Meldung am Handy abgelehnt, ein Name darf 80 Zeichen haben und ein Team 20 Mitglieder. Angemeldet wird nur vor dem Start der ersten Runde und solange ein Turnierbaum oder Gruppen noch Teilnehmende aufnehmen können; danach sagt das Handy, dass die Anmeldung geschlossen ist.',
            'Die Einstellung „Selbstanmeldung per QR“ (in den Einstellungen bei den Spieler-Meldungen) ist standardmäßig an, auch für frühere Turniere und eingespielte Sicherungen. Schalte sie aus, wenn du alle selbst eintragen willst; dann zeigt die Seite keinen Code, und die Handys erfahren es. Die Seite der Turnierleitung muss geöffnet sein, weil sie die Personen aufnimmt.',
            'Gegen Missbrauch: Jedes Handy kann pro Turnier 3 Personen anmelden, aber diese Grenze dient nur der Fairness, weil das Handy seine Kennung selbst wählt und sie sich mit Absicht umgehen lässt. Die echten Grenzen setzt der Server: höchstens 20 Versuche pro Minute je Netzwerkadresse, 120 pro Minute insgesamt und 500 offene Anmeldungen gleichzeitig. Wer im WLAN den Link hat, kann sich anmelden; schalte die Einstellung aus, wenn du das nicht willst. Namen aus nur unsichtbaren Zeichen gelten als leer, Namen, die sich nur durch unsichtbare Zeichen unterscheiden, als gleich. Meldet sich ein Handy erneut an, ersetzt das seine Registrierung. Wo Teams ausgelost werden, beendet die Auslosung die Registrierungen der Personen, die durch Teams ersetzt werden; melde die Teams danach an oder registriere ihre Handys mit eigenen Codes.',
          ],
        },
        {
          title: 'Am Handy melden und bestätigen',
          text: [
            'Die Seite am Handy zeigt, als wer es registriert ist, die aktuelle und die nächste Begegnung (Gegner, Platz, Startzeit) und die eigenen vergangenen Begegnungen. Der Spieler trägt das Ergebnis nach den Wertungsregeln der Sportart ein, die eigene Seite zuerst. Die Eingabe wird wie deine geprüft, und erst nach einem zweiten Schritt zur Kontrolle wird etwas gesendet.',
            'Die Gegenseite bestätigt das Ergebnis oder korrigiert es. Ein bestätigtes Ergebnis wird wie ein eingetipptes ins Turnier übernommen. Ohne Verbindung behält das Handy die neueste Eingabe einer Begegnung und sendet sie von selbst erneut; es gibt sie auf, wenn sich die Begegnung inzwischen geändert hat. Lehnt der Rechner der Turnierleitung eine Eingabe ab, die der Server schon angenommen hatte (die Eingabe war ungültig, die Selbsteintragung wurde inzwischen ausgeschaltet, die Begegnung wurde gesperrt oder hat schon ein Ergebnis, oder die Meldung der Gegenseite hat sich geändert), sendet das Handy sie nicht weiter, sagt dir den Grund und rät, zur Turnierleitung zu gehen oder den aktuellen Stand anzusehen und es erneut zu versuchen. Zum Verarbeiten der Meldungen muss die Seite der Turnierleitung geöffnet sein; lass sie offen.',
          ],
        },
        {
          title: 'Eine Korrektur, dann entscheidet die Turnierleitung',
          text: [
            'Eine Meldung kann genau einmal korrigiert werden, durch die Gegenseite. Der erste Spieler nimmt die Korrektur dann an, und sie gilt, oder lehnt sie ab (andere Werte zu senden zählt als Ablehnung). Eine Korrektur mit denselben Werten wie die erste Meldung ist keine Korrektur, sondern eine Bestätigung, und das Ergebnis gilt. Eine abgelehnte Korrektur sperrt die Begegnung endgültig: Beide werden gebeten, zur Turnierleitung zu gehen, und es wird nichts eingetragen. Wer die eigene Meldung ändert, bevor die Gegenseite geantwortet hat, verbraucht die Korrektur nicht.',
          ],
        },
        {
          title: 'Die Turnierleitung hat das letzte Wort',
          text: [
            'Ein von dir eingetragenes Ergebnis ersetzt die Meldungen immer, auch nachdem beide Seiten es bestätigt haben. Jede Begegnung auf der Seite Runden hat einen Meldeknopf, der den Stand zeigt (Gemeldet, Korrigiert, Bestätigt, Konflikt oder Gesperrt). Er öffnet die gemeldeten Werte und den Verlauf, wer wann was getan hat.',
            '„Sperren“ verhindert Meldungen zu einer Begegnung, bis du „Entsperren“ wählst. „Meldung verwerfen“ entfernt, was Spieler geschickt haben; deine Sperre und ein eingetragenes Ergebnis bleiben. Ein Konflikt ist endgültig, ob eine Korrektur abgelehnt wurde oder ein vereinbartes Ergebnis nicht gespeichert werden konnte (zum Beispiel weil sich das Format geändert hat): Er lässt sich weder entsperren noch verwerfen, du musst ihn prüfen und das Ergebnis selbst eintragen (entfernst du es wieder, ist der Konflikt zurück). Sperren, Entsperren und Verwerfen lassen sich nicht rückgängig machen und beenden den Rückgängig-Verlauf früherer Änderungen.',
          ],
        },
        {
          title: 'Benachrichtigungen',
          text: [
            'Die Glocke „Benachrichtigungen“ in der Kopfzeile der Turnierleitung zeigt Konflikte unter „Zu klären“; sie bleiben, bis du das Ergebnis einträgst. „Neuigkeiten“ nennt Bestätigungen, angenommene Korrekturen und überfällige Meldungen. „Zur Begegnung“ springt zur Begegnung. Neue Hinweise erscheinen auch als Einblendung; sie auszublenden klärt keinen Konflikt.',
            'Auf dem Turniercomputer kannst du in diesem Fenster „Systembenachrichtigungen einschalten“ wählen. Sie funktionieren nur auf der Seite der Turnierleitung unter localhost und erscheinen, solange kein Tab des Turniers im Vordergrund ist.',
            'Das Handy zeigt oben einen Hinweis, wenn etwas auf den Spieler wartet, zählt ihn im Tab-Titel und vibriert auf vielen Android-Handys, nachdem die Seite einmal angetippt wurde (nicht auf iPhones). Handys bekommen keine Systembenachrichtigungen, weil die Verbindung nicht verschlüsselt ist; die Seite muss geöffnet und sichtbar bleiben.',
          ],
        },
        {
          title: 'Zeitlimit für Antworten',
          text: [
            'Mit einem „Zeitlimit für Meldungen (Minuten)“ erscheint eine Meldung oder Korrektur, die die Gegenseite nicht rechtzeitig beantwortet, einmal unter „Neuigkeiten“ als überfällig, und das Handy dieser Seite zeigt eine Erinnerung. Die Zeit zählt ab Eingang der Eingabe, auch über ein Neuladen hinweg; eine geöffnete Seite der Turnierleitung prüft sie alle paar Sekunden (in einem Fenster im Hintergrund bis zu etwa eine Minute später).',
          ],
        },
        {
          title: 'Nachrichten an Spieler',
          text: [
            'Solange die Meldung eingeschaltet ist, kannst du registrierten Handys eine Nachricht schicken: mit dem Brief-Knopf einer Person in der Tabelle, mit „Nachricht“ auf der Seite Registrierung oder mit dem Brief-Knopf einer Begegnung, der beide Seiten anbietet (bei je Runde ausgelosten Teams alle Spieler der Begegnung). Wähle eine Vorlage oder schreibe bis zu 280 Zeichen und drücke „Senden“. Ohne registriertes Handy kann nichts gesendet werden.',
            'Dasselbe Fenster zeigt die gesendeten Nachrichten: „Gelesen“, „Zugestellt“, „Handy nicht verbunden“ oder, nachdem das Handy widerrufen wurde, „Nicht zugestellt“. Ein Handy ohne Verbindung bekommt die Nachricht beim Wiederverbinden. Damit die Ankunft vermerkt wird, muss die Seite der Turnierleitung geöffnet sein.',
            'Das Handy zeigt die Nachricht in einem Fenster; mit „Gelesen“ wird sie bestätigt, mit „Später“ bleibt sie offen. Während einer Eingabe erscheint nur ein Hinweis oben. Die neuesten 200 Nachrichten bleiben erhalten, und Rückgängig holt keine zurück. Die Verbindung ist nicht verschlüsselt, schicke also keine Geheimnisse.',
          ],
        },
        {
          title: 'Datenschutz und Abmelden',
          text: [
            'Am Handy speichert der Browser die Registrierung (einen Geräteschlüssel, Turnier und Spielername) noch nicht gesendete Eingaben und welche Nachrichten und Hinweise es schon gezeigt hat in localStorage. Auf dem Turniercomputer hält der Server die Codes und die Liste der registrierten Handys nur im Arbeitsspeicher und baut sie nach einem Neustart aus der Seite der Turnierleitung wieder auf; die Seite der Turnierleitung behält Registrierungen (nur einen Hash des Geräteschlüssels), Meldungen, deren Verlauf und die Nachrichten mit dem Turnier in ihrem Browser.',
            'Exportierte Dateien und Kopien eines Turniers enthalten keine registrierten Handys, keine Nachrichten und keine Ablehnungen; die Meldungen und ihr Verlauf bleiben darin. Zuschauer sehen nie Registrierungen, Meldungen, Sperren, den Verlauf oder Nachrichten; sie bekommen nur die öffentlichen Turnierdaten. Das Löschen von Teilnehmenden oder aller Daten, das Auslosen von Teams (für die ersetzten Personen) und das Ersetzen des Turniers durch eine andere Datei widerrufen die betroffenen Handys endgültig.',
            'Ein Spieler meldet sich am Handy mit „Dieses Handy abmelden“ ab. Bestätigt der Turniercomputer das nicht, löscht „Nur von diesem Handy entfernen“ die Daten am Handy, und die Turnierleitung kann das Handy weiterhin auf der Seite Registrierung widerrufen. Zum erneuten Registrieren braucht es einen neuen Code.',
          ],
        },
        {
          title: 'Voraussetzungen und Grenzen',
          text: [
            'Die Verbindung zwischen Handys und Turniercomputer läuft im lokalen Netz über einfaches HTTP und ist nicht verschlüsselt: Nutze ein passwortgeschütztes Netz oder einen eigenen Hotspot. In einem offenen Netz ließen sich Codes und Geräteschlüssel mitlesen. Ein Geräteschlüssel gilt nur für die eigenen Begegnungen eines Turniers, und du kannst ihn jederzeit widerrufen.',
            'Die Seite der Turnierleitung muss geöffnet sein, um Meldungen und Nachrichten zu verarbeiten. Handys brauchen einen aktuellen Browser: Die Seite nutzt die Methode toSorted, die ab Chrome 110, Safari oder iOS 16 und Firefox 115 vorhanden ist. Ein Browser merkt sich eine Registrierung je Turnier. Handys bekommen keine Systembenachrichtigungen, und ohne den lokalen Netzwerkserver funktioniert nichts davon.',
          ],
        },
      ],
    },
  ],
}
