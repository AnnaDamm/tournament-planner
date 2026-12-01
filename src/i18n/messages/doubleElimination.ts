// Messages of the doubleElimination feature. Keys are prefixed with "doubleElimination"; edit only this file for that feature.
export const doubleEliminationEn = {
  doubleEliminationMode: 'Double elimination',
  doubleEliminationWinnersRound: 'Winners bracket, round {round}',
  doubleEliminationWinnersFinal: 'Winners bracket final',
  doubleEliminationLosersRound: 'Losers bracket, round {round}',
  doubleEliminationLosersFinal: 'Losers bracket final',
  doubleEliminationGrandFinal: 'Grand final',
  doubleEliminationGrandFinalReset: 'Grand final reset',
  doubleEliminationWinnersBracket: 'Winners bracket',
  doubleEliminationLosersBracket: 'Losers bracket',
  doubleEliminationFinals: 'Grand final',
  doubleEliminationResetPending:
    'The reset match is only played if the winner of the losers bracket wins the grand final.',
  doubleEliminationBracketFinals: 'Winners and losers bracket final',
  doubleEliminationReset: 'Play a grand final reset',
  doubleEliminationResetHelp:
    'The winner of the winners bracket has not lost yet. If the winner of the losers bracket beats them in the grand final, a second grand final decides the tournament.',
} as const

export const doubleEliminationDe: { [Key in keyof typeof doubleEliminationEn]: string } = {
  doubleEliminationMode: 'Doppel-K.-o.-System',
  doubleEliminationWinnersRound: 'Gewinnerbaum, Runde {round}',
  doubleEliminationWinnersFinal: 'Finale des Gewinnerbaums',
  doubleEliminationLosersRound: 'Verliererbaum, Runde {round}',
  doubleEliminationLosersFinal: 'Finale des Verliererbaums',
  doubleEliminationGrandFinal: 'Großes Finale',
  doubleEliminationGrandFinalReset: 'Großes Finale, Rückspiel',
  doubleEliminationWinnersBracket: 'Gewinnerbaum',
  doubleEliminationLosersBracket: 'Verliererbaum',
  doubleEliminationFinals: 'Großes Finale',
  doubleEliminationResetPending:
    'Das Rückspiel wird nur ausgetragen, wenn der Sieger des Verliererbaums das Große Finale gewinnt.',
  doubleEliminationBracketFinals: 'Finale von Gewinner- und Verliererbaum',
  doubleEliminationReset: 'Rückspiel im Großen Finale austragen',
  doubleEliminationResetHelp:
    'Wer den Gewinnerbaum gewinnt, hat noch nicht verloren. Schlägt der Sieger des Verliererbaums ihn im Großen Finale, entscheidet ein zweites Großes Finale.',
}
