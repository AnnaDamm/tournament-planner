import type { PhaseView } from '../types'
import { DoubleEliminationConfigEditor } from './DoubleEliminationConfigEditor'
import { DoubleEliminationRoundsView } from './DoubleEliminationRoundsView'
import { EliminationStandings } from './EliminationStandings'

export const doubleEliminationView: PhaseView = {
  ConfigEditor: DoubleEliminationConfigEditor,
  RoundsView: DoubleEliminationRoundsView,
  StandingsView: EliminationStandings,
  start: { labelKey: 'eliminationStartLabel', helpKey: 'eliminationStartHelp' },
}
