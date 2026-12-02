import type { PhaseView } from '../types'
import { EliminationStandings } from '../elimination/EliminationStandings'
import { PlacementConfigEditor } from './PlacementConfigEditor'
import { PlacementRoundsView } from './PlacementRoundsView'

export const placementView: PhaseView = {
  ConfigEditor: PlacementConfigEditor,
  RoundsView: PlacementRoundsView,
  StandingsView: EliminationStandings,
  start: { labelKey: 'placementStartLabel', helpKey: 'placementStartHelp' },
}
