import { useState } from 'react'
import { t } from '../../i18n'
import { CatchingBoundary } from '../../layout/CatchingBoundary'
import { createPhoneServices } from './phoneServices'
import { PlayerPage } from './PlayerPage'

/**
 * The whole app of a player's phone. It has no tournament store and no viewer connection, so a
 * phone never takes one of the viewers' live connections.
 */
type Props = { initialToken: string | null; signupTournamentId: string | null }

export function PlayerApp({ initialToken, signupTournamentId }: Props) {
  const [services] = useState(createPhoneServices)
  return (
    <CatchingBoundary resetKey="player" fallback={<p role="alert">{t('phoneCrashed')}</p>}>
      <PlayerPage
        services={services}
        initialToken={initialToken}
        signupTournamentId={signupTournamentId}
      />
    </CatchingBoundary>
  )
}
