import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, matchPath, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { takeExportReturn } from '../utils/exportReturn'
import { NAV_SECTIONS } from '../data/toolTree'
import { warmMenuArt } from './nav/menuModel'
import { DRIFT, LEAVING, driftingDown, makeTrail, turnedDown } from './nav/menuAim'
import { SEARCH_KEY } from '../config/shortcuts'
import { DASHBOARD_DESTINATION, NAV_DESTINATIONS, resolveNavOwner } from '../data/navigation'
import usePopover from '../hooks/usePopover'
import useExportDesign from '../hooks/useExportDesign'
import { useCloseOnBack, useInertBehind } from '../hooks/useCloseOnBack'
import { useBrandKitLaunch } from '../hooks/useBrandKitLaunch'
import { useProject } from '../contexts/ProjectContext'
import { useAuth } from '../contexts/AuthContext'
import { useLoginPrompt } from '../contexts/LoginPromptContext'
import { holdKeys } from '../utils/searchHold'
import { useSubscription } from '../contexts/SubscriptionContext'
import { isAdminEmail } from '../utils/constants'
import NavIcon from './NavIcon'
import { INTENT_MS, finePointer } from './nav/menuMoments'
import MegaMenu, { MenuFoot, MenuPhoneRows } from './nav/MenuIndex'
import ThemeChoice from './ThemeChoice'
import PhoneTabBar from './nav/PhoneTabBar'
import HeaderActions from './nav/HeaderActions'
import SearchWindow from './nav/SearchWindow'
import { useWarmSearch } from './nav/searchLoader'
import { useShortcutHint } from '../hooks/useShortcutHint'
import { AccountSwitcher, OfflineNote, SignOutRows } from './nav/AccountSwitcher'
import useOfflineGate from './nav/useOfflineGate'
import useBarFit from '../hooks/useBarFit'
import '../styles/menu-stage.css'
// `lazy` in this file is lazyRoute, not React's: if the file for an overlay
// failed to download, it waits for the recovery reload instead of crashing.
import { lazyRoute as lazy } from '../utils/lazyRoute'
import { lockScroll } from '../utils/scrollLock'
import { markScrollContainers } from '../utils/scrollContainment.js'
import { BrandLockup, BrandSymbol } from './BrandLogo'
import { initialsOf } from '../utils/initials.js'
import { readSessionHint } from '../utils/sessionHint'

// Overlays load the first time a visitor opens them.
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
// It NEVER wraps. From 1024 Search is a field, below that its icon. All five
// destinations are in the bar from 768. Under 768 the destinations live in the bottom tab bar and the menu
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
const SALES_PATHS = new Set(['/', '/home'])

// How long a pointer rests on a disabled Export before its hint appears.
const SWITCH_MS = 150
// Coming to rest on another name while a menu is open is a choice, so its menu need not wait that long.
const SETTLE_MS = 70
// A pointer that slips off the panel has this long to come back before the menu goes.
const LEAVE_MS = 160
// Where the pointer last moved to. Kept out here because each page draws its own bar.
let lastPoint = null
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

// The current page's tab flares into the page on two small feet.
const FEET = <><span className="pnav-foot pnav-foot--l" aria-hidden="true" /><span className="pnav-foot pnav-foot--r" aria-hidden="true" /></>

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
  const { projects, openForExport } = useProject()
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
  const owner = resolveNavOwner(location.pathname)

  // What Export does here. On a project page it exports that project; on the
  // dashboard there is no selected project, so it has nothing to act on; on
  // tool pages it exports the same live preview the dialog reads.
  const projectId = matchPath('/projects/:id', path)?.params.id
  const exportTarget = projectId ? projects.find((p) => p.id === projectId) : null
  const canExport = projectId ? !!exportTarget : !onDashboard && !!exportDesign
  // On the dashboard the way on is the project edited last, by name.
  const latest = onDashboard ? projects.filter((p) => !p.archived).reduce((a, p) => (a && (a.updatedAt || 0) >= (p.updatedAt || 0) ? a : p), null) : null
  const exportHint = latest
    ? 'Open a project to export it.'
    : 'Start with a palette, then export it.'
  const [open, setOpen] = useState(null) // open mega-menu section id
  const [menu, setMenu] = useState(null) // 'account' | 'export' | 'pages' | null
  const [sheet, setSheet] = useState(false) // phone menu sheet
  const presentMenu = useMenuPresence(open)
  const presentSheet = useMenuPresence(sheet)
  const [panelEntrance, setPanelEntrance] = useState(true)
  const [sheetSection, setSheetSection] = useState('create')
  const [searchOpen, setSearchOpen] = useState(false)
  const closeSearch = useCallback(() => setSearchOpen(false), [])
  useWarmSearch()
  // Before paint, so the next key after the one that opened it is already held.
  useLayoutEffect(() => (searchOpen ? holdKeys({ onEscape: closeSearch }) : undefined), [searchOpen, closeSearch])
  const [exportOpen, setExportOpen] = useState(false)
  // The pick the dialog opens on, fixed when it opens so a re-render of the
  // header cannot move it.
  const [exportPreset, setExportPreset] = useState(null)
  // Content under the bar closes the current page's tab.
  const [under, setUnder] = useState(false)
  useEffect(() => {
    // The page's first 4px, watched rather than measured on every scroll.
    const top = document.createElement('div')
    top.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:4px;pointer-events:none'
    top.setAttribute('aria-hidden', 'true')
    document.body.append(top)
    const seen = new IntersectionObserver(([entry]) => setUnder(!entry.isIntersecting))
    seen.observe(top)
    return () => { seen.disconnect(); top.remove() }
  }, [])
  const navRef = useRef(null)
  useBarFit(navRef)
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
  // The pointer's recent path, and the name it is on with a swap still waiting.
  const trail = useRef(null)
  const reaching = useRef(null)
  // Every menu still waiting to open is called off, whichever clock it was waiting on.
  const clearIntent = useCallback(() => {
    clearTimeout(openTimer.current)
    openTimer.current = null
    clearTimeout(reaching.current?.settle)
    reaching.current = null
  }, [])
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
  const { triggerRef: allRef, popRef: allPopRef } = usePopover(menu === 'pages', closeAccountMenu, { arrowNav: true })
  const { triggerRef: accountBtnRef, popRef: accountPopRef } = usePopover(menu === 'account', closeAccountMenu, { arrowNav: true })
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
    // The bridge covers the strip between the names and the panel, across the panel's width, so the pointer
    // can cross the gap. It starts where the names end, so it never covers one. The panel's box comes from its offsets, not
    // getBoundingClientRect, so the entrance animation does not skew it.
    const placeBridge = (panel) => {
      const bridge = bridgeRef.current
      if (!bridge) return
      const names = document.querySelector('.pnav-dest--menu')?.getBoundingClientRect().bottom ?? 0
      const strip = Math.max(0, Math.min(18, panel.offsetTop - names))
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
  const avatarUrl = userProfile?.photoURL || ''
  const initialsStr = initials(userProfile, user)

  // Outside press or Escape closes the desktop menu and the popovers; the
  // search key opens search unless the visitor is typing in a field.
  useEffect(() => {
    const onPointer = (e) => {
      if (navRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return
      clearIntent()
      setOpen(null)
      setMenu(null)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        clearIntent()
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
        clearIntent()
        setOpen(null); setMenu(null); setSheet(false); setSearchOpen(true)
        return
      }
      if (e.key === SEARCH_KEY && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const el = e.target
        const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
        // The dashboard's own search takes the key there (it focuses its field).
        if (!typing && !document.getElementById('dc-q')) {
          e.preventDefault()
          clearIntent()
          setOpen(null); setMenu(null); setSheet(false); setSearchOpen(true)
        }
      }
    }
    trail.current ??= makeTrail()
    const onMove = (e) => {
      hoverLock.current = false
      lastPoint = { x: e.clientX, y: e.clientY }
      trail.current.add(e.clientX, e.clientY)
      const waiting = reaching.current
      if (!waiting) return
      if (e.clientY <= waiting.middle) waiting.reached = true
      clearTimeout(waiting.settle)
      waiting.settle = setTimeout(waiting.show, SETTLE_MS)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousemove', onMove, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousemove', onMove)
    }
  }, [clearIntent])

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
      clearIntent()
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
  }, [clearIntent])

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
  const clearClose = () => { clearTimeout(closeTimer.current); closeTimer.current = null; clearIntent() }
  useEffect(() => () => { clearTimeout(openTimer.current); clearTimeout(closeTimer.current); clearTimeout(reaching.current?.settle) }, [])
  const hoverOpen = (id, event) => {
    clearClose()
    clearIntent()
    if (!finePointer() || hoverLock.current || (open === id && openedBy.current === 'click')) return
    const show = () => {
      clearIntent()
      openedBy.current = 'hover'
      setPinnedMenu(false)
      setMenu(null)
      requestOpen(id)
    }
    // An open panel swaps to a neighbouring trigger only after a short dwell, so a pointer crossing
    // that trigger on its way to a row in the open panel does not replace the panel under it.
    if (openRef.current === id) return
    if (!openRef.current) { openTimer.current = setTimeout(show, INTENT_MS); return }
    // Still moving and still heading down when the wait is over: a slow line to a far picture. The swap then
    // waits for the pointer to stop here or turn down.
    const swap = () => {
      if (driftingDown(trail.current?.heading(DRIFT))) openTimer.current = setTimeout(swap, SETTLE_MS)
      else show()
    }
    openTimer.current = setTimeout(swap, SWITCH_MS)
    const box = event.currentTarget.getBoundingClientRect()
    const middle = box.top + box.height / 2
    trail.current?.add(event.clientX, event.clientY)
    reaching.current = { show, middle, bottom: box.bottom, into: trail.current?.heading(), reached: event.clientY <= middle }
  }
  const hoverLeave = (_event, wait = LEAVE_MS) => {
    clearIntent()
    clearClose()
    if (openedBy.current !== 'click') closeTimer.current = setTimeout(() => requestOpen(null), wait)
  }
  // Off a trigger but still on the bar: long enough to reach another trigger or the panel, then the menu goes.
  // Arriving is read from mouseover, not mouseenter: when a menu goes while the pointer is on it, React never
  // reports that the pointer left it, and so reports no enter for whatever is under the pointer next.
  const over = useRef(null)
  const triggerOver = (id, event) => {
    if (over.current === id) return
    over.current = id
    // The page changed under a pointer that never moved: it was clicked here, and nobody asked for a menu.
    if (lastPoint?.x === event.clientX && lastPoint.y === event.clientY) return
    hoverOpen(id, event)
  }
  const triggerLeave = (event) => {
    over.current = null
    const waiting = reaching.current
    if (waiting) {
      trail.current?.add(event.clientX, event.clientY)
      // Turned down into this name's menu before the wait was over: that is the menu wanted.
      if (event.clientY >= waiting.bottom - 1 && turnedDown(waiting.into, trail.current?.heading(LEAVING), waiting.reached)) waiting.show()
    }
    hoverLeave(event, REST_MS)
  }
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
  const toggleMenu = (which) => {
    // One account sheet on a phone, whichever button opens it.
    if (which === 'account' && window.matchMedia('(max-width: 767px)').matches) { toggleSheetFromBar(); return }
    setOpen(null)
    setMenu((cur) => (cur === which ? null : which))
  }
  const closeAll = () => { clearIntent(); clearClose(); requestOpen(null); setSheet(false); setMenu(null) }
  // THE FRONT DOOR of the guided brand kit (shared with the phone row on /tools): see hooks/useBrandKitLaunch.
  const launchBrandKit = useBrandKitLaunch(closeAll)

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
    if (exportTarget) openForExport(exportTarget.id)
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
    // Nothing pressed Export this time, so its button takes the focus first: closing the window gives it back there.
    document.querySelector('.pnav-export')?.focus({ preventScroll: true })
    openExport()
    setExportKit(exportBack)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exportBack, canExport])
  const onLogoClick = (e) => {
    if (logoTapGuarded()) {
      e.preventDefault()
      return
    }
    closeAll()
  }
  // The bottom bar's Tools and You tabs: each opens the sheet on its own section
  // and closes it when open. They never change which tab the route lights.
  const toggleSheetFromBar = (section = 'account') => {
    sheetOpener.current = document.activeElement
    setOpen(null); setMenu(null)
    setSheetSection(section)
    setSheet((cur) => !cur)
  }
  // Only RENDERED items belong in the keyboard ring: a display:none item takes
  // .focus() silently and ArrowDown would appear to do nothing.
  const megaItems = () => [...(menuRef.current?.querySelectorAll('[data-pnav-menuitem]') || [])]
    .filter((el) => el.getClientRects().length > 0)
  // The panel is rendered after </nav>, so these bridge Tab between a trigger
  // and its panel without moving markup. Nothing traps.
  const focusAfterTrigger = (id) => {
    // The next stop is whatever is drawn after this pair: the next word, or
    // past the last one the first control of the right side that is showing.
    const next = triggerRefs.current[id]?.closest('.pnav-dest')?.nextElementSibling?.querySelector('a[href], button')
    const firstAction = navRef.current?.querySelector('.pnav-actions :is(button, a[href]):not([disabled])')
    const target = next || firstAction || mobileBtnRef.current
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
      // The menu left behind closes: only the word in focus may have one open.
      if (open && open !== next.id) requestOpen(null)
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
    // Tools and Discover are grids of pictures, so left and right step along it and up and down change row.
    const grid = open === 'create' || open === 'discover'
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End', ...(grid ? ['ArrowLeft', 'ArrowRight'] : [])].includes(event.key)) return
    const items = megaItems()
    if (!items.length) return
    event.preventDefault()
    const current = items.indexOf(document.activeElement)
    if (grid && (event.key === 'ArrowDown' || event.key === 'ArrowUp') && current >= 0) {
      const from = items[current].getBoundingClientRect()
      const mid = from.left + from.width / 2
      const down = event.key === 'ArrowDown'
      const beyond = items.map((el) => ({ el, box: el.getBoundingClientRect() })).filter(({ box }) => (down ? box.top >= from.bottom - 6 : box.bottom <= from.top + 6))
      // Stay among the pictures (or the links beside them) while there is a row left to go to.
      const shelf = items[current].closest('.mx-shelf')
      const near = beyond.filter(({ el }) => el.closest('.mx-shelf') === shelf)
      const boxes = near.length ? near : beyond
      if (boxes.length) {
        const edge = down ? Math.min(...boxes.map(({ box }) => box.top)) : Math.max(...boxes.map(({ box }) => box.top))
        const away = ({ box }) => Math.abs(box.left + box.width / 2 - mid)
        boxes.filter(({ box }) => Math.abs(box.top - edge) < 12).sort((a, b) => away(a) - away(b))[0].el.focus()
      } else if (!down) triggerRefs.current[open]?.focus()
      return
    }
    if (event.key === 'Home') items[0].focus()
    else if (event.key === 'End') items[items.length - 1].focus()
    else {
      const delta = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1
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
  // While the account loads its place is held: neither the signed-in nor the signed-out version is right yet.
  const accountGroup = accountPending ? (
            <div className="pnav-sheet-group pnav-sheet-acct pnav-sheet-wait" role="status" aria-label="Loading your account">
              <div className="pnav-wait-id"><i /><span><i /><i /></span></div>
              {[0, 1, 2].map((row) => <div className="pnav-wait-row" key={row}><i /><i /></div>)}
            </div>
          ) : (
            <div className="pnav-sheet-group pnav-sheet-acct">
              {user ? (
                <div id="pnav-sheet-account">
                  <AccountSwitcher onDone={closeSheetAndRestoreFocus} />
                  <Link className="pnav-sheet-row" to="/settings" onClick={closeAll}>
                    <GearIcon /><span>Account and settings</span>
                  </Link>
                  {/* One plan row, always here, so nothing below it moves when the plan arrives. */}
                  {planKnown && isPro ? (
                    <Link className="pnav-sheet-row" to="/settings" state={planState} replace={onSettings} onClick={closeAll}>
                      <TagIcon /><span>Manage plan</span>
                    </Link>
                  ) : (
                    <Link className="pnav-sheet-row" to="/plans" aria-current={path === '/plans' ? 'page' : undefined} onClick={closeAll}>
                      <TagIcon /><span>{planKnown ? 'See what Pro adds' : 'Plans'}</span>
                    </Link>
                  )}
                  {isAdmin && (
                    <Link className="pnav-sheet-row" to="/admin" onClick={closeAll}>
                      <ShieldIcon /><span>Admin dashboard</span>
                    </Link>
                  )}
                </div>
              ) : (
                <div className="pnav-sheet-cta">
                  {!sheetOffline.online && <OfflineNote id={sheetOffline.noteId} />}
                  <button type="button" className="pnav-sheet-login" aria-haspopup="dialog" onClick={() => { if (sheetOffline.online) startLogin() }} {...sheetOffline.gate}>
                    Log in
                  </button>
                  <p className="pnav-sheet-note">Save brand kits and exports to your account.</p>
                  <button type="button" className="pnav-sheet-row pnav-sheet-signup" aria-haspopup="dialog" onClick={() => { if (sheetOffline.online) startSignup() }} {...sheetOffline.gate}>
                    <UserPlusIcon /><span>Create a free account</span>
                  </button>
                </div>
              )}
            </div>
          )
  return (
    <>
      <nav
        ref={navRef}
        className={'pnav' + (open || menu ? ' is-expanded' : '') + (under ? ' is-under' : '') + (path.startsWith('/create/') ? ' is-tool' : '')}
        aria-label="Primary"
        onMouseLeave={hoverLeave}
        onPointerEnter={warmMenuArt}
        onFocus={warmMenuArt}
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

          {/* Drawn only when larger text leaves no room for the page names (useBarFit). */}
          <div className="pnav-pop-wrap pnav-all">
            <button type="button" className="pnav-act" ref={allRef} aria-expanded={menu === 'pages'} aria-controls={menu === 'pages' ? 'pnav-pages' : undefined} onClick={() => toggleMenu('pages')}>
              Menu
              <Chevron />
            </button>
            {menu === 'pages' && (
              <div className="pop pnav-pop" ref={allPopRef} id="pnav-pages" role="group" aria-label="Pages" tabIndex={-1}>
                {[...NAV_DESTINATIONS, DASHBOARD_DESTINATION].map((dest) => (
                  <Link key={dest.id} className="pnav-pop-item" to={dest.to} aria-current={owner?.id === dest.id ? owner.current : undefined} onClick={closeAll}><span>{dest.label}</span></Link>
                ))}
              </div>
            )}
          </div>

          <div className="pnav-dests">
            {visibleSections.map((section, index) => {
              const dest = NAV_DESTINATIONS.find((d) => d.id === section.id)
              const here = owner?.id === section.id
              return (
                <div
                  key={section.id}
                  className={'pnav-dest pnav-dest--menu' + (here ? ' is-active' : '') + (open === section.id ? ' is-open' : '')}
                  onMouseOver={(event) => triggerOver(section.id, event)}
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
                  {FEET}
                </div>
              )
            })}

            <div className={owner?.id === 'plans' ? 'pnav-dest is-active' : 'pnav-dest'}>
              <Link className="pnav-dest-link" to="/plans" data-label="Plans" aria-current={owner?.id === 'plans' ? owner.current : undefined} onClick={closeAll}>
                <span className="pnav-label" data-copy="Plans"><span>Plans</span></span>
              </Link>
              {FEET}
            </div>

            <div className={owner?.id === 'dashboard' ? 'pnav-dest is-active' : 'pnav-dest'}>
              <Link className="pnav-dest-link" to={DASHBOARD_DESTINATION.to} data-label={DASHBOARD_DESTINATION.label} aria-current={owner?.id === 'dashboard' ? owner.current : undefined} onClick={closeAll}>
                <span className="pnav-label" data-copy={DASHBOARD_DESTINATION.label}><span>{DASHBOARD_DESTINATION.label}</span></span>
              </Link>
              {FEET}
            </div>

          </div>

          <HeaderActions
            path={path}
            menu={menu}
            onToggleMenu={toggleMenu}
            onCloseMenu={closeAccountMenu}
            search={{ open: searchOpen, shortcut, onOpen: openSearch }}
            exporter={{ show: !isSalesPage, canExport, hint: exportHint, latest, dialogOpen: exportOpen, onExport: openExport }}
            youRef={accountBtnRef}
            youPopRef={accountPopRef}
            account={{
              pending: accountPending,
              signedIn: !!user,
              sheetOpen: sheet && accountMode,
              current: owner?.id === 'account',
              pro: planKnown && isPro,
              avatarUrl,
              initials: initialsStr,
              onLogin: () => { if (menuOffline.online) startLogin() },
              gate: menuOffline.gate,
              offlineNote: menuOffline.online ? null : <OfflineNote id={menuOffline.noteId} />,
              menu: menu === 'account' && (
                <>
                  <AccountSwitcher onDone={closeAccountMenuAndRestoreFocus} />
                  <div className="pnav-pop-sep" />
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
                      <span>{isPro ? 'Manage plan' : 'See what Pro adds'}</span>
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
                </>
              ),
            }}
          />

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
      </nav>

      {activeSection && <div className="mx-shade" data-closing={!open || undefined} aria-hidden="true" />}
      {activeSection && (
        <div ref={bridgeRef} className="pnav-bridge" aria-hidden="true" onMouseOver={clearClose} onMouseLeave={hoverLeave} />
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
            {accountMode ? <div className="mx-tt"><h2 id="mx-sheet-title">Your account</h2></div> : <>
              {/* The tabs name the open menu, so the title is for screen readers. The open one does nothing when pressed. */}
              <h2 id="mx-sheet-title" className="sr-only">{sheetMenu?.label}</h2>
              <div className="pnav-acc-tabs" role="group" aria-label="Menus">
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
            </>}
            <button type="button" className="mx-close" aria-label="Close menu" onClick={closeSheet}><MenuGlyph open /></button>
          </div>
          {/* Keyed by section, so each one opens at its top. */}
          <div key={sheetSection} className={'mx-sheet-scroll' + (accountMode ? ' is-account' : '')}>
          {visibleSections.filter((section) => sheetSection === section.id).map((section) => (
            <div className="pnav-acc-panel" id="pnav-acc-panel" key={section.id}>
              <MenuPhoneRows section={section} showSoon={isAdmin} path={path} onPick={closeAll} />
            </div>
          ))}

          {accountMode ? <>
            {/* First here, where it is also first on screen, so Tab follows the eye. */}
            {accountGroup}
            <div className="pnav-sheet-group" role="group" aria-labelledby="pnav-sheet-lh">
              <p className="pnav-sheet-glabel" id="pnav-sheet-lh">Learn and help</p>
              <Link className="pnav-sheet-row" to="/learn" onClick={closeAll}><BookIcon /><span>Learn</span></Link>
              {/* Signed in, the account rows above hold the plan row, so only one of the two shows. */}
              {!accountPending && !user && <Link className="pnav-sheet-row" to="/plans" onClick={closeAll}><TagIcon /><span>Plans</span></Link>}
              <Link className="pnav-sheet-row" to="/learn/help" onClick={closeAll}><HelpIcon /><span>Help centre</span></Link>
              <Link className="pnav-sheet-row" to="/feedback" onClick={closeAll}><FeedbackIcon /><span>Send feedback</span></Link>
            </div>

          <div className="pnav-sheet-theme">
            <p className="pnav-pop-head">Theme</p>
            <ThemeChoice />
          </div>

          {/* The last row of the sheet. */}
          {accountPending && (
            <div className="pnav-sheet-group pnav-sheet-signout pnav-sheet-wait" aria-hidden="true">
              <div className="pnav-wait-row"><i /><i /></div>
            </div>
          )}
          {!accountPending && user && (
            <div className="pnav-sheet-group pnav-sheet-signout">
              <SignOutRows onDone={closeSheetAndRestoreFocus} />
            </div>
          )}
          </> : (
            /* Theme, help and the account live in You. Where the tabs are off the screen, this row goes there. */
            <button type="button" className="pnav-sheet-row pnav-sheet-toyou" onClick={() => { sheetRef.current?.querySelector('.mx-close')?.focus(); setSheetSection('account') }}>
              <GearIcon /><span>Your account</span>
            </button>
          )}
          </div>
          {sheetMenu && <MenuFoot section={sheetMenu} start={!user && !accountPending} onPick={closeAll} onBrandKit={launchBrandKit} />}
        </div>
        </>
      )}

      <PhoneTabBar
        owner={owner?.id || null}
        menuOpen={sheet}
        youCurrent={(sheet && accountMode) || owner?.id === 'account'}
        youPage={owner?.id === 'account'}
        toolsOpen={sheet && sheetSection === 'create'}
        onMenu={toggleSheetFromBar}
        onNavigate={closeAll}
        navigate={navigate}
        path={location.pathname}
      />

      {searchOpen && (
        <SearchWindow onClose={closeSearch} />
      )}
      {exportOpen && (
        <Suspense fallback={null}>
          <ExportDialog onClose={() => setExportOpen(false)} preset={exportPreset} startKit={exportKit} projectId={exportTarget?.id} />
        </Suspense>
      )}
    </>
  )
}
