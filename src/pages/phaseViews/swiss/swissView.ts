import type { PhaseView } from '../types'
import { SwissConfigEditor } from './SwissConfigEditor'
import { SwissPlannedRoundsEditor } from './SwissPlannedRoundsEditor'

export const swissView: PhaseView = {
  ConfigEditor: SwissConfigEditor,
  LiveConfigEditor: SwissPlannedRoundsEditor,
}
