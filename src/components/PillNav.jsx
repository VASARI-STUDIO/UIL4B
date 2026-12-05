import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, matchPath, useLocation, useNavigate } from 'react-router-dom'
import { NAV_SECTIONS } from '../data/toolTree'
import { SEARCH_KEY } from '../config/shortcuts'
import { readLastPick, resolvePreset } from '../config/dialogExport'
import { localiseTools } from '../data/tools'
import { CREATE_TOOL_SEARCH, searchHints } from '../data/toolIndex'
// The Create pane is a miniature of the real style-guide export, read from the
// same gallery palette and the same inkFor/grade the exporter uses.
import { LIBRARY_LEAD } from '../data/libraryTotals'
import { inkFor, grade } from '../utils/styleGuideExport'
import usePopover from '../hooks/usePopover'
import useMediaQuery from '../hooks/useMediaQuery'
import useExportDesign from '../hooks/useExportDesign'
import { useCloseOnBack, useInertBehind } from '../hooks/useCloseOnBack'
import { BRAND_KIT_STEPS, guideEntry, isGuideActive, startGuide } from '../utils/brandKitGuide'
import { chooserDecision, workingStatus } from '../utils/brandKitChooser'
import { SESSION_DONE, SESSION_ON, markSession, readEditedAt, readSession } from '../utils/kitSession'
import { hasPendingSave } from '../utils/pendingSave'
import { getRecentIcons } from '../utils/recentIcons'
import { useProject } from '../contexts/ProjectContext'
import { useAuth } from '../contexts/AuthContext'
import { useLoginPrompt } from '../contexts/LoginPromptContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { useAppearance } from '../contexts/AppearanceContext'
import { useI18n } from '../contexts/I18nContext'
import { isAdminEmail } from '../utils/constants'
import NavIcon from './NavIcon'
import { INTENT_MS, MOMENT_OF, GALLERY_STEP_MS, faceByKey, facesAttr, finePointer, galleryRun, warmFaces } from './nav/menuMoments'
import ThemeChoice from './ThemeChoice'
import ThemeCycle from './nav/ThemeCycle'
import PhoneTabBar from './nav/PhoneTabBar'
import FoldersGlyph from './nav/FoldersGlyph'
import SpectrumNav from './SpectrumNav'
import { AccountSwitcher, OfflineNote, SignOutRows } from './nav/AccountSwitcher'
import useOfflineGate from './nav/useOfflineGate'
import { menuFootNote, menuPromo, menuStacks, menuViewAll } from './nav/menuModel'
// `lazy` in this file is lazyRoute, not React's: if the file for an overlay
// failed to download, it waits for the recovery reload instead of crashing.
import { lazyRoute as lazy } from '../utils/lazyRoute'
import { lockScroll } from '../utils/scrollLock'
import { markScrollContainers } from '../utils/scrollContainment.js'
import { BrandLockup, BrandSymbol } from './BrandLogo'
import { initialsOf } from '../utils/initials.js'
import { readSessionHint } from '../utils/sessionHint'

// Overlays are code-split: they load the first time a visitor opens them. The
// Discover pane's counts and suggested gallery too — they render only inside
// the open Discover menu, and the prompt count comes from a data module nothing
// else here imports.
const CommandPalette = lazy(() => import('./CommandPalette'))
const ExportDialog = lazy(() => import('./export/ExportDialog'))
const DiscoverCounts = lazy(() => import('./nav/DiscoverCounts'))
const DiscoverRecommended = lazy(() => import('./nav/DiscoverRecommended'))
const LearnRecommended = lazy(() => import('./nav/LearnRecommended'))

// THE APP HEADER — `UIL4B App.dc.html` lines 100-216, rebuilt to the file.
//
// One 64px row: wordmark · search · Create / Discover / Learn, then at the far
// end Export · Dashboard · Upgrade · theme · avatar. The theme switch sits
// directly left of the account control: the avatar signed in, "Log in" signed
// out. It NEVER wraps: below 1100px the search field becomes its icon, and
// below 900px Export and Dashboard keep their place as icon-only buttons.
//
// Below 768px it is the compact phone header: wordmark, search, Export, avatar,
// menu — with the bottom tab bar (Dashboard / Create / Discover / You), and
// the menu sheet for the rest (the theme switch lives there, in Appearance).
//
// The mega menus are ONE surface each (no card inside a tray): the columns,
// the promo content and the foot are separated by hairlines and space, never
// by boxes.
//
// Auth and subscription are READ here, to choose between the avatar and the
// sign-in affordances and to hide Upgrade from Pro accounts. Never written.
//
// State changes only in event handlers; effects attach listeners and nothing
// else, which keeps this off the set-state-in-effect advisory.

// Routes where there is nothing to export.
const SALES_PATHS = new Set(['/', '/home', '/plans', '/pricing'])

// How long a pointer rests on a disabled Export before its hint appears.
const HINT_DELAY_MS = 280
// A touch on the logo this soon after a route change is ignored.
const LOGO_GUARD_MS = 600
// Route history survives the header remount between tool and dashboard pages.
let lastRouteChange = 0

function Chevron() {
  return (
    <svg className="pnav-chev" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg className="pnav-search-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7.25" />
      <path d="m20 20-3.65-3.65" />
    </svg>
  )
}

// An upload tray: the glyph for Export.
function ExportIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 15V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M4 14v4.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V14" />
    </svg>
  )
}

function ArrowRight({ size = 13 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.5 12h15" />
      <path d="m13.5 6 6 6-6 6" />
    </svg>
  )
}

function MenuGlyph({ open }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      {open ? (
        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  )
}

function MeatballIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="1.75" />
      <circle cx="12" cy="12" r="1.75" />
      <circle cx="19" cy="12" r="1.75" />
    </svg>
  )
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6L12 3Z" />
    </svg>
  )
}

function TagIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12.6 2.6 21 11a2 2 0 0 1 0 2.8L13.8 21a2 2 0 0 1-2.8 0L2.6 12.6A2 2 0 0 1 2 11.2V4a2 2 0 0 1 2-2h7.2a2 2 0 0 1 1.4.6Z" />
      <circle cx="7.5" cy="7.5" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  )
}

function HelpIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.8-2.7 2.3-2.7 3.8" />
      <circle cx="12" cy="17.3" r=".5" fill="currentColor" stroke="none" />
    </svg>
  )
}

function FeedbackIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  )
}

function UserPlusIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="10" cy="8" r="4" />
      <path d="M3 20c1.3-3 3.9-4.5 7-4.5 1.3 0 2.5.3 3.5.8" />
      <path d="M18.5 14v6M15.5 17h6" />
    </svg>
  )
}

function LoginArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <path d="m10 17 5-5-5-5" />
      <path d="M15 12H3" />
    </svg>
  )
}

// The search placeholder's cycling terms are SELECTED FROM THE REGISTRY, never
// typed: a hand-kept list advertised "palette builder" and "contrast checker"
// that returned No results. searchHints() is the homepage hero's rule on the
// same derived index.
function useSearchHints() {
  const { t } = useI18n()
  return useMemo(() => searchHints(localiseTools(t).filter((tl) => !tl.soon)), [t])
}

const TYPE_MS = 55
const ERASE_MS = 28
const HOLD_MS = 1100

// At rest "Search tools…". While hovered or focused it types the terms above.
// Never at load (the timer exists only while `active`), never under reduced
// motion (PillNav gates `active`), and never read by assistive technology (the
// field's accessible name is fixed). Every setState runs inside a timer.
function SearchPlaceholder({ active }) {
  const hints = useSearchHints()
  const [typed, setTyped] = useState('')
  const [term, setTerm] = useState(0)

  useEffect(() => {
    if (!active || !hints.length) return undefined
    let cancelled = false
    let timer
    const word = hints[term % hints.length]
    const step = (i, erasing) => {
      if (cancelled) return
      setTyped(word.slice(0, i))
      if (!erasing && i < word.length) timer = setTimeout(() => step(i + 1, false), TYPE_MS)
      else if (!erasing) timer = setTimeout(() => step(i, true), HOLD_MS)
      else if (i > 0) timer = setTimeout(() => step(i - 1, true), ERASE_MS)
      else setTerm(t => t + 1)
    }
    timer = setTimeout(() => step(0, false), TYPE_MS)
    return () => { cancelled = true; clearTimeout(timer); setTyped('') }
  }, [active, term, hints])

  if (!active) return <span className="pnav-search-ph">Search tools&hellip;</span>
  return (
    <span className="pnav-search-ph pnav-search-ph--typing" aria-hidden="true">
      {typed}
      <i className="pnav-search-caret" />
    </span>
  )
}

// Light / Dark / System, the same ThemeChoice /settings renders.
function ThemeSeg() {
  return (
    <div className="pnav-pop-row">
      <span className="pnav-pop-row-label">Theme</span>
      <ThemeChoice />
    </div>
  )
}

function initials(profile, user) {
  return initialsOf(profile?.displayName, user?.email)
}

// THE CREATE PANE'S PICTURE — a page of what an export looks like, set inside
// the pane layout. A miniature of page 2 of the real style guide, with the ink and ratio computed by the
// exporter's own inkFor and grade, so it cannot show a grade the export would
// not print.
function ExportPreview() {
  const palette = LIBRARY_LEAD.palette
  return (
    <div className="pnav-prev" aria-hidden="true">
      <div className="pnav-prev-page">
        <p className="pnav-prev-eyebrow">01 — Colour</p>
        <p className="pnav-prev-title">The palette</p>
        <div className="pnav-prev-grid">
          {palette.colors.map((hex, i) => {
            const { ink, ratio } = inkFor(hex)
            return (
              <div className="pnav-prev-sw" key={`${hex}-${i}`}>
                <span className="pnav-prev-chip" style={{ background: hex, color: ink }}>
                  {hex.toUpperCase()}
                </span>
                <span className="pnav-prev-meta">{grade(ratio)} · {ratio.toFixed(1)}:1</span>
              </div>
            )
          })}
        </div>
        <div className="pnav-prev-foot">
          <span>Colour</span>
          <span>Made with UI L4B</span>
        </div>
      </div>
    </div>
  )
}

// THE ONE MOUNT POINT FOR BOTH NAVS. `variant="spectrum"` renders the
// marketing nav; the prop is written at the call site, so no hook is ever
// called conditionally.
export default function PillNav({ variant }) {
  if (variant === 'spectrum') return <SpectrumNav />
  return <AppHeader />
}

function AppHeader() {
  const { user, userProfile, loading: authLoading } = useAuth()
  // Auth answers after the first paint. The empty avatar slot is held only for a
  // browser whose last session was signed in; with no hint the signed-out controls
  // show at once, so a visitor never sees a slot open and close.
  const [sessionLikely] = useState(readSessionHint)
  const accountPending = authLoading && sessionLikely
  const { openLogin } = useLoginPrompt()
  const { isPro, planKnown } = useSubscription()
  const { reducedMotion } = useAppearance()
  const { design, projects, loadProject } = useProject()
  const exportDesign = useExportDesign()
  const [searchHot, setSearchHot] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  // THE FRONT DOOR of the guided brand kit: a fresh start opens step one, a
  // running flow RESUMES at its first unfinished step. A plain <button>,
  // because staging state from a <Link onClick> arms the flow on a modified
  // click that never navigates (utils/handoffSlot.js).
  const brandKitEntry = guideEntry(design, {
    active: isGuideActive(),
    iconsTouched: getRecentIcons().length > 0,
  })
  const launchBrandKit = () => {
    closeAll()
    // Coming back to a kit after a gap asks first (the chooser on step one), even
    // when the walkthrough is already running and would resume.
    const chooser = chooserDecision({
      status: workingStatus(design, projects),
      arrival: 'brand-kit',
      flagActive: isGuideActive(),
      editedAt: readEditedAt(),
      session: readSession(),
      pendingSave: hasPendingSave(),
    })
    // A kit that is not asked about this time is the answer for this tab.
    if (chooser.eligible && !chooser.show && readSession() !== SESSION_DONE) markSession(SESSION_ON)
    startGuide()
    const toFirstStep = chooser.show || !brandKitEntry.resume
    const target = chooser.show ? BRAND_KIT_STEPS[0].path : brandKitEntry.path
    // Only the first step reads the arrival marker.
    const arrives = target === BRAND_KIT_STEPS[0].path
    navigate(target, {
      state: toFirstStep || arrives
        ? { ...(arrives ? { brandKitArrival: true } : null), ...(toFirstStep ? { openBrandKitCard: true } : null) }
        : null,
    })
  }
  const path = (location.pathname || '/').replace(/\/+$/, '') || '/'
  const isSalesPage = SALES_PATHS.has(path)
  const onDashboard = path === '/projects'
  // Manage plan from the menu while Settings is already open. A phone's Settings
  // keeps the open section in the history entry, so a push here would stack a
  // second section entry on the first and the bar's Back would loop between them.
  // It replaces the entry instead, and keeps `fromList` so the entry behind (the
  // list) is still what the bar steps back to.
  const onSettings = path === '/settings'
  const planState = { section: 'support', ...(onSettings && location.state?.fromList ? { fromList: true } : null) }
  // Below 900px the labels are hidden, so the icon buttons carry a title.
  const iconOnly = useMediaQuery('(max-width: 899px)')

  // What Export does here. On a project page it exports that project; on the
  // dashboard there is no selected project, so it has nothing to act on; on
  // tool pages it exports the same live preview the dialog reads.
  const projectId = matchPath('/projects/:id', path)?.params.id
  const exportTarget = projectId ? projects.find((p) => p.id === projectId) : null
  const canExport = projectId ? !!exportTarget : !onDashboard && !!exportDesign
  const exportHint = onDashboard
    ? 'Open a project to export it'
    : 'Nothing to export yet'
  const [hintOpen, setHintOpen] = useState(false)
  const hintTimer = useRef(null)
  const hintRef = useRef(null)
  const [open, setOpen] = useState(null) // open mega-menu section id
  const [menu, setMenu] = useState(null) // 'account' | null
  const [sheet, setSheet] = useState(false) // phone menu sheet
  const [sheetSection, setSheetSection] = useState('create')
  const [searchOpen, setSearchOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  // The pick the dialog opens on, fixed when it opens so a re-render of the
  // header cannot move it.
  const [exportPreset, setExportPreset] = useState(null)
  const navRef = useRef(null)
  const menuRef = useRef(null)
  const bridgeRef = useRef(null)
  const sheetRef = useRef(null)
  const mobileBtnRef = useRef(null)
  const closeTimer = useRef(null)
  // Opening or closing can move layout under a still cursor, and Chrome then
  // re-fires mouseenter on whatever trigger lands there. Hover-opens wait for a
  // real mousemove after any open/close.
  const hoverLock = useRef(false)
  // How the open menu was opened: a click on a hover-opened trigger pins it.
  const openedBy = useRef(null)
  // Mirror of `open` that is current before the next render, so a hover-open and a
  // click in the same frame decide against what was just requested.
  const openRef = useRef(null)
  const requestOpen = (next) => { openRef.current = next; setOpen(next) }
  // Escape returns focus to the trigger that owns the layer it closed.
  const triggerRefs = useRef({})
  // The signed-out menu and the phone sheet each point their sign-in rows at
  // their own offline note.
  const menuOffline = useOfflineGate()
  const sheetOffline = useOfflineGate()
  const closeAccountMenu = useCallback(() => setMenu(null), [])
  const { triggerRef: accountBtnRef, popRef: accountPopRef } = usePopover(menu === 'account', closeAccountMenu, { arrowNav: true })
  const stateRef = useRef({ open: null, menu: null, sheet: false })
  // The menu's moments (hover loops and their guards) are a separate sheet, fetched after
  // first paint and only where a fine pointer can hover. Until it lands, the rows rest.
  useEffect(() => {
    if (finePointer()) import('../styles/deferred/menu-moments.css')
  }, [])
  useEffect(() => {
    openRef.current = open
    stateRef.current.open = open
    stateRef.current.menu = menu
    stateRef.current.sheet = sheet
  }, [open, menu, sheet])

  // From 980px wide all three menus share one frame: centred in the viewport (its width
  // is CSS, about 90% of the viewport), wherever the trigger is, and opening from the same
  // point (CSS transform-origin). Below 980px the panel's left edge sits under the open trigger,
  // held 10px clear, and grows from the trigger. Placed after render and again on resize.
  useLayoutEffect(() => {
    if (!open) return undefined
    const place = () => {
      const panel = menuRef.current
      if (!panel) return
      const vw = window.innerWidth
      if (vw >= 980) {
        // Centred, but never to the right of the first trigger: on a wide screen the
        // frame then starts under the triggers, so a pointer going down from one
        // lands on the panel.
        const first = triggerRefs.current[NAV_SECTIONS[0].id]
        const centred = Math.max(24, (vw - panel.offsetWidth) / 2)
        const left = first ? Math.min(centred, Math.max(24, first.getBoundingClientRect().left)) : centred
        panel.style.left = `${left}px`
        panel.style.transformOrigin = ''
        placeBridge(panel)
        return
      }
      const trig = triggerRefs.current[open]
      if (!trig) return
      const tl = trig.getBoundingClientRect().left
      const left = Math.max(10, Math.min(tl, vw - 10 - panel.offsetWidth))
      panel.style.left = `${left}px`
      panel.style.transformOrigin = `${Math.max(0, tl - left)}px 0`
      placeBridge(panel)
    }
    // The bridge covers the strip between the bar and the panel, over the panel's own span.
    const placeBridge = (panel) => {
      const bridge = bridgeRef.current
      if (!bridge) return
      bridge.style.left = panel.style.left
      bridge.style.width = `${panel.offsetWidth}px`
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [open])

  useEffect(() => {
    lastRouteChange = Date.now()
  }, [location.key])

  // A navigation closes the mega panel, including Back and Forward, which no link click covers.
  const [panelKey, setPanelKey] = useState(location.key)
  if (panelKey !== location.key) {
    setPanelKey(location.key)
    setOpen(null)
  }

  // The Export hint is dismissible without moving focus, and its hover delay
  // never outlives the header.
  useEffect(() => {
    if (!hintOpen) return undefined
    let live = true
    // Beside Export it needs its own width, the 8px gap to the button and 2px
    // clear of Learn's box (whose own padding keeps the labels further apart).
    // Placed again whenever the header or the hint changes size, which covers a
    // webfont that lands after the hint opened.
    const placeHint = () => {
      const tip = hintRef.current
      if (!live || !tip || !navRef.current) return
      const button = tip.parentElement.getBoundingClientRect()
      const learn = triggerRefs.current.learn?.getBoundingClientRect()
      const leftEdge = learn?.right ?? navRef.current.getBoundingClientRect().left
      tip.classList.toggle('pnav-tip--below', button.left - leftEdge < tip.offsetWidth + 10)
    }
    placeHint()
    window.addEventListener('resize', placeHint)
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(placeHint) : null
    if (sizes) {
      if (navRef.current) sizes.observe(navRef.current)
      if (hintRef.current) sizes.observe(hintRef.current)
    }
    document.fonts?.ready?.then(placeHint)
    const onKey = (e) => { if (e.key === 'Escape') setHintOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => {
      live = false
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', placeHint)
      sizes?.disconnect()
    }
  }, [hintOpen])
  useEffect(() => () => clearTimeout(hintTimer.current), [])

  // A3 + A12: the phone sheet is a modal page. Back closes it, and the page
  // behind it is inert while it is open.
  const closeSheet = () => setSheet(false)
  useCloseOnBack(sheet, closeSheet)
  useInertBehind(sheet)

  const isAdmin = isAdminEmail(user?.email)
  const visibleSections = NAV_SECTIONS
  const avatarUrl = userProfile?.photoURL || ''
  const initialsStr = initials(userProfile, user)

  // Outside press or Escape closes the desktop menu and the popovers; the
  // search key opens search unless the visitor is typing in a field.
  useEffect(() => {
    const onPointer = (e) => {
      if (navRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return
      setOpen(null)
      setMenu(null)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        const { open: wasOpen, sheet: wasSheet } = stateRef.current
        setOpen(null); setSheet(false); setMenu(null)
        // The account popover handles its own Escape (usePopover, capture phase).
        if (wasOpen) triggerRefs.current[wasOpen]?.focus()
        else if (wasSheet) mobileBtnRef.current?.focus()
      }
      if (e.key === SEARCH_KEY && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const el = e.target
        const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
        if (!typing) {
          e.preventDefault()
          setOpen(null); setMenu(null); setSheet(false); setSearchOpen(true)
        }
      }
    }
    const onMove = () => { hoverLock.current = false }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousemove', onMove, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousemove', onMove)
    }
  }, [])

  // OTHER SURFACES CAN OPEN A MENU: dispatch a cancelable
  //   new CustomEvent('uil4b:open-menu', { detail: { section: 'create' }, cancelable: true })
  // on window. The header opens that section's mega menu (on a phone, the sheet
  // with that section expanded) and calls preventDefault(), so the sender knows
  // it was handled and does not run its own fallback.
  useEffect(() => {
    const onOpenMenu = (event) => {
      const id = event.detail?.section
      if (!NAV_SECTIONS.some((s) => s.id === id)) return
      event.preventDefault()
      setMenu(null)
      if (window.matchMedia('(max-width: 767px)').matches) {
        setOpen(null)
        setSheetSection(id)
        setSheet(true)
      } else {
        openedBy.current = 'click'
        hoverLock.current = true
        // A hover-leave close may still be pending from a pointer that just left the header.
        if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null }
        setSheet(false)
        setOpen(id)
      }
    }
    window.addEventListener('uil4b:open-menu', onOpenMenu)
    return () => window.removeEventListener('uil4b:open-menu', onOpenMenu)
  }, [])

  // Opened from the You tab, the sheet starts at the account group.
  useEffect(() => {
    if (sheet && sheetSection === 'account') document.getElementById('pnav-sheet-account')?.scrollIntoView({ block: 'start' })
  }, [sheet, sheetSection])

  // The sheet locks the page's scroll and keeps Tab inside itself. Its Close is
  // the header's menu button, which sits above the sheet and outside it, so the
  // ring is that button followed by the sheet's controls: Shift+Tab from the
  // first control reaches Close, and Tab from Close re-enters the sheet.
  useEffect(() => {
    if (!sheet) return
    const unlockScroll = lockScroll()
    const panel = sheetRef.current
    // The page is locked and Lenis stopped; marking the panel's scroll boxes lets the wheel still scroll them.
    const unmark = markScrollContainers(panel)
    const focusable = () => [...(panel?.querySelectorAll('button:not([disabled]),a[href]') || [])]
    focusable()[0]?.focus()
    const trap = (event) => {
      if (event.key !== 'Tab') return
      const closeBtn = mobileBtnRef.current
      const items = focusable()
      const ring = closeBtn && closeBtn.getClientRects().length > 0 ? [closeBtn, ...items] : items
      const at = ring.indexOf(document.activeElement)
      // Focus in another layer (a dialog opened from the sheet) is not ours.
      if (at < 0) return
      const last = ring.length - 1
      let next
      if (event.shiftKey) next = at === 0 ? last : (ring[0] === closeBtn && at === 1 ? 0 : null)
      else next = at === last ? 0 : (ring[0] === closeBtn && at === 0 ? 1 : null)
      if (next === null || ring.length < 2) return
      event.preventDefault()
      ring[next].focus()
    }
    document.addEventListener('keydown', trap)
    return () => {
      document.removeEventListener('keydown', trap)
      unlockScroll()
      unmark()
    }
  }, [sheet])

  const clearClose = () => { if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null } }
  const hoverOpen = (id) => {
    clearClose()
    // Re-entering the trigger of a click-opened panel leaves it click-opened, so the next click closes it.
    if (open === id && openedBy.current === 'click') return
    if (hoverLock.current) return
    if (open === null) hoverLock.current = true
    openedBy.current = 'hover'
    setMenu(null)
    requestOpen(id)
  }
  // A click-opened panel stays until Escape, an outside press, its trigger or a navigation.
  const hoverLeave = () => {
    clearClose()
    if (openedBy.current === 'click') return
    closeTimer.current = setTimeout(() => setOpen(null), 120)
  }
  const toggle = (id) => {
    hoverLock.current = true
    setMenu(null)
    // Updaters must be pure, so the decision and the openedBy write happen here.
    const cur = openRef.current
    if (cur === id && openedBy.current === 'hover') {
      openedBy.current = 'click'
      return
    }
    openedBy.current = 'click'
    requestOpen(cur === id ? null : id)
  }
  const toggleMenu = (which) => { setOpen(null); setMenu((cur) => (cur === which ? null : which)) }
  const closeAll = () => { setOpen(null); setSheet(false); setMenu(null) }
  // Sign-in opens OVER the current page rather than navigating to /login.
  const startLogin = () => { closeAll(); openLogin() }
  // "Add account", below Log in in the account menu. The same sign-up form
  // Spectrum's "Create a free account" opens: the login popup in its signup
  // mode.
  const startSignup = () => { closeAll(); openLogin({ signup: true }) }
  const openSearch = () => { closeAll(); setSearchOpen(true) }
  // On a project page the dialog holds that project, as the page's own export
  // action does.
  const openExport = () => {
    if (exportTarget) loadProject(exportTarget.id)
    closeAll()
    setExportPreset(resolvePreset(readLastPick()))
    setExportOpen(true)
  }
  // With nothing to export the button explains itself instead of opening the
  // dialog: a toast on a phone, where there is no hover, a hint beside the
  // button everywhere else.
  const pressExport = () => {
    if (canExport) { openExport(); return }
    if (window.matchMedia('(max-width: 767px)').matches) {
      window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message: exportHint, type: 'info' } }))
    } else {
      setHintOpen(true)
    }
  }
  const hintEnter = (e) => {
    if (canExport || e.pointerType !== 'mouse') return
    clearTimeout(hintTimer.current)
    hintTimer.current = setTimeout(() => setHintOpen(true), HINT_DELAY_MS)
  }
  const hintLeave = () => { clearTimeout(hintTimer.current); setHintOpen(false) }
  const onLogoClick = (e) => {
    if (window.matchMedia('(pointer: coarse)').matches && Date.now() - lastRouteChange < LOGO_GUARD_MS) {
      e.preventDefault()
      return
    }
    closeAll()
  }
  const openSheetAt = (sectionId) => {
    setOpen(null); setMenu(null)
    setSheetSection(sectionId)
    setSheet((cur) => !(cur && sheetSection === sectionId))
  }
  // Only RENDERED items belong in the keyboard ring: a display:none item takes
  // .focus() silently and ArrowDown would appear to do nothing.
  const megaItems = () => [...(menuRef.current?.querySelectorAll('[data-pnav-menuitem]') || [])]
    .filter((el) => el.getClientRects().length > 0)
  // The panel is rendered after </nav>, so these bridge Tab between a trigger
  // and its panel without moving markup. Nothing traps.
  const focusAfterTrigger = (id) => {
    const index = visibleSections.findIndex((s) => s.id === id)
    const next = visibleSections[index + 1]
    // After the last menu, the next stop is the first control of the right
    // cluster (Export, or Dashboard where there is no Export), in the order
    // they are drawn.
    const firstAction = navRef.current?.querySelector('.pnav-actions :is(button, a[href]):not([disabled])')
    const target = next ? triggerRefs.current[next.id] : firstAction || accountBtnRef.current || mobileBtnRef.current
    target?.focus()
  }
  const onTriggerKeyDown = (event, id, index) => {
    if (event.key === 'Tab' && !event.shiftKey && open === id) {
      const first = megaItems()[0]
      if (first) { event.preventDefault(); first.focus(); return }
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      const delta = event.key === 'ArrowRight' ? 1 : -1
      const next = visibleSections[(index + delta + visibleSections.length) % visibleSections.length]
      triggerRefs.current[next.id]?.focus()
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      openedBy.current = 'click'
      setMenu(null)
      setOpen(id)
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const items = megaItems()
        const target = event.key === 'ArrowDown' ? items[0] : items[items.length - 1]
        target?.focus()
      }))
    }
  }
  const onMenuKeyDown = (event) => {
    if (event.key === 'Tab') {
      const items = megaItems()
      if (!items.length || !open) return
      const active = document.activeElement
      if (event.shiftKey && active === items[0]) {
        event.preventDefault()
        triggerRefs.current[open]?.focus()
      } else if (!event.shiftKey && active === items[items.length - 1]) {
        event.preventDefault()
        const id = open
        setOpen(null)
        focusAfterTrigger(id)
      }
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    const items = megaItems()
    if (!items.length) return
    event.preventDefault()
    const current = items.indexOf(document.activeElement)
    if (event.key === 'Home') items[0].focus()
    else if (event.key === 'End') items[items.length - 1].focus()
    else {
      const delta = event.key === 'ArrowDown' ? 1 : -1
      items[(current + delta + items.length) % items.length].focus()
    }
  }

  // After a switch the popover closes and focus returns to the avatar, so a
  // keyboard user is not dropped on <body>. The switch dialog closes this menu
  // as it opens, so when a dialog is already up it keeps the focus it took.
  const closeAccountMenuAndRestoreFocus = () => {
    setMenu(null)
    requestAnimationFrame(() => {
      if (!document.querySelector('[role="dialog"]')) accountBtnRef.current?.focus()
    })
  }

  // The phone sheet's switcher hands focus back to the menu button instead.
  const closeSheetAndRestoreFocus = () => {
    closeAll()
    requestAnimationFrame(() => {
      if (!document.querySelector('[role="dialog"]')) mobileBtnRef.current?.focus()
    })
  }

  const activeSection = NAV_SECTIONS.find((s) => s.id === open) || null
  // Neither the signed-out controls nor Upgrade are right until the account is
  // known: a signed-in person would first see "Log in", a Pro subscriber
  // "Upgrade". Until then the account slot is an empty box the size of the avatar.
  const showUpgrade = !accountPending && planKnown && !isPro && path !== '/plans'

  return (
    <>
      <nav
        ref={navRef}
        className={'pnav' + (open || menu ? ' is-expanded' : '')}
        aria-label="Primary"
        onMouseLeave={hoverLeave}
      >
        <div className="pnav-inner">
          {/* The logo lockup, sized from .pnav-word's font-size so the phone
              header's 21px and the desktop 19px still set its height. It goes
              to the dashboard from every app page, and from the dashboard to
              the sales home page. The link's aria-label is its name; the SVG
              is decorative. */}
          <Link
            className="pnav-logo"
            to={onDashboard ? '/home' : '/projects'}
            onClick={onLogoClick}
            aria-label={onDashboard ? 'UI L4B, go to the home page' : 'UI L4B, go to your dashboard'}
          >
            <span className="pnav-word"><BrandLockup className="brand-logo-wide" /><BrandSymbol className="brand-logo-narrow" /></span>
          </Link>

          <div className={searchHot ? 'pnav-search is-hot' : 'pnav-search'}>
            <button
              type="button"
              className="pnav-search-field"
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              aria-label="Search UI L4B"
              onClick={openSearch}
              onPointerEnter={() => setSearchHot(true)}
              onPointerLeave={() => setSearchHot(false)}
              onFocus={() => setSearchHot(true)}
              onBlur={() => setSearchHot(false)}
            >
              <SearchIcon />
              <SearchPlaceholder active={searchHot && !reducedMotion} />
              <kbd className="pnav-search-kbd" aria-hidden="true">/</kbd>
            </button>
          </div>

          <div className="pnav-items">
            {visibleSections.map((section, index) => (
              <button
                key={section.id}
                type="button"
                className="pnav-trigger"
                ref={(el) => { if (el) triggerRefs.current[section.id] = el }}
                aria-expanded={open === section.id}
                // A disclosure of links (APG disclosure navigation), not a menu:
                // aria-expanded + aria-controls, no aria-haspopup.
                aria-controls={open === section.id ? 'pnav-mega' : undefined}
                onClick={() => toggle(section.id)}
                onMouseEnter={() => hoverOpen(section.id)}
                onKeyDown={(event) => onTriggerKeyDown(event, section.id, index)}
              >
                {section.label}
                <Chevron />
              </button>
            ))}
          </div>

          <div className="pnav-actions" aria-busy={accountPending || undefined}>
            {!isSalesPage && (
              <span
                className="pnav-act-wrap"
                onPointerEnter={hintEnter}
                onPointerLeave={hintLeave}
              >
                <button
                  type="button"
                  className="pnav-act pnav-export"
                  aria-haspopup="dialog"
                  aria-expanded={exportOpen}
                  aria-disabled={canExport ? undefined : 'true'}
                  aria-describedby={canExport ? undefined : 'pnav-export-hint'}
                  title={iconOnly && canExport ? 'Export' : undefined}
                  onClick={pressExport}
                  onFocus={(e) => { if (!canExport && e.currentTarget.matches(':focus-visible')) setHintOpen(true) }}
                  onBlur={() => setHintOpen(false)}
                >
                  <ExportIcon />
                  <span className="pnav-act-label">Export</span>
                </button>
                {!canExport && (
                  <span ref={hintRef} id="pnav-export-hint" role="tooltip" className={'pnav-tip' + (hintOpen ? ' is-open' : '')}>
                    {exportHint}
                  </span>
                )}
              </span>
            )}
            <Link
              className="pnav-act pnav-act--dash"
              to="/projects"
              aria-current={onDashboard ? 'page' : undefined}
              title={iconOnly ? 'Dashboard' : undefined}
              onClick={closeAll}
            >
              <FoldersGlyph size={16} />
              <span className="pnav-act-label" data-text="Dashboard">Dashboard</span>
            </Link>

            {/* The theme switch is the control directly left of the account
                one: before "Log in" signed out, before the avatar signed in
                (below, after Upgrade). */}
            {!user && !accountPending && (
              <>
                <ThemeCycle />
                <button type="button" className="pnav-login" aria-haspopup="dialog" onClick={startLogin}>
                  Log in
                </button>
              </>
            )}
            {/* A pill, as the app design draws it, and every upgrade CTA goes
                to /plans. */}
            {showUpgrade && (
              <Link className="pnav-upgrade" to="/plans" onClick={closeAll}>
                Upgrade
              </Link>
            )}

            {(user || accountPending) && <ThemeCycle />}

            {accountPending ? (
              <div className="pnav-pop-wrap">
                <span className="pnav-avatar-slot" aria-hidden="true" />
              </div>
            ) : user ? (
              <div className="pnav-pop-wrap">
                <button
                  type="button"
                  className="pnav-avatar-btn"
                  ref={accountBtnRef}
                  aria-expanded={menu === 'account'}
                  aria-controls={menu === 'account' ? 'pnav-account-pop' : undefined}
                  aria-label="Account and settings"
                  onClick={() => toggleMenu('account')}
                >
                  {avatarUrl ? (
                    <img className="pnav-avatar" src={avatarUrl} alt="" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="pnav-avatar" aria-hidden="true">{initialsStr}</span>
                  )}
                </button>
                {menu === 'account' && (
                  <div
                    className="pop pnav-pop pnav-pop--account"
                    ref={accountPopRef}
                    id="pnav-account-pop"
                    role="group"
                    aria-label="Account and settings"
                    tabIndex={-1}
                  >
                    <AccountSwitcher onDone={closeAccountMenuAndRestoreFocus} />
                    <div className="pnav-pop-sep" />
                    <p className="pnav-pop-head">Appearance</p>
                    <ThemeSeg />
                    <div className="pnav-pop-sep" />
                    <Link className="pnav-pop-item" to="/settings" onClick={closeAll}>
                      <GearIcon />
                      <span>Account and settings</span>
                    </Link>
                    {/* Which plan row is right is not known until the plan is. */}
                    {planKnown && (
                      <Link className="pnav-pop-item" to={isPro ? '/settings' : '/plans'} state={isPro ? planState : undefined} replace={isPro && onSettings} onClick={closeAll}>
                        <TagIcon />
                        <span>{isPro ? 'Manage plan' : 'Upgrade to Pro'}</span>
                      </Link>
                    )}
                    <Link className="pnav-pop-item" to="/learn/help" onClick={closeAll}>
                      <HelpIcon />
                      <span>Help centre</span>
                    </Link>
                    <Link className="pnav-pop-item" to="/feedback" onClick={closeAll}>
                      <FeedbackIcon />
                      <span>Send feedback</span>
                    </Link>
                    {isAdmin && (
                      <Link className="pnav-pop-item" to="/admin" onClick={closeAll}>
                        <ShieldIcon />
                        <span>Admin dashboard</span>
                      </Link>
                    )}
                    <div className="pnav-pop-sep" />
                    <SignOutRows onDone={closeAccountMenuAndRestoreFocus} />
                  </div>
                )}
              </div>
            ) : (
              // Signed out there is no avatar to open, so the same slot holds
              // the preferences and help this popover would otherwise carry.
              <div className="pnav-pop-wrap pnav-more-wrap">
                <button
                  type="button"
                  className="pnav-more"
                  ref={accountBtnRef}
                  aria-expanded={menu === 'account'}
                  aria-controls={menu === 'account' ? 'pnav-account-pop' : undefined}
                  aria-label="Menu"
                  onClick={() => toggleMenu('account')}
                >
                  <MeatballIcon />
                </button>
                {menu === 'account' && (
                  <div
                    className="pop pnav-pop"
                    ref={accountPopRef}
                    id="pnav-account-pop"
                    role="group"
                    aria-label="Settings and sign in"
                    tabIndex={-1}
                  >
                    {!menuOffline.online && <OfflineNote id={menuOffline.noteId} />}
                    <p className="pnav-pop-head">Appearance</p>
                    <ThemeSeg />
                    <div className="pnav-pop-sep" />
                    <Link className="pnav-pop-item" to="/learn/help" onClick={closeAll}>
                      <HelpIcon />
                      <span>Help centre</span>
                    </Link>
                    <Link className="pnav-pop-item" to="/feedback" onClick={closeAll}>
                      <FeedbackIcon />
                      <span>Send feedback</span>
                    </Link>
                    <div className="pnav-pop-sep" />
                    <Link className="pnav-pop-item" to="/plans" onClick={closeAll}>
                      <TagIcon />
                      <span>Pricing</span>
                    </Link>
                    <button type="button" className="pnav-pop-item" aria-haspopup="dialog" onClick={() => { if (menuOffline.online) startLogin() }} {...menuOffline.gate}>
                      <LoginArrowIcon />
                      <span>Log in</span>
                    </button>
                    <button type="button" className="pnav-pop-item pnav-pop-signup" aria-haspopup="dialog" onClick={() => { if (menuOffline.online) startSignup() }} {...menuOffline.gate}>
                      <UserPlusIcon />
                      <span>Create a free account</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              className="pnav-mobile"
              ref={mobileBtnRef}
              aria-label={sheet ? 'Close menu' : 'Open menu'}
              aria-expanded={sheet}
              onClick={() => setSheet((s) => !s)}
            >
              <MenuGlyph open={sheet} />
            </button>
          </div>
        </div>
      </nav>

      {activeSection && (
        <div ref={bridgeRef} className="pnav-bridge" aria-hidden="true" onMouseEnter={clearClose} onMouseLeave={hoverLeave} />
      )}
      {activeSection && (
        <MegaMenu
          ref={menuRef}
          section={activeSection}
          path={path}
          showSoon={isAdmin}
          onMouseEnter={clearClose}
          onMouseLeave={hoverLeave}
          onKeyDown={onMenuKeyDown}
          onPick={closeAll}
          onBrandKit={launchBrandKit}
          brandKitLabel={brandKitEntry.resume ? `Resume: ${brandKitEntry.step.label}` : null}
        />
      )}

      {sheet && (
        <div ref={sheetRef} className="pnav-sheet" role="dialog" aria-modal="true" aria-label="Menu">
          {/* Three segments, one open panel under them. The segments are the
              same 44px buttons at the same top on every tab, so switching
              never moves them; the open one does nothing when pressed. */}
          <div className="pnav-acc-tabs">
            {visibleSections.map((section) => {
              const expanded = sheetSection === section.id
              return (
                <button
                  key={section.id}
                  type="button"
                  className="pnav-acc-trigger"
                  aria-expanded={expanded}
                  aria-controls={expanded ? 'pnav-acc-panel' : undefined}
                  onClick={() => { if (!expanded) setSheetSection(section.id) }}
                >
                  {section.label}
                </button>
              )
            })}
          </div>
          {visibleSections.filter((section) => sheetSection === section.id).map((section) => {
            const promo = menuPromo(section)
            return (
              <div className="pnav-acc-panel" id="pnav-acc-panel" key={section.id}>
                {/* Live rows only: a phone menu lists what
                    opens. Soon rows show only in the desktop menu and /sitemap, and only to admins. */}
                {section.columns.flat().map((col) => {
                  const live = col.tools.filter((t) => !t.soon)
                  if (!live.length) return null
                  return (
                    <div className="pnav-acc-col" key={col.label}>
                      <p className="pnav-acc-colhead">{col.label}</p>
                      <div className="pnav-acc-grid">
                        {live.map((t) => (
                          <Link key={t.id} className="pnav-acc-link" to={t.route} data-hue={t.hue} onClick={closeAll}>
                            <span className="pnav-acc-ico" aria-hidden="true"><NavIcon id={t.icon} /></span>
                            <span className="pnav-acc-label">{t.label}</span>
                            {t.beta && <span className="beta-badge">Beta</span>}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )
                })}
                {section.id === 'discover' && (
                  <Suspense fallback={<div className="pnav-reco pnav-reco--wait" />}>
                    <DiscoverRecommended path={path} onPick={closeAll} />
                  </Suspense>
                )}
                {section.id === 'learn' && (
                  <Suspense fallback={<div className="pnav-reco pnav-reco--wait" />}>
                    <LearnRecommended path={path} onPick={closeAll} />
                  </Suspense>
                )}
                {section.id === 'create' ? (
                  <button type="button" className="pnav-acc-cta" onClick={launchBrandKit}>
                    {brandKitEntry.resume ? `Resume: ${brandKitEntry.step.label}` : promo.cta}
                    <ArrowRight />
                  </button>
                ) : (
                  <Link className="pnav-acc-cta" to={promo.href} onClick={closeAll}>
                    {promo.cta}
                    <ArrowRight />
                  </Link>
                )}
                <Link className="pnav-acc-all" to={section.viewAllHref} onClick={closeAll}>
                  {menuViewAll(section)} <ArrowRight size={12} />
                </Link>
              </div>
            )
          })}

          <div className="pnav-sheet-group">
            {!user && !accountPending && (
              <Link className="pnav-sheet-row" to="/plans" onClick={closeAll}>
                <TagIcon /><span>Pricing</span>
              </Link>
            )}
            <Link className="pnav-sheet-row" to="/learn/help" onClick={closeAll}>
              <HelpIcon /><span>Help centre</span>
            </Link>
            <Link className="pnav-sheet-row" to="/feedback" onClick={closeAll}>
              <FeedbackIcon /><span>Send feedback</span>
            </Link>
          </div>

          <div className="pnav-sheet-theme">
            <p className="pnav-pop-head">Appearance</p>
            <ThemeChoice />
          </div>

          {/* Not sticky: a sticky row would sit over the last row at 390.
              Signed in, the account lives under the avatar and the You tab;
              here it is one plain row. Signed out, "Start for free" opens the
              workspace, not a sign-up form: an account is asked for only on
              save or export. */}
          {/* While the account loads this group is absent: neither the signed-in
              nor the signed-out version is right yet. */}
          {!accountPending && (
            <div className="pnav-sheet-group">
              {user ? (
                <div id="pnav-sheet-account">
                  <AccountSwitcher onDone={closeSheetAndRestoreFocus} />
                  <Link className="pnav-sheet-row" to="/settings" onClick={closeAll}>
                    <GearIcon /><span>Account and settings</span>
                  </Link>
                  {isPro ? (
                    planKnown && (
                      <Link className="pnav-sheet-row" to="/settings" state={planState} replace={onSettings} onClick={closeAll}>
                        <TagIcon /><span>Manage plan</span>
                      </Link>
                    )
                  ) : showUpgrade && (
                    <Link className="pnav-sheet-row" to="/plans" onClick={closeAll}>
                      <TagIcon /><span>Upgrade to Pro</span>
                    </Link>
                  )}
                  <SignOutRows onDone={closeSheetAndRestoreFocus} />
                </div>
              ) : (
                <div className="pnav-sheet-cta">
                  {!sheetOffline.online && <OfflineNote id={sheetOffline.noteId} />}
                  <Link className="pnav-upgrade pnav-upgrade--block" to="/projects" onClick={closeAll}>
                    Start for free
                  </Link>
                  <button type="button" className="pnav-sheet-login" aria-haspopup="dialog" onClick={() => { if (sheetOffline.online) startLogin() }} {...sheetOffline.gate}>
                    Log in
                  </button>
                  <button type="button" className="pnav-sheet-row pnav-sheet-signup" aria-haspopup="dialog" onClick={() => { if (sheetOffline.online) startSignup() }} {...sheetOffline.gate}>
                    <UserPlusIcon /><span>Create a free account</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <PhoneTabBar
        signedIn={!!user}
        loading={accountPending}
        sheetSection={sheet ? sheetSection : null}
        createOpen={sheet && sheetSection === 'create'}
        onCreate={() => openSheetAt('create')}
        accountOpen={sheet && sheetSection === 'account'}
        onAccount={() => openSheetAt('account')}
        onSignIn={startLogin}
        onNavigate={closeAll}
      />

      {searchOpen && (
        <Suspense fallback={null}>
          <CommandPalette open onClose={() => setSearchOpen(false)} />
        </Suspense>
      )}
      {exportOpen && (
        <Suspense fallback={null}>
          <ExportDialog onClose={() => setExportOpen(false)} preset={exportPreset} projectId={exportTarget?.id} />
        </Suspense>
      )}
    </>
  )
}

// THE MEGA MENU — `UIL4B App.dc.html` lines 127-216, as ONE surface.
//
// No card inside the tray: the columns, the
// promo content and the foot sit on the one ground, divided by hairlines. The
// file's measures stay: 7px inset, 26px radius, page .98 under a 30px blur,
// 15px/13px column padding, 9.5px mono sentence-case labels at .16em, one-line
// rows with a 26px neutral tile and a 13.5px label, 8.5px mono badges at 8px
// radius on the right, and a foot of the section's own line and its view-all.
//
// It is a function component with a forwarded ref only in name: React 19
// passes `ref` as a prop.
function MegaMenu({ ref, section, path, showSoon, onMouseEnter, onMouseLeave, onKeyDown, onPick, onBrandKit, brandKitLabel }) {
  const stacks = menuStacks(section, { showSoon })
  const promo = menuPromo(section)
  // A row is marked only when it is the page the visitor is on: aria-current,
  // which the CSS draws. Hover and keyboard focus light a row separately, and an
  // open menu lights nothing by itself.
  const isHere = (t) => !!t.route && (path === t.route || path.startsWith(t.route + '/') || !!t.views?.includes(path))

  // THE READOUT. One row is "active" while the pointer is on it or keyboard focus
  // is in it; the foot's line then says what that row is for, and goes back to
  // the section's own line when nothing is. Tracked by delegation on the grid
  // (pointerover and focus bubble), not a handler per row. The section id rides
  // along so a row id both menus share (Font Gallery) cannot carry over.
  // `mode` rides along for the hover moments (nav/menuMoments.js): 'pointer' for a
  // fine pointer, 'key' for keyboard focus, null for anything that gets no moment.
  // The same handlers set it, so there is no second tracker.
  const [active, setActive] = useState({ section: section.id, id: null, mode: null })
  const activeId = active.section === section.id ? active.id : null
  const activeMode = active.section === section.id ? active.mode : null
  const rowOf = (el) => el?.closest?.('[data-row-id]')?.getAttribute('data-row-id') || null
  const setRow = (id, mode = null) => setActive((prev) => (
    prev.section === section.id && prev.id === id && prev.mode === (id ? mode : null)
      ? prev
      : { section: section.id, id, mode: id ? mode : null }
  ))
  // Nothing under the pointer: fall back to the row keyboard focus is in, or to none.
  const settleRow = (grid) => {
    const f = grid.contains(document.activeElement) ? document.activeElement : null
    setRow(rowOf(f), keyboardRow(f))
  }
  const keyboardRow = (el) => (el?.matches?.(':focus-visible') ? 'key' : null)
  const pointerMode = (e) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return null
    if (!finePointer()) return null
    // A pointer arriving on the row keyboard focus is already on keeps that moment.
    const row = e.target.closest?.('[data-row-id]')
    return row && row === document.activeElement ? keyboardRow(row) || 'pointer' : 'pointer'
  }
  const activeRow = activeId
    ? stacks.flat().flatMap((col) => col.tools).find((t) => t.id === activeId)
    : null
  const activeDesc = activeRow
    ? (section.id === 'create' ? CREATE_TOOL_SEARCH[activeRow.id]?.description : null) || activeRow.desc
    : null
  const readoutText = activeRow && activeDesc ? activeDesc : null

  // THE HOVER MOMENT. data-live goes on the active row: at once for keyboard focus,
  // INTENT_MS after a fine pointer arrives. Leaving or blurring clears it at once
  // (activeId changes), and the timer's cleanup drops a pending start.
  const [intentId, setIntentId] = useState(null)
  useEffect(() => {
    if (activeMode !== 'pointer' || !activeId) return undefined
    const t = setTimeout(() => setIntentId(activeId), INTENT_MS)
    return () => { clearTimeout(t); setIntentId(null) }
  }, [activeId, activeMode])
  const liveId = activeMode === 'key' ? activeId : activeMode === 'pointer' && intentId === activeId ? activeId : null

  // Faces for the name moments: warmed once, on the first menu open, and used only
  // once ready. data-faces on the root tells the CSS which are.
  const [faces, setFaces] = useState(facesAttr)
  const warms = section.id === 'create' || section.id === 'discover'
  useEffect(() => {
    if (!warms) return undefined
    let alive = true
    warmFaces().then(() => { if (alive) setFaces(facesAttr()) })
    return () => { alive = false }
  }, [warms])

  // Font Gallery: the name steps through the shuffled ready faces and loops while the
  // row is live. Going quiet resets it; a run of one face (reduced motion) just sets it.
  const [galleryFace, setGalleryFace] = useState(null)
  const galleryLive = liveId === 'font-gallery' && finePointer()
  useEffect(() => {
    if (!galleryLive) return undefined
    const run = galleryRun()
    let step = 0
    let timer = null
    const tick = () => {
      setGalleryFace(run[step % run.length].key)
      step += 1
      if (run.length > 1) timer = setTimeout(tick, GALLERY_STEP_MS)
    }
    if (run.length) timer = setTimeout(tick, 0)
    return () => { clearTimeout(timer); setGalleryFace(null) }
  }, [galleryLive])
  return (
    <div
      ref={ref}
      id="pnav-mega"
      className="pnav-menu"
      data-menu={section.id}
      data-faces={faces || undefined}
      role="region"
      aria-label={`${section.label} menu`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onKeyDown={onKeyDown}
    >
      <div className="pnav-menu-body">
        <div className="pnav-menu-cols">
          <div
            className="pnav-grid"
            data-cols={stacks.length}
            onPointerOver={(e) => { const id = rowOf(e.target); if (id) setRow(id, pointerMode(e)); else settleRow(e.currentTarget) }}
            onPointerLeave={(e) => settleRow(e.currentTarget)}
            onFocus={(e) => { const id = rowOf(e.target); if (id) setRow(id, keyboardRow(e.target)) }}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setRow(null) }}
          >
            {stacks.map((stack) => (
              <div className="pnav-colstack" key={stack[0].label}>
                {stack.map((col) => (
                  <div className="pnav-col" key={col.label}>
                    <p className="pnav-col-label">{col.label}</p>
                    <ul className="pnav-toollist">
                      {col.tools.map((t) => {
                        const moment = MOMENT_OF[t.id]
                        const face = moment === 'font-gallery' && t.id === liveId ? faceByKey(galleryFace) : null
                        return (
                        <li key={t.id}>
                          <Link
                            className="pnav-tool"
                            to={t.route}
                            data-soon={t.soon ? 'true' : undefined}
                            data-hue={t.hue}
                            data-row-id={t.id}
                            data-moment={moment}
                            data-live={moment && t.id === liveId ? '' : undefined}
                            aria-describedby={readoutText && t.id === activeId ? 'pnav-readout' : undefined}
                            aria-current={isHere(t) ? 'page' : undefined}
                            aria-label={t.soon ? `${t.label} (coming soon)` : t.beta ? `${t.label} (beta)` : undefined}
                            onClick={onPick}
                            data-pnav-menuitem
                          >
                            <span className="pnav-tool-ico" aria-hidden="true">
                              <NavIcon id={t.icon} moment={moment} />
                            </span>
                            <span className="pnav-tool-label">
                              {moment === 'font-pair'
                                // A real space between the words, so textContent stays "Font Pair".
                                ? <span className="pnav-tool-nm"><span className="w1">Font</span> <span className="w2">Pair</span></span>
                                : (
                                  <span
                                    className="pnav-tool-nm"
                                    data-face={face ? face.key : undefined}
                                    style={face ? { fontFamily: face.family, fontWeight: face.weight } : undefined}
                                  >{t.label}</span>
                                )}
                            </span>
                            {t.mins && <span className="pnav-tool-mins">{t.mins}</span>}
                            {t.soon && <span className="soon-badge">Soon</span>}
                            {!t.soon && t.beta && <span className="beta-badge">Beta</span>}
                            {isHere(t) && (
                              <span className="pnav-tool-here" aria-hidden="true">
                                <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg>
                              </span>
                            )}
                          </Link>
                        </li>
                        )
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <aside className="pnav-editorial" data-pane={section.id}>
            <div>
              <p className="pnav-editorial-title">{promo.title}</p>
              <p className="pnav-editorial-blurb">{promo.blurb}</p>
            </div>
            {section.id === 'create' && <ExportPreview />}
            {section.id === 'discover' && (
              <div className="pnav-dside">
                <Suspense fallback={<div className="pnav-dcounts pnav-dcounts--wait" />}>
                  <DiscoverCounts />
                </Suspense>
                <Suspense fallback={<div className="pnav-reco pnav-reco--wait" />}>
                  <DiscoverRecommended path={path} onPick={onPick} />
                </Suspense>
              </div>
            )}
            {section.id === 'learn' && (
              <div className="pnav-dside">
                <Suspense fallback={<div className="pnav-reco pnav-reco--wait" />}>
                  <LearnRecommended path={path} onPick={onPick} />
                </Suspense>
              </div>
            )}
            {section.id === 'create' ? (
              <button type="button" className="pnav-editorial-cta" onClick={onBrandKit} data-pnav-menuitem>
                <span>{brandKitLabel || promo.cta}</span>
                <ArrowRight />
              </button>
            ) : (
              <Link className="pnav-editorial-cta" to={promo.href} onClick={onPick} data-pnav-menuitem>
                <span>{promo.cta}</span>
                <ArrowRight />
              </Link>
            )}
          </aside>
        </div>
      </div>
      <div className="pnav-menu-foot">
        <p className="pnav-menu-foot-note pnav-menu-readout" id="pnav-readout">
          {readoutText ? <><b>{activeRow.label}</b>{' '}{readoutText}</> : menuFootNote(section)}
        </p>
        <Link className="pnav-menu-foot-link" to={section.viewAllHref} onClick={onPick} data-pnav-menuitem>
          <span>{menuViewAll(section)}</span>
          <ArrowRight size={12} />
        </Link>
      </div>
    </div>
  )
}
