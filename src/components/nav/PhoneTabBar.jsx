import { useLayoutEffect, useEffect, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import FoldersGlyph from './FoldersGlyph'
import { PHONE_TABS } from '../../data/navigation'

// THE PHONE BOTTOM BAR (design 13 Dec, §3.4). One bar, on every page at phone
// width, Home included: Tools, Discover, Dashboard, You. Tools is a link to
// /tools whose tap opens the sheet of tools (its "All tools" goes to the page);
// Discover and Dashboard are plain links; You opens the sheet on its account section, signed in or
// out (Learn, Plans and Help live in its "Learn and help" group).
//
// ONE NODE FOR THE WHOLE VISIT. PillNav is mounted by several page shells (the
// app shell, Home, /tools, Plans, the tool shells), so a bar drawn inside it
// would be torn down and rebuilt whenever a route crosses from one shell to
// another. The bar is drawn into its own element on <body>, in its own React
// root, created once. PillNav only publishes what the bar needs to know (which
// destination owns the route, whether the sheet is open, how to navigate).
// Links are real anchors with a click handler, because this root sits outside
// the router.
//
// Active tab: the route's owner only (resolveNavOwner, passed in by PillNav).
// You is current on Settings, and while the sheet is open on its account section
// (opened from You, not from the header Menu button). Learn, Plans and Home own no
// tab, so no tab is current there.
// Phones only (global.css and v3-shell.css hide it from 768).

const TABS = PHONE_TABS

const glyph = { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' }

function PaletteGlyph() {
  return (
    <svg {...glyph}>
      <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.9 1.8-1.9 0-.5-.2-.9-.5-1.3-.3-.3-.5-.8-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3Z" />
      <circle cx="7.6" cy="11.4" r="1" fill="currentColor" stroke="none" />
      <circle cx="9.6" cy="7.4" r="1" fill="currentColor" stroke="none" />
      <circle cx="14.4" cy="7.4" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

function CompassGlyph() {
  return (
    <svg {...glyph}>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.6 8.4-2.2 5-5 2.2 2.2-5 5-2.2Z" />
    </svg>
  )
}

function YouGlyph() {
  return (
    <svg {...glyph}>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c.8-3.6 3.5-5.5 7-5.5s6.2 1.9 7 5.5" />
    </svg>
  )
}

const GLYPHS = { create: PaletteGlyph, discover: CompassGlyph, dashboard: () => <FoldersGlyph size={20} /> }

// ── The store: what PillNav last told the bar ────────────────────────────────
let state = { owner: null, menuOpen: false, youCurrent: false, toolsOpen: false, youPage: false }
let actions = { navigate: null, onNavigate: null, onMenu: null, path: null }
// A tap that opens the sheet, waiting for its page: the path it was made on and its section.
let pendingMenu = null
const listeners = new Set()
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }
const getState = () => state
function setState(next) {
  if (next.owner === state.owner && next.menuOpen === state.menuOpen && next.youCurrent === state.youCurrent && next.toolsOpen === state.toolsOpen && next.youPage === state.youPage) return
  state = next
  listeners.forEach((fn) => fn())
}

// The browser keeps modified and non-primary clicks (new tab, copy link).
const plain = (event) => !(event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)

function go(event, to) {
  if (!plain(event)) return
  event.preventDefault()
  actions.onNavigate?.()
  // With the Menu sheet open its history entry is replaced, so Back from the
  // page does not land on the same path again.
  actions.navigate?.(to, state.menuOpen ? { replace: true } : undefined)
}

// Back moves the URL before the page shell it lands on has mounted. A tap in
// that gap would reach the shell on its way out and be lost with it, so it is
// held for the PillNav that renders the new path.
function tapMenu(section) {
  if (actions.path !== window.location.pathname) {
    pendingMenu = { path: window.location.pathname, section }
    return
  }
  actions.onMenu?.(section)
}

function tapTools(event) {
  if (!plain(event)) return
  event.preventDefault()
  tapMenu('create')
}

// With very large text on a narrow phone the four names are wider than the bar. They keep one line each and
// take the largest size that fits (--fit, read by nav-bar.css), with 6px between them.
function fitNames() {
  const names = [...host.querySelectorAll('.pnav-tab>span')]
  let fit = 1
  const watcher = new ResizeObserver(() => {
    const wide = names.reduce((sum, name) => sum + name.offsetWidth, 0) / fit
    const space = getComputedStyle(host)
    const room = host.clientWidth - parseFloat(space.paddingLeft) - parseFloat(space.paddingRight) - 6 * (names.length - 1)
    if (!wide || room <= 0) return
    const next = Math.floor(Math.min(1, room / wide) * 100) / 100
    if (Math.abs(next - fit) < 0.02) return
    fit = next
    host.style.setProperty('--fit', fit)
  })
  for (const box of [host, ...names]) watcher.observe(box)
  return () => watcher.disconnect()
}

function Bar() {
  const { owner, menuOpen, youCurrent, toolsOpen, youPage } = useSyncExternalStore(subscribe, getState, getState)
  useLayoutEffect(fitNames, [])
  return (
    <>
      {TABS.map((tab) => {
        const Glyph = GLYPHS[tab.id]
        const current = owner === tab.id && !youCurrent
        const tools = tab.id === 'create'
        return (
          <a
            key={tab.id}
            href={tab.to}
            className={'pnav-tab' + (current ? ' is-current' : '')}
            aria-label={tab.label}
            aria-current={current ? 'page' : undefined}
            aria-haspopup={tools ? 'dialog' : undefined}
            aria-expanded={tools ? toolsOpen : undefined}
            onClick={tools ? tapTools : (event) => go(event, tab.to)}
          >
            <Glyph />
            <span>{tab.label}</span>
          </a>
        )
      })}
      <button
        type="button"
        className={'pnav-tab pnav-tab--menu' + (youCurrent ? ' is-current' : '')}
        aria-current={youPage ? 'page' : undefined}
        aria-haspopup="dialog"
        aria-expanded={menuOpen && !toolsOpen}
        onClick={() => tapMenu('account')}
      >
        <YouGlyph />
        <span>You</span>
      </button>
    </>
  )
}

let host = null
let suppressed = false
const phoneQuery = '(max-width: 767px)'

// /login and /onboarding draw no PillNav, so they draw no bar. App calls this on
// every route change: on those routes the bar hides and `has-tabbar` comes off;
// anywhere else the next PillNav mount (below) puts both back.
// eslint-disable-next-line react-refresh/only-export-components -- a plain function the shell calls, not a component
export function suppressPhoneBar(on) {
  if (typeof document === 'undefined') return
  suppressed = on
  if (host) host.style.display = on ? 'none' : ''
  if (on) {
    document.documentElement.classList.remove('has-tabbar')
    document.getElementById('boot-tabs')?.remove()
  } else if (host) document.documentElement.classList.toggle('has-tabbar', window.matchMedia(phoneQuery).matches)
}

function ensureHost() {
  if (host || typeof document === 'undefined') return
  // Adopt the static copy the served shell drew (scripts/phone-bar-shell.mjs),
  // so the bar was there from first paint; React swaps its contents in one commit.
  host = document.getElementById('boot-tabs')
  if (host) {
    host.removeAttribute('id')
    host.removeAttribute('inert')
    host.removeAttribute('aria-hidden')
  } else {
    host = document.createElement('nav')
    host.className = 'pnav-tabs'
    host.setAttribute('aria-label', 'App sections')
    document.body.appendChild(host)
  }
  createRoot(host).render(<Bar />)

  // `has-tabbar` is the page's "a bar is reserving the foot" flag. It is on
  // whenever the bar can be seen (phone width), and off from 768 so wide pages
  // never reserve room for a bar that is not drawn.
  const root = document.documentElement
  const mq = window.matchMedia(phoneQuery)
  const sync = () => root.classList.toggle('has-tabbar', mq.matches && !suppressed)
  sync()
  mq.addEventListener('change', sync)

  // A virtual keyboard shrinks the visual viewport. The bar (and the room it
  // reserves) steps aside while it is up, so it never rides over the field.
  const vv = window.visualViewport
  if (vv) {
    const onResize = () => root.classList.toggle('tabbar-kb', window.innerHeight - vv.height > 150 && mq.matches)
    vv.addEventListener('resize', onResize)
  }
}

const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect

// Rendered by PillNav; draws nothing itself, only keeps the bar's node informed.
export default function PhoneTabBar({ owner, menuOpen, youCurrent = false, toolsOpen = false, youPage = false, onMenu, onNavigate, navigate, path }) {
  // Always the latest handlers, without re-rendering the bar.
  useBeforePaint(() => {
    actions = { navigate, onNavigate, onMenu, path }
  })
  // A tap held while this path's shell was mounting opens the sheet now.
  useBeforePaint(() => {
    if (pendingMenu === null) return
    const { path: tapped, section } = pendingMenu
    pendingMenu = null
    if (tapped === path) onMenu(section)
  }, [path])
  useBeforePaint(() => {
    // A PillNav is mounting, so this route has a bar.
    if (suppressed) suppressPhoneBar(false)
    ensureHost()
    setState({ owner, menuOpen, youCurrent, toolsOpen, youPage })
  }, [owner, menuOpen, youCurrent, toolsOpen, youPage])
  // A sheet that unmounted with its PillNav is closed; the owner stays until
  // the next PillNav publishes, so the bar never blanks between shells.
  useBeforePaint(() => () => setState({ owner: state.owner, menuOpen: false, youCurrent: false, toolsOpen: false, youPage: state.youPage }), [])
  return null
}
