import { useEffect, useState } from 'react'
import { t } from '../../i18n'
import { readSignupTarget } from '../../live/pairingFragment'
import { CatchingBoundary } from '../../layout/CatchingBoundary'
import { createPhoneServices } from './phoneServices'
import { PlayerPage } from './PlayerPage'

type Props = { initialToken: string | null; signupTournamentId: string | null }

/** The sign-up link of the address; every one opened in this tab counts as a new visit. */
const useSignupLink = (initialTournamentId: string | null) => {
  const [link, setLink] = useState({ tournamentId: initialTournamentId, visit: 0 })
  useEffect(() => {
    // Only the fragment differs between two sign-up links, so opening one does not reload.
    const takeNewLink = () => {
      const tournamentId = readSignupTarget(window.location)
      if (tournamentId !== null) {
        setLink((current) => ({ tournamentId, visit: current.visit + 1 }))
      }
    }
    window.addEventListener('hashchange', takeNewLink)
    return () => window.removeEventListener('hashchange', takeNewLink)
  }, [])
  return link
}

/**
 * The whole app of a player's phone. It has no tournament store and no viewer connection, so a
 * phone never takes one of the viewers' live connections.
 */
export function PlayerApp({ initialToken, signupTournamentId }: Props) {
  const [services] = useState(createPhoneServices)
  const signupLink = useSignupLink(signupTournamentId)
  return (
    <CatchingBoundary resetKey="player" fallback={<p role="alert">{t('phoneCrashed')}</p>}>
      <PlayerPage
        services={services}
        initialToken={initialToken}
        signupTournamentId={signupLink.tournamentId}
        signupVisit={signupLink.visit}
      />
    </CatchingBoundary>
  )
}
