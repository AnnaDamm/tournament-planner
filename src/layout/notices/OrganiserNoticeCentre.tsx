import type { LocalMasterConfig } from '../../liveSharing'
import { useAppSelector } from '../../storeHooks'
import { NoticeCentre } from './NoticeCentre'

type Props = {
  readOnly: boolean
  localMaster: LocalMasterConfig | null
}

/**
 * The organiser's bell, inbox and popups. Players can only report with the local network host, and
 * everything starts over when another tournament is open.
 */
export function OrganiserNoticeCentre({ readOnly, localMaster }: Props) {
  const tournamentId = useAppSelector((state) => state.tournament.id)
  if (readOnly || !localMaster) {
    return null
  }
  return <NoticeCentre key={tournamentId} />
}
