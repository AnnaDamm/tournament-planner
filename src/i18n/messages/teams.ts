// Messages of the teams feature. Keys are prefixed with "teams"; edit only this file for that feature.
export const teamsEn = {
  teamsTitle: 'Teams',
  teamsMode: 'How teams are formed',
  teamsModeFixed: 'Fixed teams',
  teamsModeDrawOnce: 'Draw teams once',
  teamsModeDrawEachRound: 'Draw new teams every round',
  teamsModeFixedHelp: 'You enter the teams and, if you like, their members.',
  teamsModeDrawOnceHelp:
    'You enter the people. The teams are drawn once, when you press "Draw teams" or start the first round, and stay the same.',
  teamsModeDrawEachRoundHelp:
    'You enter the people. Before every round new teams are drawn (repeated partners are avoided as far as possible) and paired randomly. The ranking is per person.',
  teamsDrawEachRoundNeedsSwiss:
    'New teams every round only work when all phases are Swiss. On saving, "Draw teams once" is used instead.',
  teamsDrawEachRoundUnavailable:
    'New teams every round are only available when all phases are Swiss.',
  teamsSize: 'People per team',
  teamsSizeHelp:
    'If the people do not divide evenly: with "Draw teams once" the leftover people form one smaller team; with new teams every round they sit out individually (as does one full team when the number of full teams is odd).',
  teamsSizeFixedHelp: 'How many member fields the members editor offers per team.',
  teamsMembersHeader: 'Members',
  teamsDraw: 'Draw teams',
  teamsDrawAgain: 'Draw again',
  teamsUndoDraw: 'Undo draw',
  teamsDrawLocked: 'Teams can only be changed until the first score is entered.',
  teamsAnnounceDrawn: '{count} teams drawn',
  teamsAnnounceUndone: 'Draw undone: the people are listed individually again',
  teamsEditMembers: 'Edit members',
  teamsMembersHint: 'Leave a field empty to skip it. The team name stays as it is.',
  teamsMemberLabel: 'Member {number}',
  teamsRemoveMember: 'Remove member',
  teamsAddMember: 'Add member',
  teamsResting: 'Sitting out',
  teamsDrawEachRoundStartedNeedsSwiss:
    'The tournament has started with new teams every round, so all phases must stay Swiss. Other phase modes are not saved.',
  teamsDissolveWarning:
    'Existing teams are dissolved into their members when you save; every member becomes a person who is ranked individually.',
  teamsDrawNeedsPeople: 'Enter at least 2 people first.',
} as const

export const teamsDe: { [Key in keyof typeof teamsEn]: string } = {
  teamsTitle: 'Teams',
  teamsMode: 'Wie Teams gebildet werden',
  teamsModeFixed: 'Feste Teams',
  teamsModeDrawOnce: 'Teams einmal auslosen',
  teamsModeDrawEachRound: 'Jede Runde neue Teams auslosen',
  teamsModeFixedHelp: 'Du trägst die Teams und auf Wunsch deren Mitglieder ein.',
  teamsModeDrawOnceHelp:
    'Du trägst die Personen ein. Die Teams werden einmal ausgelost, wenn du „Teams auslosen“ drückst oder die erste Runde startest, und bleiben gleich.',
  teamsModeDrawEachRoundHelp:
    'Du trägst die Personen ein. Vor jeder Runde werden neue Teams ausgelost (wiederholte Partner werden soweit möglich vermieden) und zufällig gepaart. Die Rangliste gilt pro Person.',
  teamsDrawEachRoundNeedsSwiss:
    'Neue Teams in jeder Runde funktionieren nur, wenn alle Phasen Schweizer System sind. Beim Speichern wird stattdessen „Teams einmal auslosen“ verwendet.',
  teamsDrawEachRoundUnavailable:
    'Neue Teams in jeder Runde sind nur verfügbar, wenn alle Phasen Schweizer System sind.',
  teamsSize: 'Personen pro Team',
  teamsSizeHelp:
    'Wenn die Personen nicht aufgehen: Bei „Teams einmal auslosen“ bilden die übrigen Personen ein kleineres Team; bei neuen Teams in jeder Runde setzen sie einzeln aus (ebenso ein volles Team, wenn die Zahl der vollen Teams ungerade ist).',
  teamsSizeFixedHelp: 'Wie viele Mitgliedsfelder der Mitglieder-Editor pro Team anbietet.',
  teamsMembersHeader: 'Mitglieder',
  teamsDraw: 'Teams auslosen',
  teamsDrawAgain: 'Neu auslosen',
  teamsUndoDraw: 'Auslosung rückgängig',
  teamsDrawLocked: 'Teams können nur geändert werden, bis das erste Ergebnis eingetragen ist.',
  teamsAnnounceDrawn: '{count} Teams ausgelost',
  teamsAnnounceUndone:
    'Auslosung rückgängig gemacht: die Personen stehen wieder einzeln in der Liste',
  teamsEditMembers: 'Mitglieder bearbeiten',
  teamsMembersHint: 'Leere Felder werden übersprungen. Der Teamname bleibt unverändert.',
  teamsMemberLabel: 'Mitglied {number}',
  teamsRemoveMember: 'Mitglied entfernen',
  teamsAddMember: 'Mitglied hinzufügen',
  teamsResting: 'Pausiert',
  teamsDrawEachRoundStartedNeedsSwiss:
    'Das Turnier wurde mit neuen Teams in jeder Runde gestartet, daher müssen alle Phasen Schweizer System bleiben. Andere Phasenmodi werden nicht gespeichert.',
  teamsDissolveWarning:
    'Bestehende Teams werden beim Speichern in ihre Mitglieder aufgelöst; jedes Mitglied wird als Person einzeln gewertet.',
  teamsDrawNeedsPeople: 'Trage zuerst mindestens 2 Personen ein.',
}
