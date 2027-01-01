import { useEffect, useLayoutEffect, useRef, useState, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation, useNavigate, useNavigationType, matchPath } from 'react-router-dom'
import PillNav from './components/PillNav'
import { suppressPhoneBar } from './components/nav/PhoneTabBar'
import Toast from './components/Toast'
import SpectrumFooter from './components/spectrum/SpectrumFooter'
import { footerClosesSale, footerTheme } from './components/nav/footerRoutes'
import FeedbackButton from './components/FeedbackButton'
import GoogleOneTap from './components/oneTapMount'
import BillingBanner from './components/BillingBanner'
import NoticeStack from './components/NoticeStack'
import { useToast } from './hooks/useToast'
import { forgetSupportSenders } from './utils/supportRequest'
import { claimDrafts } from './utils/keptValues'
import { dropAltKept } from './utils/altTextStore'
import { useClipboard } from './hooks/useClipboard'
import useSmoothScroll, { getLenis } from './hooks/useSmoothScroll'
import { landOnHash } from './utils/hashLanding'
import { initAnalytics, trackPageView, trackSessionPage } from './utils/analytics'
import { isProSignup } from './utils/proSignupFlow'
import { purgeStaleUsage } from './utils/usageTracker'
import { onboardingDestination, knownProfile, resumeOnboardingTarget, resumeDecisionOwed } from './utils/onboardingState'
import { readSessionHint, rootDestination } from './utils/sessionHint'
import { openFirebaseGate } from './utils/firebaseAccess'
import { updateRouteMeta, isUnknownRoute } from './utils/routeMeta'
import { useAuth } from './contexts/AuthContext'
import { isAdminEmail } from './utils/constants'
import { wantsFullView } from './utils/libraryView'
import { LOGIN_SIGNUP_TITLE } from './data/routeMetaMap'
import { DEFAULT_DESCRIPTION, PAGE_DESCRIPTIONS, PAGE_TITLES } from './data/routeMetaGated'
import { LoginPromptProvider } from './contexts/LoginPromptContext'
import { TOOL_VOTES_ON } from './data/toolVotes'
import { ProModalProvider } from './contexts/ProModalContext'
import { ProLayerProvider } from './contexts/ProLayerContext'
import { SaveOverProvider } from './contexts/SaveOverContext'
import { useFirestoreSync } from './hooks/useFirestoreSync'
import { useSessionHint } from './hooks/useSessionHint'
import useOnboardingHold from './hooks/useOnboardingHold'
import { chromelessRoutes, PROMPT_LIBRARY_OPEN } from './data/toolTree'
import { CLIENT_REDIRECT_ROUTES, mergeRedirectQuery } from './data/legacyRoutes'
import RouteErrorBoundary from './components/RouteErrorBoundary'
import { maintenanceOn } from './config/maintenance'
import { BrandLockup } from './components/BrandLogo'
import RouteLoading from './components/RouteLoading'
import ToolReadyMark from './components/ToolReadyMark'
import { EVENTS, optOutAsked, sendEvent, setEventPlan } from './utils/productEvents'
import { useSubscription } from './contexts/SubscriptionContext'
// `lazy` in this file is lazyRoute, not React's: a page file that failed to
// download waits for the recovery reload instead of crashing the route.
import { lazyRoute as lazy } from './utils/lazyRoute'
import { resolveRouteTitle } from './utils/pageTitle'
import { clearOrigins, recordOrigin, restoreScroll, saveScroll, savedHeight, savedScroll } from './utils/navOrigin'

// Static imports — small or always-visited pages (instant load)
//
// SPECTRUM IS THE FRONT DOOR AND THEREFORE STATIC. It was `lazy()` while it
// lived on a preview route; the front door is the first paint and must not wait
// on a chunk, which is the same reason <Home /> was static here for as long as
// it existed. Its sheet moved out of `styles/deferred/` in the same commit, and
// the ~22 KB of `.home-*` rules that were deleted from global.css alongside it
// are what pays for that on the render-blocking budget.
import Spectrum from './pages/Spectrum'
// Onboarding is seen once per account, so it loads on demand like /login.
const Onboarding = lazy(() => import('./pages/Onboarding'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
import CreateTool from './pages/CreateTool'

// Lazy imports — the account, billing, legal and system pages (code-split),
// rendered inside the PillNav app-shell. The Create tool pages, Discover and
// Learn route through CreateTool / SurfaceIndex, so their old per-page imports
// are gone until Phase 2 wires each tool's real logic back in.
const Settings = lazy(() => import('./pages/Settings'))
const Community = lazy(() => import('./pages/Community'))
const CommunityPiece = lazy(() => import('./pages/CommunityPiece'))
const CommunityProfile = lazy(() => import('./pages/CommunityProfile'))
const Feedback = lazy(() => import('./pages/Feedback'))
const Privacy = lazy(() => import('./pages/Privacy'))
const Terms = lazy(() => import('./pages/Terms'))
// /credits — the colophon. Lazy for the same reason /privacy and /terms are:
// it is a reading surface nobody arrives on, and it pulls the whole credits
// manifest (every font notice, every package licence) with it. That manifest
// must never reach the entry chunk — see tests/unit/home-asset-budget.test.js.
const Credits = lazy(() => import('./pages/Credits'))
const SiteMap = lazy(() => import('./pages/SiteMap'))
const Admin = lazy(() => import('./pages/Admin'))
const Projects = lazy(() => import('./pages/Projects'))
// One project's page, /projects/:id.
const ProjectDetail = lazy(() => import('./pages/ProjectDetail'))
// The export gallery the brand-kit walkthrough ends on, /projects/:id/export.
const ProjectExport = lazy(() => import('./pages/ProjectExport'))
const Checkout = lazy(() => import('./pages/Checkout'))
const Pricing = lazy(() => import('./pages/Pricing'))
// /mobile — the Spectrum design's "On mobile" screen. Lazy: it is a second
// marketing page reached from the nav, not the front door, and spectrum.css
// (which it shares) is already in the entry graph via <Spectrum />.
const SpectrumMobile = lazy(() => import('./pages/SpectrumMobile'))
// /tools: the tool previews. Lazy, so its live demos load only on that page.
const SpectrumTools = lazy(() => import('./pages/SpectrumTools'))
const Roadmap = lazy(() => import('./pages/Roadmap'))
const CheckoutReturn = lazy(() => import('./pages/CheckoutReturn'))
const StyleGuide = lazy(() => import('./pages/StyleGuide'))
const HelpCentre = lazy(() => import('./pages/HelpCentre'))
// /learn/principles — the product's design positions, each beside the screen that
// enforces it. Inside the app shell rather than chromeless: it is a reading
// surface like a Learn article, not a surface landing that mounts its own nav.
const DesignPrinciples = lazy(() => import('./pages/DesignPrinciples'))
const InfoCentre = lazy(() => import('./pages/InfoCentre'))
const SeoInspector = lazy(() => import('./pages/SeoInspector'))
const GradientGallery = lazy(() => import('./pages/GradientGallery'))
const PaletteGallery = lazy(() => import('./pages/PaletteGallery'))
// Moved from Create to Discover: it is a browse-and-take surface, not a tool
// you operate, so it belongs beside the palette and gradient libraries.
const PromptLibrary = lazy(() => import('./pages/PromptLibrary'))
const ButtonLibrary = lazy(() => import('./pages/ButtonLibrary'))
// One Learn article, rendered inside the PillNav app-shell. /learn itself is
// chromeless (SurfaceIndex mounts its own nav); its articles are not, the same
// way /discover is chromeless and /discover/palettes is not.
const LearnArticle = lazy(() => import('./pages/LearnArticle'))
// One icon in every style it comes in. A param route inside the app shell, so it is not prerendered.
const IconStyleSpecimen = lazy(() => import('./pages/IconStyleSpecimen'))
const NotFound = lazy(() => import('./pages/NotFound'))
const LinkExpired = lazy(() => import('./pages/LinkExpired'))
const Maintenance = lazy(() => import('./pages/Maintenance'))

// The dev-only component sheet. The condition is written out here, in the
// expressions Vite replaces with literals in a production build, so the
// bundler drops both the `import()` below and the <Route> further down: the
// page, its sheet and its fixtures never reach a deployed bundle.
// tests/unit/dev-component-sheet-not-in-production.test.js builds both ways
// and proves it. It is in no sitemap, nav, route-meta table or llms.txt.
const DEV_SHEET = import.meta.env.DEV || import.meta.env.MODE === 'test'
const DevComponents = DEV_SHEET ? lazy(() => import('./pages/DevComponents')) : null
// /discover and /learn — the two surface INDEXES, in one component.
//
// STATIC UNTIL 2026-09-18, and it was static for a reason that expired: it
// shared `.home-*` with the homepage, so its rules were in the render-blocking
// sheet whether it was eager or not and laziness bought nothing. Home is gone,
// those rules moved into src/styles/pages/surface.css, and an eager import
// would drag that sheet straight back into the entry chunk. Neither of these
// routes is a first paint.
const SurfaceIndex = lazy(() => import('./pages/SurfaceIndex'))

// Create tool routes come straight from the single tool-tree source, so adding a
// tool never needs a hand-edited <Route>. These paths — plus /discover and
// /learn — render full-screen with their own PillNav (CreateTool / SurfaceIndex
// mount it themselves). Every other route renders inside the shared PillNav
// app-shell below; the old Sidebar + TopBar chrome is retired.
// Same membership it always had (the Create routes plus /discover and /learn),
// now read from the ONE exported list rather than rebuilt here, so this early
// return and the app-wide feedback mount at the bottom of the file cannot drift
// apart when a tool is added. tests/unit/feedback-reach.test.js fails if they do.
const CHROMELESS_PATHS = new Set(chromelessRoutes())

// Routes that return above PillNav, so the phone bar is not drawn (scripts/phone-bar-shell.mjs NO_BAR_ROUTES).
const NO_BAR_PATHS = new Set(['/login', '/onboarding'])

// Pages that fill the window. Known by address, so the page does not start narrow and jump wide.
const EDGE_TO_EDGE = /^\/(?:community|u)(?:\/|$)/i

// The client-side answer for a retired path: the same <Navigate>, with the
// visitor's own query string carried to the destination (see
// mergeRedirectQuery), as the edge redirect does.
function LegacyRedirect({ to }) {
  const location = useLocation()
  return <Navigate to={mergeRedirectQuery(to, location.search)} replace />
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  // URGENT. Under VITE_DEFER_FIREBASE the auth listener is patient by default —
  // it waits for LCP or idle before fetching the SDK — and that is right for
  // the sales page, where nothing is waiting on the answer. Here something is:
  // this component renders a spinner until `loading` clears. Opening the gate
  // makes the wait exactly what it is today. A no-op in an unflagged build.
  useEffect(() => { openFirebaseGate() }, [])
  // Wait for Firebase auth to resolve before deciding — otherwise a fresh load
  // or refresh of a protected route (e.g. /checkout) bounces a logged-in user
  // to /login because onAuthStateChanged hasn't fired yet.
  if (loading) {
    return (
      <div data-auth-wait style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <div className="fg-loader" />
      </div>
    )
  }
  // Carry the query with the path. RequireAuth wraps Checkout, so it redirects
  // before Checkout's own `state.from` (which does include ?plan=) can run —
  // pathname alone dropped the chosen plan on every gated checkout link.
  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search + location.hash }} replace />
  return children
}

// Admin-only routes. RequireAuth was doing this job for /style-guide, which
// only ever asked "are you signed in?" — so the internal design system was
// readable by every account on the site. A non-admin is sent to the homepage
// rather than /login: they are already signed in, so a login wall would be a
// lie about why they can't be here, and the route's existence is not something
// they need told.
//
// `notFound` swaps that redirect for the not-found page at the same address, for
// a route whose existence should not be hinted at or silently redirected away from.
//
// Presentation only — see isAdminEmail in utils/constants.js. Routes holding
// real data verify server-side (/api/verify-admin), which the Admin dashboard
// already does and which this does not replace.
function RequireAdmin({ children, notFound = false }) {
  const { user, loading } = useAuth()
  useEffect(() => { openFirebaseGate() }, [])
  if (loading) {
    return (
      <div data-auth-wait style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <div className="fg-loader" />
      </div>
    )
  }
  if (!isAdminEmail(user?.email)) return notFound ? <NotFound /> : <Navigate to="/" replace />
  return children
}

// Keep an element at least as tall as the page it replaces was (0 lets go).
const holdOpen = (el, pageHeight) => {
  if (el) el.style.minHeight = pageHeight ? `${Math.max(0, pageHeight - (el.getBoundingClientRect().top + window.scrollY))}px` : ''
}

// Move to `y` now, through Lenis when it owns the scroll (a raw scrollTo desyncs it).
const setScrollNow = (y) => {
  const m = document.querySelector('.main')
  if (m && m.scrollHeight > m.clientHeight + 1) m.scrollTo({ top: y, behavior: 'instant' })
  const lenis = getLenis()
  if (lenis) lenis.scrollTo(y, { immediate: true })
  else window.scrollTo({ top: y, behavior: 'instant' })
}

// /tools puts its own opened row back on Back (ToolsMap); the shell leaves that to it.
const toolsMapRestores = (search) => {
  try { return JSON.parse(sessionStorage.getItem('uil4b:tools-map-return') || 'null')?.search === search } catch { return false }
}

function AppInner({ toast }) {
  const { user: authUser, userProfile, profileLoaded, loading: authLoading, pendingOnboarding, clearPendingOnboarding } = useAuth()
  useFirestoreSync(authUser?.uid || null)
  // Records what auth resolved to, so the NEXT cold load can pick the right
  // page before Firebase has finished loading. See utils/sessionHint.js.
  useSessionHint()
  useSmoothScroll()
  // A message still sending, its retry, its draft and the sender's address belong
  // to the account that wrote it: drop them when that account signs out or a
  // different one signs in. A signed-out visitor signing in keeps their draft.
  const sendersAccount = useRef(null)
  useEffect(() => {
    if (authLoading) return
    const uid = authUser?.uid || null
    if (sendersAccount.current && uid !== sendersAccount.current) {
      forgetSupportSenders()
      dropAltKept()
    }
    claimDrafts(uid)
    sendersAccount.current = uid
  }, [authUser?.uid, authLoading])
  const copy = useClipboard(toast)
  const location = useLocation()
  const navigationType = useNavigationType()
  const lastScrollLocation = useRef(null)
  // WHICH ROUTE IS ON SCREEN, stamped when it COMMITS. React Router navigates
  // in a transition: the address bar names the new route at once while the old
  // page stays painted until the new tree commits (a frame locally, several on a
  // slow machine). tests/user-sim/helpers.js ready() compares this stamp with
  // the address bar so a measurement is never of the page just left (CI run
  // 35910539677). A layout effect, so the stamp moves in the same commit as
  // the page, on every branch — the shell, /create, /, and the surface pages.
  useLayoutEffect(() => { document.documentElement.dataset.route = location.pathname }, [location.pathname])
  // The full-screen view of a library (`?view=full`, utils/libraryView.js): the
  // page in the shell's <main> with no PillNav and no footer, so it can fill
  // a window of its own. Only for the people the route admits: a visitor it
  // turns away gets the not-found page WITH the nav, not a dead end without
  // one. While auth resolves the route shows a loader, so that waits as full.
  // `data-view` lets the stylesheet drop the nav's height from the offsets that
  // clear it (global.css, beside .app-shell).
  const fullScreen = wantsFullView(location.pathname, location.search) && (authLoading || isAdminEmail(authUser?.email))
  // True while a lazy page is still downloading (RouteLoading reports it); the footer waits.
  const [routePending, setRoutePending] = useState(false)
  useLayoutEffect(() => {
    const root = document.documentElement
    if (fullScreen) {
      root.dataset.view = 'full'
      // No bar is drawn here, so nothing reserves room for one.
      root.classList.remove('has-tabbar')
      document.getElementById('boot-tabs')?.remove()
    } else delete root.dataset.view
    return () => { delete root.dataset.view }
  }, [fullScreen])
  // /login and /onboarding render without PillNav, so no phone bar. On a client
  // navigation into them the bar and `has-tabbar` come off (PhoneTabBar).
  const noBar = NO_BAR_PATHS.has(location.pathname.toLowerCase().replace(/\/+$/, ''))
  useLayoutEffect(() => { suppressPhoneBar(noBar) }, [noBar])
  const navigate = useNavigate()

  useEffect(() => {
    // purgeStaleUsage has existed since usageTracker was written and was never
    // called once, so every `vs-usage-<tool>-<date>` key a user ever generated
    // stayed in their localStorage permanently. It only removes keys whose date
    // suffix is before today, so it can never touch a live counter.
    purgeStaleUsage()
    return initAnalytics()
  }, [])

  // The plan export_made carries. Left out until the account's own plan is known.
  const { isPro, planKnown } = useSubscription()
  useEffect(() => { setEventPlan(planKnown && !authLoading ? (isPro ? 'pro' : 'free') : null) }, [isPro, planKnown, authLoading])

  // Brand-new sign-ups must reach onboarding no matter where they signed up from
  // (the /home logo, a tool's AuthGate, or an in-context save prompt). Auth
  // resolves without a route change, so we route here, keyed off the
  // account-creation flag — returning users never carry it, so they are never
  // bounced (AUDIT-A1).
  //
  // The flag stays raised until the route is /onboarding. The login page holds
  // its own redirect while the flag is up, and clearing it before the route
  // change lands let that redirect win and skip onboarding.
  // An export started signed out finishes its download first (exportHold.js).
  const onboardingHeldForExport = useOnboardingHold()
  useEffect(() => {
    if (authLoading || !authUser || !pendingOnboarding || onboardingHeldForExport) return
    // An account made in the Pro sign-up layer carries straight on to checkout.
    if (isProSignup() && location.pathname !== '/onboarding') {
      sendEvent(EVENTS.signUp)
      clearPendingOnboarding()
      return
    }
    if (location.pathname !== '/onboarding') {
      // `fresh` tells Onboarding this is a brand-new account: it must render the
      // flow even if this browser holds another account's completion flag.
      navigate('/onboarding', { replace: true, state: { fresh: true } })
      return
    }
    // pendingOnboarding is raised only for a brand-new account, email or
    // Google, and cleared on the next line, so this counts each sign-up once.
    sendEvent(EVENTS.signUp)
    clearPendingOnboarding()
  }, [authLoading, authUser, pendingOnboarding, onboardingHeldForExport, clearPendingOnboarding, location.pathname, navigate])

  // A returning account that opened onboarding and never finished it resumes
  // it from the signed-in home. Decided once per account per page load, the
  // first time that account's answer is known, so leaving onboarding for the
  // home later in the same visit is not undone, and switching to another
  // account decides again for it.
  const resumeDecidedForRef = useRef(null)
  useEffect(() => {
    const uid = authUser?.uid || null
    if (!resumeDecisionOwed(resumeDecidedForRef.current, uid, profileLoaded)) return
    resumeDecidedForRef.current = uid
    const target = resumeOnboardingTarget({ pathname: location.pathname, profile: userProfile, loaded: profileLoaded })
    if (target) navigate(target, { replace: true })
  }, [authUser, profileLoaded, userProfile, location.pathname, navigate])

  // The scroll position of the page on screen, keyed by its router location, so
  // Back can put it back. `.main` scrolls in the shell; the window everywhere else.
  const scrollKey = useRef('')
  useEffect(() => {
    const read = () => Math.max(window.scrollY || 0, document.querySelector('.main')?.scrollTop || 0)
    const onScroll = () => { if (scrollKey.current) saveScroll(scrollKey.current, read(), document.documentElement.scrollHeight) }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => document.removeEventListener('scroll', onScroll, { capture: true })
  }, [])

  const heldMain = useRef(null)
  const releaseHeld = () => { holdOpen(heldMain.current, 0); heldMain.current = null }
  // Before first paint on Back: the new page is still short (it grows as it loads), so
  // hold it open to the height it had and move to the saved position at once. That is
  // one jump to the final place, with no frame at the top. Released when the restore ends.
  useLayoutEffect(() => {
    const previous = lastScrollLocation.current
    if (!previous || previous.pathname === location.pathname || location.hash) return
    const isHistory = navigationType === 'POP' && previous !== location
    const wanted = isHistory ? savedScroll(location.key) : (Number(location.state?.navRestore) || 0)
    if (!(wanted > 0)) return
    if ((isHistory || location.state?.navBack) && location.pathname.replace(/\/+$/, '') === '/tools' && toolsMapRestores(location.search)) return
    const main = document.getElementById('main')
    const height = isHistory ? savedHeight(location.key) : 0
    if (main && height) {
      holdOpen(main, height)
      heldMain.current = main
    }
    setScrollNow(wanted)
  }, [location, navigationType])

  useEffect(() => {
    const previous = lastScrollLocation.current
    lastScrollLocation.current = location
    scrollKey.current = location.key
    const isHistoryNavigation = navigationType === 'POP' && previous && previous !== location
    // A page opened from the address bar or another site has no in-app past.
    if (!previous) {
      try { if (performance.getEntriesByType('navigation')[0]?.type === 'navigate') clearOrigins() } catch { /* no timing API */ }
    }
    // Router hash navigation needs a fallback when no anchor action handled it.
    if (previous && previous.pathname === location.pathname) {
      if (isHistoryNavigation) return
      return landOnHash(location.hash, getLenis, true)
    }
    // Remember where this page was opened from, for its Back control.
    if (previous && !isHistoryNavigation) recordOrigin(location.pathname, previous, savedScroll(previous.key))
    // Back or forward returns to the position the page was left at; a Back
    // control passes the position it recorded. /tools restores its own row.
    const wanted = isHistoryNavigation ? savedScroll(location.key) : (Number(location.state?.navRestore) || 0)
    const pageRestores = (isHistoryNavigation || location.state?.navBack) && location.pathname.replace(/\/+$/, '') === '/tools' && toolsMapRestores(location.search)
    const restore = wanted > 0 && !location.hash && !pageRestores
    if (!restore && !pageRestores) {
      document.querySelector('.main')?.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      // Chromeless surfaces (the sales page / Create tools / Discover / Learn) scroll the
      // window itself, not `.main`, so reset it too. When Lenis owns the scroll we
      // must reset through it (a raw window.scrollTo desyncs its virtual position);
      // when it's absent (reduced motion / teardown) fall back to native.
      const lenis = getLenis()
      if (lenis) lenis.scrollTo(0, { immediate: true })
      else window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    }
    if (restore) {
      const main = () => { const m = document.querySelector('.main'); return m && m.scrollHeight > m.clientHeight + 1 ? m : null }
      const events = ['wheel', 'touchstart', 'keydown', 'pointerdown']
      return restoreScroll({
        y: wanted,
        getY: () => Math.max(window.scrollY || 0, main()?.scrollTop || 0),
        setY: setScrollNow,
        // The page held open to its old height is let go once the restore is over.
        onDone: releaseHeld,
        // Any input from the visitor ends the restore, so their scroll is never undone.
        onInput: (stop) => {
          events.forEach((e) => window.addEventListener(e, stop, { passive: true, once: true }))
          return () => events.forEach((e) => window.removeEventListener(e, stop))
        },
      })
    }
    if (isHistoryNavigation) return
    return landOnHash(location.hash, getLenis)
  }, [location, navigationType])

  useEffect(() => {
    // A later onboarding step is a history entry on the same page, not a new view.
    if (!(location.state?.beat > 1)) {
      trackPageView(location.pathname)
      trackSessionPage(location.pathname)
    }
    // Titles/descriptions for real destinations only. Legacy redirect-only paths
    // (/dashboard, /resources, /docs-*) are intentionally absent — they render a
    // <Navigate> and inherit their target's metadata, so an entry here would only
    // describe a page that no longer exists (AUDIT-B2).
    // Per-route title/description now live in src/data/routeMetaMap.js — plain
    // data, so scripts/prerender.mjs writes the SAME values into the served
    // HTML at build time and the two cannot drift.

    // A URL that resolves to nothing must not wear the homepage's title. It
    // read "Design Toolkit | UI L4B" in the tab, in history and in a bookmark,
    // so a 404 was indistinguishable from the homepage everywhere except the
    // page body. The strings match scripts/prerender.mjs's 404 shell.
    // routeMeta.js cannot know /roadmap (it is bundled into api/ and must not read
    // the flag), so the page that exists only while the flag is on is cleared here.
    const roadmapPage = TOOL_VOTES_ON && location.pathname.toLowerCase().replace(/\/+$/, '') === '/roadmap'
    // The dev sheet has no metadata entry on purpose (routeMetaMap is shipped),
    // so it is cleared here the same way, and only where the route exists.
    const devSheetPage = DEV_SHEET && location.pathname.replace(/\/+$/, '') === '/dev/components'
    // A param route with no metadata entry: a real page, still kept out of search.
    const specimenPage = !!matchPath('/create/icons/:name/styles', location.pathname)
    const missing = !roadmapPage && !devSheetPage && !specimenPage && isUnknownRoute(location.pathname)
    // THE LOOKUP KEY IS NORMALISED, and it has to be, because the other two
    // readers of this same pathname already are: canonicalUrl() strips a
    // trailing slash (routeMeta.js) and so does isUnknownRoute() one line
    // above. PAGE_TITLES did not, so "/learn/" missed the map and fell through
    // to the homepage default — measured on the built preview, every route:
    // /learn/, /discover/, /discover/palettes/, /community/ and
    // /learn/colour-contrast/ all rendered "Design Toolkit | UI L4B" and the
    // homepage's description, while their canonical tag correctly pointed at
    // the unslashed URL. Both spellings are served 200 (vercel.json sets no
    // trailingSlash), so this reached a real visitor's tab, bookmark and any
    // crawler that runs JS.
    const metaPath = location.pathname.replace(/\/+$/, '') || '/'
    // /login opened on its sign-up form (the page keeps the title in step after that).
    const signupLogin = metaPath === '/login'
      && (location.state?.signup === true || new URLSearchParams(location.search).get('signup') === '1')
    const title = missing
      ? 'Page not found | UI L4B'
      : devSheetPage ? 'Component sheet (dev) | UI L4B'
        : signupLogin ? LOGIN_SIGNUP_TITLE : PAGE_TITLES[metaPath] || 'Design Toolkit | UI L4B'
    const description = missing
      ? 'That page does not exist. Browse the tools, or head back to the homepage.'
      : PAGE_DESCRIPTIONS[metaPath] || DEFAULT_DESCRIPTION
    document.title = resolveRouteTitle(title)
    const metaDesc = document.querySelector('meta[name="description"]')
    if (metaDesc) {
      metaDesc.setAttribute('content', description)
    }
    // Canonical, og:*/twitter:* and the soon-route robots directive all track
    // the same title/description this route already computed (AUDIT B3).
    updateRouteMeta({ pathname: location.pathname, title, description })
    // Keyed on the path alone: a mode change on /login (search only) keeps the title the page set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  // ── THE FRONT DOOR ────────────────────────────────────────────────────
  //
  // `/` decides; `/home` never does. That split is the whole routing change.
  // The sales page is mostly for new users: a signed-in visitor who opens the
  // site is taken to their dashboard, unless they click the home button or go to
  // /home on purpose.
  //
  // So there are two URLs for one page and they answer different questions:
  //
  //   /home  is the sales page, unconditionally, for everybody. It is what the
  //          nav logo links to (PillNav), it is prerendered, and the branch below
  //          reads no auth state at all — there is no code path on which a signed-in
  //          visitor at /home is sent anywhere. That is deliberate,
  //          and tests/unit/user-home.test.js asserts it structurally.
  //
  //   /      is the decision. Signed out it renders the same sales page (so the
  //          indexable root is unchanged and first paint is unchanged). Signed in
  //          it hands over to the User Home.
  //
  // THE SALES PAGE IS SPECTRUM, AND IT RENDERS ITS OWN FOOTER.
  //
  // No second footer beside it, deliberately: <SpectrumFooter /> is part of the
  // page. Mounting two would give the front door two `contentinfo` landmarks
  // and two copyright lines, which is a defect a landmark list shows
  // immediately and a screenshot does not. SpectrumFooter is the only footer
  // on the site (the app shell below mounts it too) and it mounts <FounderNote />.
  //
  // The '/spectrum' preview route is GONE. It existed only so the page could be
  // built and reviewed while Home still owned '/'; keeping it would leave a
  // second URL serving the front door, indexable, with no canonical of its own.
  //
  // /welcome is the legacy path — redirect it to /home so old links keep working.
  if (location.pathname === '/welcome') {
    return <Navigate to="/home" replace />
  }
  if (location.pathname === '/home') {
    return <><Spectrum /><GoogleOneTap /></>
  }
  // The sales page's second screen. Same chrome as `/` — the marketing nav and
  // SpectrumFooter are part of the page — so it returns above the app shell
  // exactly as `/home` does, with its own Suspense boundary because the shell's
  // is below this line.
  if (location.pathname.toLowerCase().replace(/\/+$/, '') === '/mobile') {
    return (
      <>
        <Suspense fallback={<RouteLoading />}>
          <SpectrumMobile />
        </Suspense>
        <GoogleOneTap />
      </>
    )
  }
  // /tools: the tool previews, built like /mobile (the Spectrum nav and footer
  // sit above the app shell). Normalised so `/tools/` is the same page.
  if (location.pathname.toLowerCase().replace(/\/+$/, '') === '/tools') {
    return (
      <>
        <Suspense fallback={<RouteLoading />}>
          <SpectrumTools />
        </Suspense>
        <GoogleOneTap />
      </>
    )
  }
  // /roadmap wears the same shell. Behind the roadmap-voting flag, so with it off
  // the path is an unknown route and answers the 404.
  if (TOOL_VOTES_ON && location.pathname.toLowerCase().replace(/\/+$/, '') === '/roadmap') {
    return (
      <>
        <Suspense fallback={<RouteLoading />}>
          <Roadmap />
        </Suspense>
        <GoogleOneTap />
      </>
    )
  }
  // /sitemap wears the /tools shell (Spectrum nav and footer above the app shell),
  // so it returns here too.
  if (location.pathname.toLowerCase().replace(/\/+$/, '') === '/sitemap') {
    return (
      <>
        <Suspense fallback={<RouteLoading />}>
          <SiteMap />
        </Suspense>
        <GoogleOneTap />
      </>
    )
  }
  // /plans IS THE PRICING SCREEN: a marketing page with the Spectrum nav and footer, like `/`, so it returns
  // before the app shell rather than rendering inside PillNav + the app shell footer. Its
  // own Suspense boundary for the same reason /discover has one: the shell's
  // <Suspense> is below this line. Matched on the normalised path so
  // `/plans/` cannot leak into the shell and render a second, different page.
  // The exact-match half is what tests/unit/feedback-reach.test.js reads.
  if (location.pathname === '/plans' || location.pathname.toLowerCase().replace(/\/+$/, '') === '/plans') {
    return (
      <>
        <Suspense fallback={<RouteLoading />}>
          <Pricing />
        </Suspense>
        <GoogleOneTap />
      </>
    )
  }
  if (location.pathname === '/onboarding') {
    return <Suspense fallback={<RouteLoading />}><Onboarding /></Suspense>
  }
  // /login is a full-screen page of its own: no PillNav, no app-shell, no
  // footer. It is not added to chromelessRoutes(), which feeds the CreateTool
  // branch and the feedback button. One Tap mounts here as it did in the shell.
  if (location.pathname.toLowerCase().replace(/\/+$/, '') === '/login') {
    return (
      <>
        <Suspense fallback={<RouteLoading />}>
          <LoginPage />
        </Suspense>
        <GoogleOneTap />
      </>
    )
  }
  // Retargeted with the colour landing's deletion: /create/color is no longer a
  // page, it is a category home that bounces to its first tool like the other
  // four. Pointing this at it would have been a two-hop redirect, which is the
  // exact defect src/data/legacyRoutes.js exists to prevent — so both this early
  // return and the table's four other entries now name /create/palette.
  if (location.pathname.toLowerCase().replace(/\/+$/, '') === '/color/ui') {
    return <Navigate to="/create/palette" replace />
  }
  if (location.pathname === '/') {
    // FIRST PAINT MUST NOT WAIT ON FIREBASE. The obvious implementation of this
    // redirect — hold a loader until onAuthStateChanged fires, then decide — has a
    // cost already measured in this repo and written into
    // tests/user-sim/20-billing-banner.spec.js: that wait is “measured at ~1s here”.
    // A second of blank loader in front of the front door, for the people who use
    // the product most, is a worse product than the sales page it replaced — and
    // [firebase-critical-path] is open precisely because Firebase sits on this path.
    // Rendering the sales page first and swapping once auth resolves is no better:
    // that is a second of the WRONG page, followed by a jump.
    //
    // So the decision is made from a synchronous localStorage hint written the last
    // time auth resolved (utils/sessionHint.js), which costs microseconds and is
    // right for every returning visitor and every first-time visitor. Resolved auth
    // overrides it in both directions, so a stale hint survives exactly one paint.
    //
    // Onboarding is a property of the ACCOUNT, not of this browser — which is why
    // the destination comes from onboardingDestination(userProfile) rather than from
    // localStorage. It used to read localStorage alone, so a returning user on a new
    // device, a second browser, an incognito window or after clearing site data was
    // sent back through onboarding every time. Brand-new sign-ups do not depend on
    // this path at all: `pendingOnboarding` routes them from the auth event itself
    // (see the effect above).
    const destination = rootDestination({
      loading: authLoading,
      signedIn: !!authUser,
      hint: readSessionHint(),
      appHome: onboardingDestination(knownProfile(userProfile, profileLoaded)),
      salesPage: '/home',
    })
    // '/home' is the one destination we render in place rather than navigate to:
    // it is byte-identical to this URL, and redirecting `/` to `/home` would move
    // every signed-out visitor and every crawler off the canonical root.
    if (destination !== '/home') return <Navigate to={destination} replace />
    return <><Spectrum /><GoogleOneTap /></>
  }

  // Create tool shells + the Discover / Learn indexes render full-screen with the
  // floating PillNav, outside the legacy app chrome. Matched on a normalised path
  // so a trailing slash or casing can't leak a chromeless route into the chrome
  // router below. Discover / Learn get a per-surface key so the scroll-reveal
  // observer re-scans when switching between them (they share one component).
  const bare = location.pathname.toLowerCase().replace(/\/+$/, '') || '/'
  if (CHROMELESS_PATHS.has(bare)) {
    // /discover and /learn are the two surface INDEXES; everything else here is a
    // live Create tool shell.
    //
    // /create/color IS NO LONGER INTERCEPTED. It was the one Create category home
    // that rendered a page — ColorLanding, the colour sales page — and it was
    // deleted with the other two landings. It now falls through to <CreateTool />
    // and bounces to /create/palette exactly like /create/typography,
    // /create/imagery, /create/ai-tools and /create/icons-emoji already do.
    // CREATE_HOMES_THAT_RENDER in toolTree.js is the fact that says so, and it is
    // now empty; tests/unit/prerender-routes.test.js reads it against this file.
    const surface = bare === '/discover' ? 'discover' : bare === '/learn' ? 'learn' : null
    return (
      <>
        {surface
          // Its own Suspense boundary: this branch returns ABOVE the app shell,
          // and the shell's <Suspense> is what every other lazy page leans on.
          ? (
            <Suspense fallback={<RouteLoading />}>
              <SurfaceIndex key={surface} surface={surface} />
              <ToolReadyMark pathname={location.pathname} />
              <SpectrumFooter />
            </Suspense>
          )
          : <CreateTool toast={toast} />}
        <GoogleOneTap />
      </>
    )
  }

  return (
    <div className="app-shell">
      {!fullScreen && <PillNav />}

      <main className={`app-page${fullScreen ? ' app-page--full' : ''}${EDGE_TO_EDGE.test(location.pathname) ? ' app-page--edge' : ''}`} id="main" tabIndex={-1} key={location.pathname}>
        <RouteErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<RouteLoading onPending={setRoutePending} />}>
            <Routes location={location}>
              {/* Every retired URL → its live replacement, rendered from the one
                  table in src/data/legacyRoutes.js that also generates
                  vercel.json's 301s. Two answers to the same question used to be
                  written out twice; now the edge and the client cannot disagree,
                  and a unit test fails the build if they do.

                  These are the FALLBACK, not the primary answer: in production
                  the 301 fires at the edge and the visitor never reaches this
                  router. They still matter — `vite preview` does not apply
                  vercel.json, so this is the only redirect the browser-acceptance
                  suite can observe, and it is what catches an in-app <Link> that
                  still names a retired path. */}
              {CLIENT_REDIRECT_ROUTES.map(([from, to]) => (
                <Route key={from} path={from} element={<LegacyRedirect to={to} />} />
              ))}
              {/* The British spelling of a tool address. */}
              <Route path="/create/semantic-colour" element={<LegacyRedirect to="/create/semantic-color" />} />

              {/* Curated gradient gallery — copy CSS or hand a gradient to the
                  Gradient Generator (?gs= scheme). Renders inside the app-shell. */}
              <Route path="/discover/gradients" element={<GradientGallery toast={toast} />} />
              <Route path="/discover/palettes" element={<PaletteGallery toast={toast} />} />
              {/* `onCopy` is not optional here. PromptLibrary destructures it
                  and copyPrompt calls it bare, so without it BOTH copy paths in
                  the modal — the body click and the "Copy prompt" button —
                  threw `onCopy is not a function`, silently: no text, no toast,
                  no visible error, on the page whose whole product is the text
                  you came to copy. Same helper /seo is given below. */}
              {/* Parked: admins only until the library is opened up. Everyone
                  else sees the not-found page, at this same address. */}
              <Route path="/discover/prompts" element={PROMPT_LIBRARY_OPEN ? <PromptLibrary onCopy={copy} toast={toast} /> : <RequireAdmin notFound><PromptLibrary onCopy={copy} toast={toast} /></RequireAdmin>} />
              {/* Copy-ready button designs. `onCopy` is required: every copy
                  button on the page calls it. */}
              <Route path="/discover/buttons" element={<ButtonLibrary onCopy={copy} />} />

              {/* Learn articles. An unknown slug renders NotFound from inside
                  LearnArticle rather than matching here, so /learn/nonsense is a
                  real 404 instead of a 200 with the landing page's content. */}
              <Route path="/learn/:slug" element={<LearnArticle />} />
              <Route path="/create/icons/:name/styles" element={<IconStyleSpecimen />} />

              {/* Account, billing, legal and system pages — rendered inside the
                  PillNav app-shell (the wrapper return below). */}
              {/* THE USER HOME, and deliberately NOT behind RequireAuth any more.

                  RequireAuth holds a loader until Firebase resolves and then sends a
                  signed-out visitor to /login. Both halves are wrong for the page
                  that signed-in visitors now land on:

                  · THE LOADER is the ~1s wait this whole change exists to remove.
                    The page has plenty it can render without knowing who you are —
                    the tip, the day's starters, the whole frame — and it renders
                    them immediately, resolving only the project list.

                  · THE REDIRECT could loop. A visitor whose session lapsed between
                    page loads still carries the session hint, so `/` sends them
                    here; RequireAuth would send them to /login; dismissing the
                    popup returns them to /projects, which redirects again. Making
                    the page render its own signed-out state removes the loop by
                    construction rather than by guarding against it.

                  Nothing private is exposed by that: with no user the project list
                  is empty, and the free-plan allowance stays behind the same
                  `canSaveProjects` early return it always did — which is the
                  property tests/user-sim/20-billing-banner.spec.js actually
                  guards, and it still guards it. */}
              <Route path="/projects" element={<Projects toast={toast} />} />
              <Route path="/projects/:id" element={<ProjectDetail toast={toast} />} />
              <Route path="/projects/:id/export" element={<ProjectExport />} />
              {/* Not behind RequireAuth: the order summary and the period choice
                  need no account, so the page renders for everyone and asks for
                  a login only at the payment form, which does. */}
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/checkout/return" element={<RequireAuth><CheckoutReturn /></RequireAuth>} />
              <Route path="/settings" element={<Settings toast={toast} />} />
              <Route path="/community" element={<Community toast={toast} />} />
              <Route path="/community/:id" element={<CommunityPiece toast={toast} />} />
              <Route path="/u/:handle" element={<CommunityProfile toast={toast} />} />
              <Route path="/feedback" element={<Feedback toast={toast} />} />
              <Route path="/reset-password" element={<LinkExpired />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/credits" element={<Credits />} />
              <Route path="/learn/help" element={<HelpCentre />} />
              <Route path="/learn/principles" element={<DesignPrinciples />} />
              <Route path="/info" element={<InfoCentre />} />
              <Route path="/seo" element={<SeoInspector onCopy={copy} toast={toast} />} />
              <Route path="/admin" element={<RequireAuth><Admin toast={toast} /></RequireAuth>} />
              <Route path="/style-guide" element={<RequireAdmin><StyleGuide toast={toast} /></RequireAdmin>} />
              {/* Dev and test builds only. DEV_SHEET is false in production, so
                  this is `false` there and the route does not exist. */}
              {DEV_SHEET && <Route path="/dev/components" element={<DevComponents toast={toast} />} />}
              {/* A real 404, not a redirect. The redirect made every typo and
                  dead backlink a 200-status indexable copy of the homepage, and
                  silently teleported the user so a broken link looked like it
                  had worked. See pages/NotFound.jsx. */}
              <Route path="*" element={<NotFound />} />
            </Routes>
            <ToolReadyMark pathname={location.pathname} />
          </Suspense>
        </RouteErrorBoundary>
      </main>

      {/* Held back while the route's page is still loading: the footer used to
          sit under the loading skeleton and jump down when the page landed
          (CLS 0.465 on /create/emoji, 0.305 on /checkout). */}
      {!fullScreen && !routePending && <SpectrumFooter inApp={!footerClosesSale(location.pathname)} theme={footerTheme(location.pathname)} />}
      <GoogleOneTap />
    </div>
  )
}

// While the maintenance switch is on (config/maintenance.js) every route shows
// the maintenance page alone: the logo, the message and Check again. No nav or
// footer, because none of their links would work.
function MaintenanceShell() {
  return (
    <div className="app-shell">
      <header className="maint-head">
        <span className="maint-logo"><BrandLockup label="UI L4B" /></span>
      </header>
      <main className="app-page" id="main" tabIndex={-1}>
        <Suspense fallback={<RouteLoading />}>
          <Maintenance />
        </Suspense>
      </main>
    </div>
  )
}

// Wrap the whole app in the two app-wide overlay providers so every route —
// including the chromeless early-return surfaces above — can open the login
// popup and the Pro-upgrade modal over the current page. LoginPromptProvider is
// the outer of the two so the Pro modal's CTA can call requireLogin. Both sit
// inside AuthProvider (main.jsx), which LoginPromptProvider depends on.
export default function App() {
  const { pathname } = useLocation()
  // The one toast host. It lives here, above every route's early return, so a
  // toast raised on any route (including a failure that lands after the person
  // has left the page that started it) is shown, and no route mounts its own.
  const { message, visible, type, action: toastAction, toast, dismiss, hold: holdToast, release: releaseToast } = useToast()
  // ?analytics=off and =on answer on screen (utils/productEvents.js).
  useEffect(() => {
    const asked = optOutAsked(window.location.search)
    if (asked) toast(asked === 'off' ? 'Analytics is off in this browser.' : 'Analytics is on in this browser.')
  }, [toast])
  return (
    <LoginPromptProvider>
      <ProLayerProvider>
      <ProModalProvider>
        {/* Skip-to-content: first focusable element on every route, so a keyboard
            user's first Tab bypasses the repeated PillNav and jumps to #main
            (WCAG 2.4.1). Each layout tags its content-start with id="main". */}
        <a href="#main" className="skip-link">Skip to content</a>
        {/* The notice strip comes second in the document, straight after the
            skip link, so Tab reaches a condition notice (offline, sync stopped,
            verify your email) before the nav and the page rather than after
            the footer. It is position:fixed under the nav, so where it sits in
            the markup changes the tab order and nothing on screen. The long
            note on why it is mounted out here, and not in the shell, is below. */}
        <NoticeStack />
        {/* Every route, including the ones that return before the app shell
            (the Create tools, `/`, /home, /onboarding, /discover, /learn), so
            a crash is a recovery screen rather than a blank page. The shell
            keeps its own boundary inside <main> so the nav survives there. */}
        <RouteErrorBoundary resetKey={pathname} outer nav={<PillNav />}>
          {maintenanceOn() ? <MaintenanceShell /> : <SaveOverProvider toast={toast}><AppInner toast={toast} /></SaveOverProvider>}
        </RouteErrorBoundary>
        <Toast message={message} visible={visible} type={type} onDismiss={dismiss} action={toastAction} onHold={holdToast} onRelease={releaseToast} />
        {/* Mounted out here rather than inside AppInner's shell: every Create
            tool takes the CHROMELESS_PATHS early return, and those are exactly
            the pages where a lapsed subscription is about to be felt. */}
        <BillingBanner />
        {/* Same reasoning as the billing banner, for the offline and sync
            notices: mounted outside AppInner's shell so they also reach the
            chromeless Create tools. The sync notice was originally inside the
            shell beside <Toast>, under a comment explaining it belonged on
            every route because "the person whose sync has stopped is, by
            definition, busy editing — and the surface they are editing on is a
            tool page". Every tool page takes the CHROMELESS_PATHS early return
            above the shell, so those were exactly the routes it never reached:
            measured 2026-09-08, a refused sync showed on /projects and
            /discover/palettes and was absent from the DOM on /create/palette,
            /create/type-scale, /create/font-pair, /create/contrast,
            /create/tint and /create/auto-builder. See
            tests/user-sim/65-new-surfaces-breakpoints.spec.js.

            Both now render as rows inside <NoticeStack>, which reserves the
            height they occupy instead of floating them over the toolbar of
            whatever tool is open. */}
        {/* And the feedback entry points, for the same reason a fourth time —
            except that this one is about the RIGHT-CLICK menu rather than a
            banner. Mounted inside AppInner's shell it was absent from every
            chromeless route, which is most of the product and all of the
            Create tools: measured 2026-09-10, a right-click offered to report
            the element on /projects, /settings and /feedback and did nothing
            at all on /create/palette, /create/type-scale, /create/contrast,
            /discover, /learn and /home — the pages where a tool misbehaving is
            the thing someone actually wants to report.
            The floating button's own reach is deliberately UNCHANGED: the
            component hides it on exactly the routes this mount newly reaches,
            so no Create tool gains a fixed bottom-right button. That corner has
            documented collisions (see the .global-feedback-btn notes in
            global.css), and widening the button was never the ask.
            See tests/user-sim/74-right-click-feedback-reach.spec.js. */}
        <FeedbackButton />
      </ProModalProvider>
      </ProLayerProvider>
    </LoginPromptProvider>
  )
}
