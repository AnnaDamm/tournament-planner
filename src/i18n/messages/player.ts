// Messages of the page on a player's phone. Keys are prefixed with "phone".
export const playerEn = {
  phoneTitle: 'Your phone',
  phonePairing: 'Registering this phone …',
  phoneRetry: 'Try again',
  phoneCodeRefused:
    'This code has already been used or has expired. Please get a new code from the organiser.',
  phoneCodeTooMany: 'Too many attempts. Wait a minute, then try again.',
  phoneCodeNotReady: 'The tournament computer is not ready yet. This phone tries again shortly.',
  phoneCodeOtherTournament:
    'This code belongs to a tournament that is not open at the moment. Please ask the organiser.',
  phoneCodeDisabled:
    'The organiser has switched self-reporting off. Ask the organiser, then try again.',
  phoneCodeUnreachable:
    'The tournament computer cannot be reached. Check that this phone is in the same Wi-Fi, then try again.',
  phoneNotStored:
    'This browser cannot remember the registration (for example in a private window). Keep this page open.',
  phoneEnded:
    'The registration of this phone for "{tournament}" has ended. Please get a new code from the organiser.',
  phoneUnregistered: 'The registration was removed from this phone.',
  phoneNotRegistered:
    'This phone is not registered. Ask the organiser for your QR code and scan it.',
  phoneRegisteredAs: 'Registered as',
  phoneTournament: 'Tournament',
  phoneConnecting: 'Connecting …',
  phoneConnected: 'Connected to the tournament',
  phoneUnknownDevice:
    'The tournament computer does not know this phone at the moment. Keep this page open; if this does not change, get a new code from the organiser.',
  phoneOtherTournament:
    'Another tournament is open at the moment. Your registration is kept and works again when yours is open.',
  phoneDisabled: 'The organiser has switched self-reporting off. Your registration is kept.',
  phoneNotReady: 'Waiting for the tournament computer. This phone tries again by itself.',
  phoneUnreachable:
    'No connection. Check that this phone is in the same Wi-Fi as the tournament computer.',
  phoneResultsComing: 'Entering your results here is coming soon.',
  phoneUnregister: 'Unregister this phone',
  phoneUnregisterTitle: 'Unregister this phone?',
  phoneUnregisterHelp: 'To register again you need a new code from the organiser.',
  phoneUnregisterFailed:
    'The tournament computer did not confirm it. Try again, or remove the registration from this phone only; the organiser then still lists it and can revoke it.',
  phoneForget: 'Remove from this phone only',
  phoneCrashed: 'Something went wrong. Reload this page.',
} as const

export const playerDe: { [Key in keyof typeof playerEn]: string } = {
  phoneTitle: 'Dein Handy',
  phonePairing: 'Dieses Handy wird registriert …',
  phoneRetry: 'Erneut versuchen',
  phoneCodeRefused:
    'Dieser Code wurde schon benutzt oder ist abgelaufen. Bitte hole bei der Turnierleitung einen neuen Code.',
  phoneCodeTooMany: 'Zu viele Versuche. Warte eine Minute und versuche es dann erneut.',
  phoneCodeNotReady:
    'Der Turniercomputer ist noch nicht bereit. Dieses Handy versucht es gleich noch einmal.',
  phoneCodeOtherTournament:
    'Dieser Code gehört zu einem Turnier, das gerade nicht geöffnet ist. Bitte frage die Turnierleitung.',
  phoneCodeDisabled:
    'Die Turnierleitung hat die Selbsteintragung ausgeschaltet. Frage nach und versuche es dann erneut.',
  phoneCodeUnreachable:
    'Der Turniercomputer ist nicht erreichbar. Prüfe, ob dieses Handy im selben WLAN ist, und versuche es erneut.',
  phoneNotStored:
    'Dieser Browser kann sich die Registrierung nicht merken (zum Beispiel in einem privaten Fenster). Lass diese Seite geöffnet.',
  phoneEnded:
    'Die Registrierung dieses Handys für „{tournament}“ wurde beendet. Bitte hole bei der Turnierleitung einen neuen Code.',
  phoneUnregistered: 'Die Registrierung wurde von diesem Handy entfernt.',
  phoneNotRegistered:
    'Dieses Handy ist nicht registriert. Frage die Turnierleitung nach deinem QR-Code und scanne ihn.',
  phoneRegisteredAs: 'Registriert als',
  phoneTournament: 'Turnier',
  phoneConnecting: 'Verbindung wird hergestellt …',
  phoneConnected: 'Mit dem Turnier verbunden',
  phoneUnknownDevice:
    'Der Turniercomputer kennt dieses Handy gerade nicht. Lass diese Seite geöffnet; ändert sich das nicht, hole bei der Turnierleitung einen neuen Code.',
  phoneOtherTournament:
    'Gerade ist ein anderes Turnier geöffnet. Deine Registrierung bleibt erhalten und gilt wieder, wenn deines geöffnet ist.',
  phoneDisabled:
    'Die Turnierleitung hat die Selbsteintragung ausgeschaltet. Deine Registrierung bleibt erhalten.',
  phoneNotReady: 'Warten auf den Turniercomputer. Dieses Handy versucht es von selbst erneut.',
  phoneUnreachable:
    'Keine Verbindung. Prüfe, ob dieses Handy im selben WLAN wie der Turniercomputer ist.',
  phoneResultsComing: 'Ergebnisse kannst du hier bald eintragen.',
  phoneUnregister: 'Dieses Handy abmelden',
  phoneUnregisterTitle: 'Dieses Handy abmelden?',
  phoneUnregisterHelp:
    'Für eine neue Registrierung brauchst du einen neuen Code von der Turnierleitung.',
  phoneUnregisterFailed:
    'Der Turniercomputer hat das nicht bestätigt. Versuche es erneut, oder entferne die Registrierung nur von diesem Handy; die Turnierleitung sieht sie dann noch und kann sie widerrufen.',
  phoneForget: 'Nur von diesem Handy entfernen',
  phoneCrashed: 'Etwas ist schiefgelaufen. Lade diese Seite neu.',
}
