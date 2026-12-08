// Messages of player self-reporting. Keys are prefixed with "registration" or "selfReporting".
export const selfReportEn = {
  selfReportingSetting: 'Players can report results',
  selfReportingSettingHelp:
    'Players register their phones and report the results of their own matches. Needs the local network server. This feature is still being built.',
  registrationNav: 'Registration',
  registrationTitle: 'Player registration',
  registrationIntro:
    'Show every player their own QR code. Scanning it ties their phone to them for this tournament. Entering results on the phone is still being built.',
  registrationDisabled:
    'Registration is switched off: the setting "Players can report results" is not active for this tournament.',
  registrationEnable: 'Switch on',
  registrationTeamsNotDrawn:
    'Draw the teams first: each drawn team registers one phone. Registrations made before the draw would be lost.',
  registrationTeamsHelp: 'Each team registers one phone; any member can use theirs.',
  registrationEmpty: 'There are no participants yet. Add them on the table page.',
  registrationCount: '{registered} of {total} registered',
  registrationListLabel: 'Participants and their registration status',
  registrationStatusNone: 'Not registered',
  registrationStatusRegistered: 'Registered since {time}',
  registrationStatusRevoked: 'Device revoked on {time}',
  registrationWithdrawn: 'Withdrawn',
  registrationShowCode: 'Show QR code',
  registrationShowCodeFor: 'Show QR code for {name}',
  registrationRevoke: 'Revoke',
  registrationRevokeFor: 'Revoke the phone of {name}',
  registrationNowRegistered: '{name} is now registered.',
  registrationNowRevoked: 'The phone of {name} was revoked.',
  registrationCodeTitle: 'QR code for {name}',
  registrationCodeHelp:
    'The code works once and only while this window is open. A new registration replaces the phone registered before.',
  registrationCodeLoading: 'Creating a code …',
  registrationCodeFailed:
    'No code could be created. Check that the local network server is running, then try again.',
  registrationCodeExpired: 'This code has expired. Create a new one.',
  registrationCodeExpires: 'Valid until {time} ({remaining} left)',
  registrationCodeUsed: 'The phone of {name} is registered. The code cannot be used again.',
  registrationQrAlt: 'QR code with the registration link for {name}',
  registrationNewCode: 'New code',
  registrationLink: 'Registration link',
  registrationCopy: 'Copy link',
  registrationCopied: 'Link copied.',
  registrationCopyFailed: 'Copying failed. Select the link and copy it yourself.',
} as const

export const selfReportDe: { [Key in keyof typeof selfReportEn]: string } = {
  selfReportingSetting: 'Spieler können Ergebnisse melden',
  selfReportingSettingHelp:
    'Spieler registrieren ihre Handys und melden die Ergebnisse ihrer eigenen Begegnungen. Benötigt den lokalen Netzwerkserver. Diese Funktion ist noch im Aufbau.',
  registrationNav: 'Registrierung',
  registrationTitle: 'Spieler-Registrierung',
  registrationIntro:
    'Zeige jedem Spieler seinen eigenen QR-Code. Das Scannen ordnet ihm sein Handy für dieses Turnier zu. Das Eintragen von Ergebnissen am Handy ist noch im Aufbau.',
  registrationDisabled:
    'Die Registrierung ist ausgeschaltet: Die Einstellung „Spieler können Ergebnisse melden“ ist für dieses Turnier nicht aktiv.',
  registrationEnable: 'Einschalten',
  registrationTeamsNotDrawn:
    'Lose zuerst die Teams aus: Jedes ausgeloste Team registriert ein Handy. Registrierungen vor der Auslosung gingen verloren.',
  registrationTeamsHelp: 'Jedes Team registriert ein Handy; jedes Mitglied kann seines nutzen.',
  registrationEmpty: 'Es gibt noch keine Teilnehmenden. Füge sie auf der Tabellenseite hinzu.',
  registrationCount: '{registered} von {total} registriert',
  registrationListLabel: 'Teilnehmende und ihr Registrierungsstatus',
  registrationStatusNone: 'Nicht registriert',
  registrationStatusRegistered: 'Registriert seit {time}',
  registrationStatusRevoked: 'Gerät widerrufen am {time}',
  registrationWithdrawn: 'Zurückgezogen',
  registrationShowCode: 'QR-Code zeigen',
  registrationShowCodeFor: 'QR-Code zeigen für {name}',
  registrationRevoke: 'Widerrufen',
  registrationRevokeFor: 'Widerrufen: Handy von {name}',
  registrationNowRegistered: '{name} ist jetzt registriert.',
  registrationNowRevoked: 'Das Handy von {name} wurde widerrufen.',
  registrationCodeTitle: 'QR-Code für {name}',
  registrationCodeHelp:
    'Der Code gilt einmal und nur, solange dieses Fenster geöffnet ist. Eine neue Registrierung ersetzt das zuvor registrierte Handy.',
  registrationCodeLoading: 'Code wird erzeugt …',
  registrationCodeFailed:
    'Es konnte kein Code erzeugt werden. Prüfe, ob der lokale Netzwerkserver läuft, und versuche es erneut.',
  registrationCodeExpired: 'Dieser Code ist abgelaufen. Erzeuge einen neuen.',
  registrationCodeExpires: 'Gültig bis {time} (noch {remaining})',
  registrationCodeUsed:
    'Das Handy von {name} ist registriert. Der Code kann nicht noch einmal benutzt werden.',
  registrationQrAlt: 'QR-Code mit dem Registrierungslink für {name}',
  registrationNewCode: 'Neuer Code',
  registrationLink: 'Registrierungslink',
  registrationCopy: 'Link kopieren',
  registrationCopied: 'Link kopiert.',
  registrationCopyFailed: 'Kopieren fehlgeschlagen. Markiere den Link und kopiere ihn selbst.',
}
