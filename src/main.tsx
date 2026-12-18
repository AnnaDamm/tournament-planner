import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './styles.css'
import { locale } from './i18n'
import { TournamentApp } from './layout/TournamentApp'
import { ErrorBoundary } from './layout/ErrorBoundary'
import { TournamentProvider } from './context/TournamentProvider'
import { isPlayerPath, readSignupTarget, takePairingToken } from './live/pairingFragment'
import { getLocalSession } from './liveSharing'
import { PlayerApp } from './pages/player/PlayerApp'

if (typeof document !== 'undefined') {
  document.documentElement.lang = locale
}

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || undefined

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('The page has no #root element')
}

// A player's phone gets its own app, before anything connects as a viewer.
const isPlayerPage =
  getLocalSession()?.role === 'viewer' &&
  isPlayerPath(window.location.pathname, import.meta.env.BASE_URL)

const app = isPlayerPage ? (
  <PlayerApp
    initialToken={takePairingToken(window.location, window.history)}
    signupTournamentId={readSignupTarget(window.location)}
  />
) : (
  <BrowserRouter basename={basename}>
    <TournamentProvider>
      <ErrorBoundary>
        <TournamentApp />
      </ErrorBoundary>
    </TournamentProvider>
  </BrowserRouter>
)

createRoot(rootElement).render(app)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
      .then((registration) => registration.update())
  })
}
