import './utils/entryPath'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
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
import { awaitRouteChunks } from './utils/routeChunks'
import './styles/global.css'
import './styles/v3-shell.css'
import './styles/v3-menus.css'
import './styles/v3-overlays.css'
import './styles/v3-marketing.css'
import './styles/v3-edge.css'
import { installDownloadObserver } from './utils/downloadObserver'
import { PHONE_QUERY } from './components/home/phone/phoneCopy'
import { loadPhoneHome } from './components/home/phone/loadPhoneHome'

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
  let storage
  try { storage = window.sessionStorage } catch { storage = null }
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
                  <Analytics />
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

// The sales page on a phone is one more chunk to wait for, so the shell's first
// screen is replaced by the finished one.
const salesOnPhone = /^\/(home\/?)?$/.test(window.location.pathname) && window.matchMedia?.(PHONE_QUERY).matches
const phoneHome = salesOnPhone
  ? Promise.race([loadPhoneHome().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 2000))])
  : null

Promise.all([awaitRouteChunks(window.location.pathname), phoneHome]).then(mount, mount)
