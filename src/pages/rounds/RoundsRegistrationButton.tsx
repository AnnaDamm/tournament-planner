import { useTournament } from '../../context/TournamentContext'
import { useAppSelector } from '../../storeHooks'
import { selectTournamentSnapshot } from '../../tournamentSelectors'
import { RegistrationPresenterButton } from '../registration/RegistrationPresenterButton'

/**
 * Registers phones in the middle of the tournament without leaving the rounds. Only the organiser
 * of the local network server has it, and only while players can report results.
 */
export function RoundsRegistrationButton({ readOnly }: { readOnly: boolean }) {
  const { localMaster } = useTournament()
  const { selfReportingEnabled } = useAppSelector(selectTournamentSnapshot)
  if (readOnly || !localMaster || !selfReportingEnabled) {
    return null
  }
  return <RegistrationPresenterButton session={localMaster} />
}
