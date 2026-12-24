import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, matchPath, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { takeExportReturn } from '../utils/exportReturn'
import { NAV_SECTIONS } from '../data/toolTree'
import { SEARCH_KEY } from '../config/shortcuts'
import { DASHBOARD_DESTINATION, NAV_DESTINATIONS, NAV_FOLDED_IDS, resolveNavOwner } from '../data/navigation'
import usePopover from '../hooks/usePopover'
import useMediaQuery from '../hooks/useMediaQuery'
import useExportDesign from '../hooks/useExportDesign'
import { useCloseOnBack, useInertBehind } from '../hooks/useCloseOnBack'
import { useBrandKitLaunch } from '../hooks/useBrandKitLaunch'
import { useProject } from '../contexts/ProjectContext'
import { useAuth } from '../contexts/AuthContext'
import { useLoginPrompt } from '../contexts/LoginPromptContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { isAdminEmail } from '../utils/constants'
import NavIcon from './NavIcon'
import { INTENT_MS, finePointer } from './nav/menuMoments'
import MegaMenu, { MenuFoot, MenuPhoneRows } from './nav/MenuIndex'
import ThemeChoice from './ThemeChoice'
import PhoneTabBar from './nav/PhoneTabBar'
import FoldersGlyph from './nav/FoldersGlyph'
import { useShortcutHint } from '../hooks/useShortcutHint'
import { jumpToSection } from './spectrum/usePageAnchors'
import { AccountSwitcher, OfflineNote, SignOutRows } from './nav/AccountSwitcher'
import useOfflineGate from './nav/useOfflineGate'
import { menuSheetCount } from './nav/menuModel'
import '../styles/menu-stage.css'
import '../styles/nav-bar.css'
import '../styles/deferred/menu-moments.css'
// `lazy` in this file is lazyRoute, not React's: if the file for an overlay
// failed to download, it waits for the recovery reload instead of crashing.
import { lazyRoute as lazy } from '../utils/lazyRoute'
import { lockScroll } from '../utils/scrollLock'
import { markScrollContainers } from '../utils/scrollContainment.js'
import { BrandLockup, BrandSymbol } from './BrandLogo'
import { initialsOf } from '../utils/initials.js'
import { readSessionHint } from '../utils/sessionHint'

// Overlays load the first time a visitor opens them.
const CommandPalette = lazy(() => import('./CommandPalette'))
const ExportDialog = lazy(() => import('./export/ExportDialog'))

// THE ONE HEADER, on every page (Home, Plans, Tools, tool pages, Dashboard).
//
// One 64px row at 768 and up (56px on a phone, --nav-h). Left: the wordmark
// (to /home), then Tools, Discover and Learn, each a link to its destination
// beside a 44px arrow that opens its mega menu, then Plans. Right: Search,
// Export (on tool and project pages, until it moves into the page), Dashboard,
// and the account control. The destinations and the route-owner come from
// data/navigation.js, so every page draws the same labels in the same order and
// at most one carries the active fill.
//
// It NEVER wraps. From 1100 to 1199 Search is its icon; from 768 to 1099 Learn
// and Plans fold into "More" (which also holds the sitemap, community and
// help). Under 768 the destinations live in the bottom tab bar and the menu
// sheet, and the bar keeps the wordmark, Search, Export and the account.
//
// The mega menus are ONE surface each (no card inside a tray): the columns,
// the promo content and the foot are separated by hairlines and space, never
// by boxes.
//
// Auth and subscription are READ here, to choose between the avatar and the
// sign-in affordances. Never written. Upgrade and the theme switch live in the
// account menu.
//
// State changes only in event handlers; effects attach listeners and nothing
// else, which keeps this off the set-state-in-effect advisory.

// Routes where there is nothing to export.
const SALES_PATHS = new Set(['/', '/home', '/plans', '/pricing'])

// How long a pointer rests on a disabled Export before its hint appears.
const HINT_DELAY_MS = 280
const SWITCH_MS = 150
// How long a hover-opened menu waits once the pointer rests elsewhere on the bar.
const REST_MS = 250
// A touch on the logo this soon after a route change is ignored.
const LOGO_GUARD_MS = 600
// Route history survives the header remount between tool and dashboard pages.
let lastRouteChange = 0

function logoTapGuarded() {
  return window.matchMedia('(pointer: coarse)').matches && Date.now() - lastRouteChange < LOGO_GUARD_MS
}

function useMenuPresence(value) {
  const [present, setPresent] = useState(value)
  if (value && value !== present) setPresent(value)
  useEffect(() => {
    if (value) return undefined
    const timer = setTimeout(() => setPresent(null), 150)
    return () => clearTimeout(timer)
  }, [value])
  return present
}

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

function BookIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H20v14H5.5A1.5 1.5 0 0 0 4 19.5z" />
      <path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3" />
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

// THE ONE MOUNT POINT. `variant` is accepted and ignored: the marketing
// pages that still pass it get the same header as the app.
export default function PillNav() {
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
  const { projects, loadProject } = useProject()
  const exportDesign = useExportDesign()
  const shortcut = useShortcutHint()
  const location = useLocation()
  const navType = useNavigationType()
  const navigate = useNavigate()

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
  // 1100 and up draws Learn and Plans in the bar; 768 to 1099 folds them into
  // More. Markup swaps (not CSS) so a hidden control is never in the tab order.
  const roomy = useMediaQuery('(min-width: 1100px)')
  const owner = resolveNavOwner(location.pathname)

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
  const [menu, setMenu] = useState(null) // 'account' | 'more' | null
  const [sheet, setSheet] = useState(false) // phone menu sheet
  const presentMenu = useMenuPresence(open)
  const presentSheet = useMenuPresence(sheet)
  const [panelEntrance, setPanelEntrance] = useState(true)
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
  const openTimer = useRef(null)
  const sheetOpener = useRef(null)
  const [pinnedMenu, setPinnedMenu] = useState(false)
  // Opening or closing can move layout under a still cursor, and Chrome then
  // re-fires mouseenter on whatever trigger lands there. Hover-opens wait for a
  // real mousemove after any open/close.
  const hoverLock = useRef(false)
  // How the open menu was opened: a click on a hover-opened trigger pins it.
  const openedBy = useRef(null)
  // Mirror of `open` that is current before the next render, so a hover-open and a
  // click in the same frame decide against what was just requested.
  const openRef = useRef(null)
  const requestOpen = (next) => { if (next) setPanelEntrance(!openRef.current); openRef.current = next; setOpen(next) }
  // Escape returns focus to the trigger that owns the layer it closed.
  const triggerRefs = useRef({})
  // The signed-out menu and the phone sheet each point their sign-in rows at
  // their own offline note.
  const menuOffline = useOfflineGate()
  const sheetOffline = useOfflineGate()
  const closeAccountMenu = useCallback(() => setMenu(null), [])
  const { triggerRef: accountBtnRef, popRef: accountPopRef } = usePopover(menu === 'account', closeAccountMenu, { arrowNav: true })
  const { triggerRef: moreBtnRef, popRef: morePopRef } = usePopover(menu === 'more', closeAccountMenu, { arrowNav: true })
  const stateRef = useRef({ open: null, menu: null, sheet: false })
  useEffect(() => {
    openRef.current = open
    stateRef.current.open = open
    stateRef.current.menu = menu
    stateRef.current.sheet = sheet
  }, [open, menu, sheet])

  // Every section shares a centred frame, placed after render and again on resize.
  useLayoutEffect(() => {
    if (!open) return undefined
    const place = () => {
      const panel = menuRef.current
      if (!panel) return
      const vw = window.innerWidth
      // clientWidth leaves out the scrollbar, as the bar's own centring does.
      panel.style.left = `${Math.max(vw >= 1100 ? 32 : 24, (document.documentElement.clientWidth - 1680) / 2)}px`
      panel.style.transformOrigin = '50% 0'
      placeBridge(panel)
    }
    // The bridge covers the strip between the bar and the panel (y 54 to 72 at 64px bar), across the
    // panel's width, so the pointer can cross the gap. The panel's box comes from its offsets, not
    // getBoundingClientRect, so the entrance animation does not skew it.
    const placeBridge = (panel) => {
      const bridge = bridgeRef.current
      if (!bridge) return
      const strip = 18
      bridge.style.left = `${panel.offsetLeft}px`
      bridge.style.width = `${panel.offsetWidth}px`
      bridge.style.top = `${panel.offsetTop - strip}px`
      bridge.style.height = `${strip}px`
      bridge.style.clipPath = ''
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
  // The visible label for the tools area is "Tools"; its id stays `create`.
  const visibleSections = useMemo(() => NAV_SECTIONS.map((section) => {
    const label = NAV_DESTINATIONS.find((d) => d.id === section.id)?.label
    return label ? { ...section, label } : section
  }), [])
  // Below 1100 the folded destinations (Learn, Plans) live in More, not the bar.
  // The phone sheet still lists every section.
  const barSections = useMemo(() => visibleSections.filter((section) => roomy || !NAV_FOLDED_IDS.includes(section.id)), [visibleSections, roomy])
  const avatarUrl = userProfile?.photoURL || ''
  const initialsStr = initials(userProfile, user)

  // Outside press or Escape closes the desktop menu and the popovers; the
  // search key opens search unless the visitor is typing in a field.
  useEffect(() => {
    const onPointer = (e) => {
      if (navRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return
      clearTimeout(openTimer.current)
      setOpen(null)
      setMenu(null)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        clearTimeout(openTimer.current)
        clearTimeout(closeTimer.current)
        const { open: wasOpen, sheet: wasSheet } = stateRef.current
        setOpen(null); setSheet(false); setMenu(null)
        // The account popover handles its own Escape (usePopover, capture phase).
        if (wasOpen) triggerRefs.current[wasOpen]?.focus()
        else if (wasSheet) mobileBtnRef.current?.focus()
      }
      // The advertised chord (Ctrl+K, ⌘K) opens the same search on every page. A page
      // with a hero command bar owns the chord itself (it focuses that bar), so this
      // stands down there and the two never both fire.
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
        if (document.querySelector('.hcmd-input')) return
        e.preventDefault()
        setOpen(null); setMenu(null); setSheet(false); setSearchOpen(true)
        return
      }
      if (e.key === SEARCH_KEY && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const el = e.target
        const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
        // The dashboard's own search takes the key there (it focuses its field).
        if (!typing && !document.getElementById('dc-q')) {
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
        sheetOpener.current = document.activeElement
        setOpen(null)
        setSheetSection(id)
        setSheet(true)
      } else {
        openedBy.current = 'click'
        hoverLock.current = true
        // A hover-leave close may still be pending from a pointer that just left the header.
        if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null }
        setSheet(false)
        setPanelEntrance(!openRef.current)
        openRef.current = id
        setPinnedMenu(true)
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

  // The sheet owns its close control, locks page scroll and keeps Tab inside.
  useEffect(() => {
    if (!sheet) return
    const unlockScroll = lockScroll()
    const panel = sheetRef.current
    const unmark = markScrollContainers(panel)
    const opener = sheetOpener.current || mobileBtnRef.current
    const focusable = () => [...(panel?.querySelectorAll('button:not([disabled]),a[href]') || [])].filter((el) => el.getClientRects().length)
    const initial = panel?.querySelector('.pnav-acc-trigger[aria-pressed="true"]') || focusable()[0]
    initial?.focus()
    const trap = (event) => {
      if (event.key !== 'Tab') return
      const items = focusable()
      const at = items.indexOf(document.activeElement)
      if (at < 0 || (event.shiftKey && at === 0) || (!event.shiftKey && at === items.length - 1)) {
        event.preventDefault()
        items[event.shiftKey ? items.length - 1 : 0]?.focus()
      }
    }
    document.addEventListener('keydown', trap)
    return () => {
      document.removeEventListener('keydown', trap)
      unlockScroll()
      unmark()
      requestAnimationFrame(() => {
        if (opener?.isConnected && !document.querySelector('[role="dialog"]:not([aria-hidden="true"])')) opener.focus()
      })
    }
  }, [sheet])

  // Entering the panel or its bridge also cancels a pending swap to another trigger.
  const clearClose = () => { clearTimeout(closeTimer.current); closeTimer.current = null; clearTimeout(openTimer.current); openTimer.current = null }
  const clearIntent = () => { clearTimeout(openTimer.current); openTimer.current = null }
  useEffect(() => () => { clearTimeout(openTimer.current); clearTimeout(closeTimer.current) }, [])
  const hoverOpen = (id) => {
    clearClose()
    clearIntent()
    if (!finePointer() || hoverLock.current || (open === id && openedBy.current === 'click')) return
    const show = () => {
      openedBy.current = 'hover'
      setPinnedMenu(false)
      setMenu(null)
      requestOpen(id)
    }
    // An open panel swaps to a neighbouring trigger only after a short dwell, so a pointer crossing
    // that trigger on its way to a row in the open panel does not replace the panel under it.
    if (openRef.current === id) return
    openTimer.current = setTimeout(show, openRef.current ? SWITCH_MS : INTENT_MS)
  }
  const hoverLeave = (_event, wait = 80) => {
    clearIntent()
    clearClose()
    if (openedBy.current !== 'click') closeTimer.current = setTimeout(() => requestOpen(null), wait)
  }
  // Off a trigger but still on the bar: long enough to reach another trigger or the panel, then the menu goes.
  const triggerLeave = (event) => hoverLeave(event, REST_MS)
  const toggle = (id) => {
    clearIntent()
    clearClose()
    hoverLock.current = true
    setMenu(null)
    const cur = openRef.current
    setPinnedMenu(true)
    if (cur === id && openedBy.current === 'hover') { openedBy.current = 'click'; return }
    openedBy.current = 'click'
    requestOpen(cur === id ? null : id)
  }
  const toggleMenu = (which) => { setOpen(null); setMenu((cur) => (cur === which ? null : which)) }
  const closeAll = () => { clearIntent(); clearClose(); requestOpen(null); setSheet(false); setMenu(null) }
  // THE FRONT DOOR of the guided brand kit (shared with the phone row on /tools): see hooks/useBrandKitLaunch.
  const launchBrandKit = useBrandKitLaunch(closeAll)

  // A same-page section link in More: close the menu, then jump through the
  // page's own scroll and move focus to the section's heading. The open menu
  // holds the scroll lock, so the jump waits a frame for it to release.
  const jumpToTry = (e) => {
    e.preventDefault()
    window.history.replaceState(window.history.state, '', '/home#try')
    closeAll()
    requestAnimationFrame(() => jumpToSection('try'))
  }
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
    // The header button asks for no file in particular: the dialog opens on the brand menu.
    setExportPreset(null)
    setExportKit('')
    setExportOpen(true)
  }
  // Back from the plans page opens Export again where it was left. The page's own design can arrive a moment after the page.
  const [exportBack, setExportBack] = useState('')
  const [exportKit, setExportKit] = useState('')
  useEffect(() => { setExportBack(takeExportReturn(location.pathname, navType === 'POP')) }, [location.key, location.pathname, navType])
  // Back pressed before the plans page has drawn: the router never left this page, so nothing above runs again.
  useEffect(() => {
    if (exportOpen) return undefined
    const onPop = () => { if (window.location.pathname === location.pathname) setExportBack(takeExportReturn(location.pathname, true)) }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [exportOpen, location.pathname])
  useEffect(() => {
    if (!exportBack || !canExport) return
    setExportBack('')
    openExport()
    setExportKit(exportBack)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exportBack, canExport])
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
    if (logoTapGuarded()) {
      e.preventDefault()
      return
    }
    closeAll()
  }
  // The bottom bar's You tab: opens the sheet on its account section (signed in
  // or out) and closes it when open. It never changes which tab the route lights.
  const toggleSheetFromBar = () => {
    sheetOpener.current = document.activeElement
    setOpen(null); setMenu(null)
    setSheetSection('account')
    setSheet((cur) => !cur)
  }
  // Only RENDERED items belong in the keyboard ring: a display:none item takes
  // .focus() silently and ArrowDown would appear to do nothing.
  const megaItems = () => [...(menuRef.current?.querySelectorAll('[data-pnav-menuitem]') || [])]
    .filter((el) => el.getClientRects().length > 0)
  // The panel is rendered after </nav>, so these bridge Tab between a trigger
  // and its panel without moving markup. Nothing traps.
  const focusAfterTrigger = (id) => {
    const index = barSections.findIndex((s) => s.id === id)
    const next = barSections[index + 1]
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
      const next = barSections[(index + delta + barSections.length) % barSections.length]
      triggerRefs.current[next.id]?.focus()
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      clearIntent()
      clearClose()
      openedBy.current = 'click'
      setPinnedMenu(true)
      setMenu(null)
      requestOpen(id)
      const trigger = event.currentTarget
      requestAnimationFrame(() => requestAnimationFrame(() => {
        // The panel takes two frames to render. If the person has already moved
        // on (a Tab into the panel), this late focus would yank them back to
        // the first row and the Tab order would loop over the opening rows.
        if (document.activeElement !== trigger) return
        const items = megaItems()
        const rows = items.filter((item) => item.hasAttribute('data-row-id'))
        const target = event.key === 'ArrowDown' ? rows[0] : rows.at(-1)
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

  const activeSection = NAV_SECTIONS.find((s) => s.id === presentMenu) || null
  const sheetMenu = NAV_SECTIONS.find((section) => section.id === sheetSection)
  const accountMode = sheetSection === 'account'
  // Neither the signed-out controls nor Upgrade are right until the account is
  // known: a signed-in person would first see "Log in", a Pro subscriber
  // "Upgrade". Until then the account slot is an empty box the size of the avatar.
  const showUpgrade = !accountPending && planKnown && !isPro && path !== '/plans'
  // Learn and Plans sit inside More below 1100; when the current section is one
  // of them the More trigger carries the active fill and names it.
  const foldedDestinations = NAV_DESTINATIONS.filter((d) => NAV_FOLDED_IDS.includes(d.id))
  const foldedHere = foldedDestinations.find((d) => d.id === owner?.id) || null

  return (
    <>
      <nav
        ref={navRef}
        className={'pnav' + (open || menu ? ' is-expanded' : '')}
        aria-label="Primary"
        onMouseLeave={hoverLeave}
      >
        <div className="pnav-inner">
          {/* The logo lockup, sized from .pnav-word's font-size. It goes to the
              home page from every screen; the dashboard is its own labelled
              link. The aria-label is its name; the SVG is decorative. */}
          <Link
            className="pnav-logo"
            to="/home"
            onClick={onLogoClick}
            aria-label="UI L4B, go to the home page"
          >
            <span className="pnav-word"><BrandLockup className="brand-logo-wide" /><BrandSymbol className="brand-logo-narrow" /></span>
          </Link>

          <div className="pnav-dests">
            {barSections.map((section, index) => {
              const dest = NAV_DESTINATIONS.find((d) => d.id === section.id)
              const here = owner?.id === section.id
              return (
                <div
                  key={section.id}
                  className={'pnav-dest pnav-dest--menu' + (here ? ' is-active' : '') + (open === section.id ? ' is-open' : '')}
                  onMouseEnter={() => hoverOpen(section.id)}
                  onMouseLeave={triggerLeave}
                >
                  <Link
                    className="pnav-dest-link pnav-dest-link--menu"
                    to={dest.to}
                    data-label={dest.label}
                    aria-current={here ? owner.current : undefined}
                    onClick={closeAll}
                  >
                    <span className="pnav-label" data-copy={dest.label}><span>{dest.label}</span></span>
                  </Link>
                  <button
                    type="button"
                    className="pnav-dest-arrow"
                    ref={(el) => { triggerRefs.current[section.id] = el }}
                    aria-label={`${dest.label} menu`}
                    aria-expanded={open === section.id}
                    data-pinned={open === section.id && pinnedMenu ? '' : undefined}
                    // A disclosure of links (APG disclosure navigation), not a menu:
                    // aria-expanded + aria-controls, no aria-haspopup.
                    aria-controls={open === section.id ? 'pnav-mega' : undefined}
                    onClick={() => toggle(section.id)}
                    onKeyDown={(event) => onTriggerKeyDown(event, section.id, index)}
                  >
                    <Chevron />
                  </button>
                </div>
              )
            })}

            {roomy ? (
              <div className={owner?.id === 'plans' ? 'pnav-dest is-active' : 'pnav-dest'}>
                <Link className="pnav-dest-link" to="/plans" data-label="Plans" aria-current={owner?.id === 'plans' ? owner.current : undefined} onClick={closeAll}>
                  <span className="pnav-label" data-copy="Plans"><span>Plans</span></span>
                </Link>
              </div>
            ) : (
              <div className={foldedHere ? 'pnav-dest is-active' : 'pnav-dest'}>
                <button
                  type="button"
                  className="pnav-dest-link pnav-dest-link--more"
                  ref={moreBtnRef}
                  data-label="More"
                  aria-expanded={menu === 'more'}
                  aria-controls={menu === 'more' ? 'pnav-more-pop' : undefined}
                  aria-label={foldedHere ? `More, current section ${foldedHere.label}` : 'More'}
                  onClick={() => toggleMenu('more')}
                >
                  <span className="pnav-label" data-copy="More"><span>More</span></span>
                  <Chevron />
                </button>
                {menu === 'more' && (
                  <div className="pop pnav-pop pnav-pop--more" ref={morePopRef} id="pnav-more-pop" role="group" aria-label="More" tabIndex={-1}>
                    {foldedDestinations.map((d) => (
                      <Link key={d.id} className="pnav-pop-item" to={d.to} aria-current={owner?.id === d.id ? owner.current : undefined} onClick={closeAll}>
                        <span>{d.label}</span>
                      </Link>
                    ))}
                    <div className="pnav-pop-sep" />
                    <Link className="pnav-pop-item" to="/home" onClick={closeAll}><span>Home</span></Link>
                    {(path === '/' || path === '/home') && (
                      <Link className="pnav-pop-item" to="/home#try" onClick={jumpToTry}><span>Try the tools</span></Link>
                    )}
                    <div className="pnav-pop-sep" />
                    <p className="pnav-pop-head">More from UI L4B</p>
                    <Link className="pnav-pop-item" to="/community" onClick={closeAll}><span>Community</span></Link>
                    <Link className="pnav-pop-item" to="/mobile" onClick={closeAll}><span>On mobile</span></Link>
                    <Link className="pnav-pop-item" to="/sitemap" onClick={closeAll}><span>Sitemap</span></Link>
                    <div className="pnav-pop-sep" />
                    <Link className="pnav-pop-item" to="/learn/help" onClick={closeAll}><span>Help</span></Link>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pnav-actions" aria-busy={accountPending || undefined}>
            <button
              type="button"
              className="pnav-find ui-pill-out"
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              aria-label="Search tools and guides"
              aria-keyshortcuts={shortcut === 'Ctrl K' ? 'Control+K' : 'Meta+K'}
              onClick={openSearch}
            >
              <SearchIcon />
              <span className="pnav-find-text">Search tools and guides</span>
              <kbd className="pnav-find-kbd" aria-hidden="true">{shortcut}</kbd>
            </button>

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
                  title={!roomy && canExport ? 'Export' : undefined}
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

            <div className={onDashboard || owner?.id === 'dashboard' ? 'pnav-dest pnav-dest--dash is-active' : 'pnav-dest pnav-dest--dash'}>
              <Link
                className="pnav-dest-link"
                to={DASHBOARD_DESTINATION.to}
                data-label={DASHBOARD_DESTINATION.label}
                aria-current={owner?.id === 'dashboard' ? owner.current : undefined}
                onClick={closeAll}
              >
                <FoldersGlyph size={16} />
                <span className="pnav-label" data-copy={DASHBOARD_DESTINATION.label}><span>{DASHBOARD_DESTINATION.label}</span></span>
              </Link>
            </div>

            {accountPending ? (
              <div className="pnav-pop-wrap">
                <span className="pnav-avatar-slot" aria-hidden="true" />
              </div>
            ) : user ? (
              <div className="pnav-pop-wrap">
                <button
                  type="button"
                  className={owner?.id === 'account' ? 'pnav-avatar-btn is-active' : 'pnav-avatar-btn'}
                  ref={accountBtnRef}
                  aria-expanded={menu === 'account'}
                  aria-controls={menu === 'account' ? 'pnav-account-pop' : undefined}
                  aria-label="Account and settings"
                  aria-current={owner?.id === 'account' ? 'page' : undefined}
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
              // Signed out the account control is a "Log in" pill that opens the
              // sign-in dialog directly, one click.
              <div className="pnav-pop-wrap">
                <button
                  type="button"
                  className="pnav-loginpill ui-pill-out"
                  ref={accountBtnRef}
                  aria-haspopup="dialog"
                  onClick={() => { if (menuOffline.online) startLogin() }}
                  {...menuOffline.gate}
                >
                  Log in
                </button>
                {!menuOffline.online && <OfflineNote id={menuOffline.noteId} />}
              </div>
            )}

            <button
              type="button"
              className="pnav-mobile"
              ref={mobileBtnRef}
              aria-label={sheet ? 'Close menu' : 'Open menu'}
              aria-expanded={sheet}
              onClick={() => { sheetOpener.current = mobileBtnRef.current; setSheetSection('create'); setSheet((s) => !s) }}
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
          key={activeSection.id}
          section={activeSection}
          closing={!open}
          entrance={panelEntrance}
          path={path}
          showSoon={isAdmin}
          onMouseEnter={clearClose}
          onMouseLeave={hoverLeave}
          onKeyDown={onMenuKeyDown}
          onPick={closeAll}
          onBrandKit={launchBrandKit}
        />
      )}

      {presentSheet && (
        <>
        <div className="mx-scrim" data-closing={!sheet || undefined} onClick={closeSheet} aria-hidden="true" />
        <div ref={sheetRef} className={'pnav-sheet mx-sheet' + (accountMode ? ' mx-sheet--account' : '')} data-closing={!sheet || undefined} inert={!sheet || undefined} aria-hidden={!sheet || undefined} role="dialog" aria-modal="true" aria-labelledby="mx-sheet-title">
          <div className="mx-sh-head">
            <div className="mx-tt">
              <h2 id="mx-sheet-title">{sheetMenu?.label || 'Your account'}</h2>
              {sheetMenu && <p className="mx-cnt">{menuSheetCount(sheetMenu)}</p>}
            </div>
            <button type="button" className="mx-close" aria-label="Close menu" onClick={closeSheet}><MenuGlyph open /></button>
          </div>
          {/* Three segments, one open panel under them. The segments are the
              same 44px buttons at the same top on every tab, so switching
              never moves them; the open one does nothing when pressed. */}
          <div className="pnav-acc-tabs" hidden={accountMode || undefined}>
            {visibleSections.map((section) => {
              const expanded = sheetSection === section.id
              return (
                <button
                  key={section.id}
                  type="button"
                  className="pnav-acc-trigger"
                  aria-pressed={expanded}
                  aria-expanded={expanded}
                  aria-controls={expanded ? 'pnav-acc-panel' : undefined}
                  onClick={() => { if (!expanded) setSheetSection(section.id) }}
                >
                  {section.label}
                </button>
              )
            })}
          </div>
          <div className={'mx-sheet-scroll' + (accountMode ? ' is-account' : '')}>
          {visibleSections.filter((section) => sheetSection === section.id).map((section) => (
            <div className="pnav-acc-panel" id="pnav-acc-panel" key={section.id}>
              <MenuPhoneRows section={section} showSoon={isAdmin} path={path} onPick={closeAll} />
            </div>
          ))}

          {accountMode ? (
            <div className="pnav-sheet-group" role="group" aria-labelledby="pnav-sheet-lh">
              <p className="pnav-sheet-glabel" id="pnav-sheet-lh">Learn and help</p>
              <Link className="pnav-sheet-row" to="/learn" onClick={closeAll}><BookIcon /><span>Learn</span></Link>
              <Link className="pnav-sheet-row" to="/plans" onClick={closeAll}><TagIcon /><span>Plans</span></Link>
              <Link className="pnav-sheet-row" to="/learn/help" onClick={closeAll}><HelpIcon /><span>Help centre</span></Link>
              <Link className="pnav-sheet-row" to="/feedback" onClick={closeAll}><FeedbackIcon /><span>Send feedback</span></Link>
            </div>
          ) : (
          <div className="pnav-sheet-group">
            {!user && !accountPending && (
              <Link className="pnav-sheet-row" to="/plans" onClick={closeAll}>
                <TagIcon /><span>Plans</span>
              </Link>
            )}
            <Link className="pnav-sheet-row" to="/learn/help" onClick={closeAll}>
              <HelpIcon /><span>Help centre</span>
            </Link>
            <Link className="pnav-sheet-row" to="/feedback" onClick={closeAll}>
              <FeedbackIcon /><span>Send feedback</span>
            </Link>
          </div>
          )}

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
            <div className="pnav-sheet-group pnav-sheet-acct">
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
                </div>
              ) : (
                <div className="pnav-sheet-cta">
                  {!sheetOffline.online && <OfflineNote id={sheetOffline.noteId} />}
                  {!accountMode && (
                    <Link className="pnav-upgrade pnav-upgrade--block" to="/projects" onClick={closeAll}>
                      Start for free
                    </Link>
                  )}
                  <button type="button" className="pnav-sheet-login" aria-haspopup="dialog" onClick={() => { if (sheetOffline.online) startLogin() }} {...sheetOffline.gate}>
                    Log in
                  </button>
                  {accountMode && <p className="pnav-sheet-note">Save brand kits and exports to your account.</p>}
                  <button type="button" className="pnav-sheet-row pnav-sheet-signup" aria-haspopup="dialog" onClick={() => { if (sheetOffline.online) startSignup() }} {...sheetOffline.gate}>
                    <UserPlusIcon /><span>Create a free account</span>
                  </button>
                </div>
              )}
            </div>
          )}
          {/* The last row of the sheet, whichever section it opened on. */}
          {!accountPending && user && (
            <div className="pnav-sheet-group pnav-sheet-signout">
              <SignOutRows onDone={closeSheetAndRestoreFocus} />
            </div>
          )}
          </div>
          {sheetMenu && <MenuFoot section={sheetMenu} phone onPick={closeAll} onBrandKit={launchBrandKit} />}
        </div>
        </>
      )}

      <PhoneTabBar
        owner={owner?.id || null}
        menuOpen={sheet}
        youCurrent={sheet && accountMode}
        onMenu={toggleSheetFromBar}
        onNavigate={closeAll}
        navigate={navigate}
        path={location.pathname}
      />

      {searchOpen && (
        <Suspense fallback={null}>
          <CommandPalette open onClose={() => setSearchOpen(false)} />
        </Suspense>
      )}
      {exportOpen && (
        <Suspense fallback={null}>
          <ExportDialog onClose={() => setExportOpen(false)} preset={exportPreset} startKit={exportKit} projectId={exportTarget?.id} />
        </Suspense>
      )}
    </>
  )
}
