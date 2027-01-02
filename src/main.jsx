import { sessionIsTemporary } from './utils/storageStandIn'
import './utils/entryPath'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
import { analyticsBeforeSend } from './utils/productEvents'
import App from './App'
import { AuthProvider } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { AppearanceProvider } from './contexts/AppearanceContext'
import { ProjectProvider } from './contexts/ProjectContext'
import { WorkspaceProvider } from './contexts/WorkspaceContext'
import { ExportProvider } from './contexts/ExportContext'
import { SubscriptionProvider } from './contexts/SubscriptionContext'
import { I18nProvider } from './contexts/I18nContext'
import RouteErrorBoundary from './components/RouteErrorBoundary'
import { installGlobalErrorCapture } from './utils/errorReport'
import { handlePreloadError } from './utils/lazyRoute'
import { prepareReload } from './components/spectrum/usePageAnchors'
import { exampleLoading } from './components/palette/examples/loading'
import { quietMiss } from './utils/quietLoad'
import { awaitRouteChunks } from './utils/routeChunks'
import './styles/global.css'
// Here, not in PillNav: a component's sheet loads before this one in the live build, and the
// older header rules in global.css then win.
import './styles/nav-bar.css'
import './styles/v3-shell.css'
import './styles/v3-menus.css'
import './styles/v3-overlays.css'
import './styles/v3-marketing.css'
import './styles/v3-edge.css'
import { installDownloadObserver } from './utils/downloadObserver'

// Recent exports: every tool download is recorded where
// they all pass — an <a download> being clicked. See utils/downloadObserver.js.
installDownloadObserver()

// A lazy page file that fails to download (a tab open across a redeploy, or a
// dropped connection) gets one guarded hard reload. The rules, and why pages
// use lazyRoute() rather than lazy(), are in utils/lazyRoute.js.
window.addEventListener('vite:preloadError', (event) => {
  // Offline is not a stale deploy, and a reload cannot fetch anything: the
  // error goes through and the page's boundary says the connection is down.
  if (navigator.onLine === false) return
  // A palette preview example that fails to download is answered by its own
  // "This example didn't load" state, and a reload would close the dialog.
  if (exampleLoading()) return
  // A fetch made ahead of need: nobody is waiting, so the page stays.
  if (quietMiss(event.payload)) return
  let storage
  // A store that forgets on reload can't remember that it already reloaded: that would loop.
  try { storage = sessionIsTemporary ? null : window.sessionStorage } catch { storage = null }
  handlePreloadError(event, {
    online: true,
    storage,
    now: Date.now(),
    reload: () => {
      prepareReload()
      window.location.reload()
    },
  })
})

// Errors nothing else caught — an event handler, a timer, a rejected promise —
// recorded to the admin feedback queue, rate-limited and without PII. See
// utils/errorReport.js.
installGlobalErrorCapture()

// The ROOT boundary catches what the per-route one in App.jsx cannot: a crash
// in a provider, the nav or the feedback button itself. Its "Report this" finds
// no dialog to open, so it goes to /feedback.
// The page's own chunk is awaited first (at most 2 s), so the prerendered shell
// stays on screen until the page can paint instead of being swapped for a
// loading fallback. See utils/routeChunks.js. The chunk is also preloaded by
// the shell itself (scripts/prerender.mjs), so this is usually already there.
const mount = () => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouteErrorBoundary>
    <BrowserRouter>
      <ThemeProvider>
        <AppearanceProvider>
          <I18nProvider>
            <AuthProvider>
            <SubscriptionProvider>
            <ProjectProvider>
              <WorkspaceProvider>
                <ExportProvider>
                  <App />
                  <Analytics beforeSend={analyticsBeforeSend} />
                </ExportProvider>
              </WorkspaceProvider>
            </ProjectProvider>
            </SubscriptionProvider>
            </AuthProvider>
          </I18nProvider>
        </AppearanceProvider>
      </ThemeProvider>
    </BrowserRouter>
    </RouteErrorBoundary>
  </StrictMode>
)

awaitRouteChunks(window.location.pathname).then(mount, mount)
