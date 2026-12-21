import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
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

// A data router, because only that can ask before a page with unsaved changes is left
// (useBlocker). One catch-all route keeps the routes inside the app as they are.
const createAppRouter = () =>
  createBrowserRouter(
    [
      {
        path: '*',
        element: (
          <TournamentProvider>
            <ErrorBoundary>
              <TournamentApp />
            </ErrorBoundary>
          </TournamentProvider>
        ),
      },
    ],
    { basename },
  )

const app = isPlayerPage ? (
  <PlayerApp
    initialToken={takePairingToken(window.location, window.history)}
    signupTournamentId={readSignupTarget(window.location)}
  />
) : (
  <RouterProvider router={createAppRouter()} />
)

createRoot(rootElement).render(app)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
      .then((registration) => registration.update())
  })
}
