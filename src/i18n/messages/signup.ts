// Messages of the self sign-up by QR code. Keys of the phone page are prefixed with "phoneSignup".
export const signupEn = {
  selfSignupSetting: 'Self sign-up by QR code',
  selfSignupSettingHelp:
    'Players sign themselves up with one QR code for the whole tournament, before the first round starts or, if late sign-up is allowed, afterwards with your confirmation. Each phone can sign up 3 people.',
  selfSignupApprovalSetting: 'Confirm sign-ups',
  selfSignupApprovalSettingHelp:
    'Nobody is added before you accept. New sign-ups wait on the Registration page, and the phone says that it is waiting for confirmation.',
  selfSignupAfterStartSetting: 'Allow late sign-up after the start',
  selfSignupAfterStartSettingHelp:
    'People can sign up even after the first round has started, but always with your confirmation. A new person joins from the next round that is created; a bracket or groups that are already running stay closed.',
  signupPanelTitle: 'Self sign-up',
  signupPanelHelp:
    'One QR code for everybody: players scan it, type their name and are added to the table as checked in. Their phone is registered at once and can report results. This is not a registration code of one player.',
  signupApprovalNotice: 'Every sign-up waits for your confirmation on this page.',
  signupLateNotice:
    'The tournament is running. Late sign-ups wait for your confirmation and join from the next round that is created.',
  pendingSignupsTitle: 'Sign-ups waiting for confirmation ({count})',
  pendingSignupsHelp:
    'The phones wait until you decide. Who you accept is added to the table, and their phone is registered.',
  pendingSignupsNav: 'sign-ups waiting for confirmation',
  pendingSignupMembers: 'Members: {members}',
  pendingSignupAccept: 'Accept',
  pendingSignupAcceptFor: 'Accept: {name}',
  pendingSignupDecline: 'Decline',
  pendingSignupDeclineFor: 'Decline: {name}',
  pendingSignupAccepted: '{name} was added.',
  pendingSignupDeclined: 'The sign-up of {name} was declined.',
  pendingSignupLate:
    '{name} was added. The sign-up had already run out on the phone; it may still connect by itself, otherwise give them the registration code.',
  pendingSignupAlreadyAnswered:
    '{name} is in the table, but the server had already answered this sign-up, so the phone is not told. Remove the person if they should not take part.',
  pendingSignupPhoneGone:
    '{name} was added, but the phone is no longer waiting for the answer. Give them the registration code again if they want to follow the tournament.',
  pendingSignupNotAdded: '{name} could not be added: {reason}',
  pendingSignupReasonDuplicate: 'the name is already taken.',
  pendingSignupReasonClosed: 'the bracket or groups cannot take more participants.',
  pendingSignupReasonStarted: 'the tournament has started.',
  pendingSignupReasonDisabled: 'self sign-up is switched off.',
  pendingSignupReasonOther: 'the rules do not allow it.',
  signupLinkLabel: 'Sign-up link',
  signupQrAlt: 'QR code for signing up to {tournament}',
  signupDisabled: 'Self sign-up is switched off.',
  signupEnable: 'Switch on sign-up',
  signupStarted: 'Sign-up is closed because the tournament has started.',
  signupClosed: 'Sign-up is closed: the bracket or groups cannot take more participants.',
  signupLoading: 'Preparing the sign-up code …',
  registrationPresenterSignup: 'Show sign-up QR code',
  signupStageTitle: 'Sign up here',
  signupStageScan:
    'Scan the code with your phone, type your name and you are in. This code is for everybody.',
  phoneSignupTitle: 'Sign up for {tournament}',
  phoneSignupLoading: 'Looking for the tournament …',
  phoneSignupName: 'Your name',
  phoneSignupTeam: 'Team name',
  phoneSignupMembers: 'Team members (optional, one per line)',
  phoneSignupSubmit: 'Sign up',
  phoneSignupSending: 'Signing up …',
  phoneSignupWaitingButton: 'Waiting for confirmation …',
  phoneSignupNeedsApproval:
    'The organiser confirms every sign-up. You are in as soon as they have accepted.',
  phoneSignupNeedsApprovalLate:
    'The tournament has already started. You can still sign up: you join from the next round, as soon as the organiser has accepted.',
  phoneSignupWaiting:
    'Waiting for the organiser to confirm your sign-up. Please keep this page open; you do not have to do anything else.',
  phoneSignupDone: 'You are signed up as {name}. This phone is connected to the tournament.',
  phoneSignupDoneNoReports:
    'You are signed up as {name}. Reporting results is switched off for this tournament.',
  phoneSignupReplaces:
    'This phone is already registered as {name}. Signing up again replaces that.',
  phoneSignupFailEmptyName: 'Please type a name.',
  phoneSignupFailNameTooLong: 'A name may have at most 80 characters.',
  phoneSignupFailTooManyMembers: 'A team may have at most 20 members.',
  phoneSignupFailDuplicate:
    'This name is already taken. Please choose another one or ask the organiser.',
  phoneSignupFailStarted:
    'Sign-up is closed: the tournament has already started. Please ask the organiser.',
  phoneSignupFailClosed:
    'Sign-up is closed: no more participants can join. Please ask the organiser.',
  phoneSignupFailDisabled: 'Sign-up by QR code is switched off. Please ask the organiser.',
  phoneSignupFailOtherTournament:
    'This code belongs to a tournament that is not open at the moment. Please ask the organiser.',
  phoneSignupFailDeviceLimit:
    'This phone has already signed up 3 people. Please ask the organiser to add more.',
  phoneSignupFailAddressLimit:
    'Many people have already signed up from this network connection. Please ask the organiser to add you.',
  phoneSignupFailDeclined:
    'The organiser did not accept this sign-up. Please ask them if you are unsure why.',
  phoneSignupFailTimeout:
    'The organiser’s computer did not answer in time. Please try again in a moment.',
  phoneSignupFailBusy: 'Too many people are signing up right now. Please try again in a moment.',
  phoneSignupFailTooMany: 'Too many attempts. Wait a minute, then try again.',
  phoneSignupFailNotReady:
    'The tournament computer is not ready yet. Please try again in a moment.',
  phoneSignupFailUnreachable:
    'The tournament computer cannot be reached. Check that this phone is in the same Wi-Fi, then try again.',
}

export const signupDe = {
  selfSignupSetting: 'Selbstanmeldung per QR',
  selfSignupSettingHelp:
    'Spieler melden sich mit einem QR-Code für das ganze Turnier selbst an, vor dem Start der ersten Runde oder, wenn Nachmeldung erlaubt ist, auch danach mit deiner Bestätigung. Jedes Handy kann 3 Personen anmelden.',
  selfSignupApprovalSetting: 'Anmeldungen bestätigen',
  selfSignupApprovalSettingHelp:
    'Niemand wird aufgenommen, bevor du zugestimmt hast. Neue Anmeldungen warten auf der Seite Registrierung, und das Handy sagt, dass es auf die Bestätigung wartet.',
  selfSignupAfterStartSetting: 'Nachmeldung nach dem Start erlauben',
  selfSignupAfterStartSettingHelp:
    'Auch nach dem Start der ersten Runde können sich Leute anmelden, aber immer mit deiner Bestätigung. Wer neu dazukommt, spielt ab der nächsten erstellten Runde mit; ein Turnierbaum oder Gruppen, die schon laufen, bleiben geschlossen.',
  signupPanelTitle: 'Selbstanmeldung',
  signupPanelHelp:
    'Ein QR-Code für alle: Spieler scannen ihn, tippen ihren Namen und stehen eingecheckt in der Tabelle. Ihr Handy ist sofort registriert und kann Ergebnisse melden. Das ist kein Registrierungscode einzelner Spieler.',
  signupApprovalNotice: 'Jede Anmeldung wartet auf deine Bestätigung auf dieser Seite.',
  signupLateNotice:
    'Das Turnier läuft. Nachmeldungen warten auf deine Bestätigung und spielen ab der nächsten erstellten Runde mit.',
  pendingSignupsTitle: 'Anmeldungen warten auf Bestätigung ({count})',
  pendingSignupsHelp:
    'Die Handys warten, bis du entschieden hast. Wen du annimmst, kommt in die Tabelle, und sein Handy ist registriert.',
  pendingSignupsNav: 'Anmeldungen warten auf Bestätigung',
  pendingSignupMembers: 'Mitglieder: {members}',
  pendingSignupAccept: 'Annehmen',
  pendingSignupAcceptFor: 'Annehmen: {name}',
  pendingSignupDecline: 'Ablehnen',
  pendingSignupDeclineFor: 'Ablehnen: {name}',
  pendingSignupAccepted: '{name} wurde aufgenommen.',
  pendingSignupDeclined: 'Die Anmeldung von {name} wurde abgelehnt.',
  pendingSignupLate:
    '{name} wurde aufgenommen. Die Anmeldung war am Handy schon abgelaufen; es verbindet sich vielleicht noch von selbst, sonst gib den Anmeldecode weiter.',
  pendingSignupAlreadyAnswered:
    '{name} steht in der Tabelle, aber der Server hatte diese Anmeldung schon beantwortet, das Handy erfährt davon also nichts. Entferne die Person, wenn sie nicht mitspielen soll.',
  pendingSignupPhoneGone:
    '{name} wurde aufgenommen, aber das Handy wartet nicht mehr auf die Antwort. Gib den Anmeldecode bei Bedarf noch einmal weiter, damit die Person dem Turnier folgen kann.',
  pendingSignupNotAdded: '{name} konnte nicht aufgenommen werden: {reason}',
  pendingSignupReasonDuplicate: 'der Name ist schon vergeben.',
  pendingSignupReasonClosed: 'Turnierbaum oder Gruppen können keine Teilnehmenden mehr aufnehmen.',
  pendingSignupReasonStarted: 'das Turnier hat begonnen.',
  pendingSignupReasonDisabled: 'die Selbstanmeldung ist ausgeschaltet.',
  pendingSignupReasonOther: 'die Regeln erlauben es nicht.',
  signupLinkLabel: 'Anmeldelink',
  signupQrAlt: 'QR-Code zur Anmeldung bei {tournament}',
  signupDisabled: 'Die Selbstanmeldung ist ausgeschaltet.',
  signupEnable: 'Anmeldung einschalten',
  signupStarted: 'Die Anmeldung ist geschlossen, weil das Turnier begonnen hat.',
  signupClosed:
    'Die Anmeldung ist geschlossen: Turnierbaum oder Gruppen können keine Teilnehmenden mehr aufnehmen.',
  signupLoading: 'Anmeldecode wird vorbereitet …',
  registrationPresenterSignup: 'Anmelde-QR-Code zeigen',
  signupStageTitle: 'Hier anmelden',
  signupStageScan:
    'Code mit dem Handy scannen, Namen eintippen, fertig. Dieser Code gilt für alle.',
  phoneSignupTitle: 'Anmeldung für {tournament}',
  phoneSignupLoading: 'Turnier wird gesucht …',
  phoneSignupName: 'Dein Name',
  phoneSignupTeam: 'Teamname',
  phoneSignupMembers: 'Teammitglieder (optional, eines pro Zeile)',
  phoneSignupSubmit: 'Anmelden',
  phoneSignupSending: 'Anmeldung läuft …',
  phoneSignupWaitingButton: 'Warte auf Bestätigung …',
  phoneSignupNeedsApproval:
    'Die Turnierleitung bestätigt jede Anmeldung. Du bist dabei, sobald sie zugestimmt hat.',
  phoneSignupNeedsApprovalLate:
    'Das Turnier hat schon begonnen. Du kannst dich trotzdem anmelden: Du spielst ab der nächsten Runde mit, sobald die Turnierleitung zugestimmt hat.',
  phoneSignupWaiting:
    'Wir warten darauf, dass die Turnierleitung deine Anmeldung bestätigt. Bitte lass diese Seite offen; du musst nichts weiter tun.',
  phoneSignupDone: 'Du bist als {name} angemeldet. Dieses Handy ist mit dem Turnier verbunden.',
  phoneSignupDoneNoReports:
    'Du bist als {name} angemeldet. Die Ergebnismeldung ist für dieses Turnier ausgeschaltet.',
  phoneSignupReplaces:
    'Dieses Handy ist schon als {name} registriert. Eine neue Anmeldung ersetzt das.',
  phoneSignupFailEmptyName: 'Bitte gib einen Namen ein.',
  phoneSignupFailNameTooLong: 'Ein Name darf höchstens 80 Zeichen haben.',
  phoneSignupFailTooManyMembers: 'Ein Team darf höchstens 20 Mitglieder haben.',
  phoneSignupFailDuplicate:
    'Dieser Name ist schon vergeben. Bitte wähle einen anderen oder frage die Turnierleitung.',
  phoneSignupFailStarted:
    'Die Anmeldung ist geschlossen: Das Turnier hat schon begonnen. Bitte frage die Turnierleitung.',
  phoneSignupFailClosed:
    'Die Anmeldung ist geschlossen: Es können keine Teilnehmenden mehr dazukommen. Bitte frage die Turnierleitung.',
  phoneSignupFailDisabled:
    'Die Anmeldung per QR-Code ist ausgeschaltet. Bitte frage die Turnierleitung.',
  phoneSignupFailOtherTournament:
    'Dieser Code gehört zu einem Turnier, das gerade nicht geöffnet ist. Bitte frage die Turnierleitung.',
  phoneSignupFailDeviceLimit:
    'Mit diesem Handy wurden schon 3 Personen angemeldet. Bitte die Turnierleitung um weitere Anmeldungen bitten.',
  phoneSignupFailAddressLimit:
    'Von diesem Netzwerkanschluss haben sich schon viele Personen angemeldet. Bitte die Turnierleitung, dich einzutragen.',
  phoneSignupFailDeclined:
    'Die Turnierleitung hat diese Anmeldung nicht angenommen. Frag sie gern, wenn du nicht weißt, warum.',
  phoneSignupFailTimeout:
    'Der Rechner der Turnierleitung hat nicht rechtzeitig geantwortet. Bitte versuche es gleich noch einmal.',
  phoneSignupFailBusy:
    'Gerade melden sich sehr viele Leute an. Bitte versuche es gleich noch einmal.',
  phoneSignupFailTooMany: 'Zu viele Versuche. Warte eine Minute und versuche es dann erneut.',
  phoneSignupFailNotReady:
    'Der Turniercomputer ist noch nicht bereit. Bitte versuche es gleich noch einmal.',
  phoneSignupFailUnreachable:
    'Der Turniercomputer ist nicht erreichbar. Prüfe, ob dieses Handy im selben WLAN ist, und versuche es erneut.',
}
