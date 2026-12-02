import type { PhaseView } from '../types'
import { GroupsConfigEditor } from './GroupsConfigEditor'
import { GroupsStandings } from './GroupsStandings'

export const roundRobinView: PhaseView = {
  ConfigEditor: GroupsConfigEditor,
  StandingsView: GroupsStandings,
  start: { labelKey: 'groupsStartLabel', helpKey: 'groupsStartHelp' },
}
