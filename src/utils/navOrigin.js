// Where a visitor was when they opened a page, so a tool's Back can return there.
//
// Recorded at navigation time by App (never read from a URL param), kept in
// sessionStorage under `uil4b:origin:<destination path>` so a refresh keeps it
// and a new tab does not inherit it. Only in-app paths on the allow-list below
// are stored or returned, so a stored value can never become an open redirect.
// No file data or design content goes in: path, query, hash, label, scroll.
import { isLocalPath } from './localPath.js'

const PREFIX = 'uil4b:origin:'

// The places a tool can be opened from, in the words the Back control uses.
// A path that is not here is never recorded: the tool shows its default Back.
const PLACES = [
  { test: (p) => p === '/' || p === '/home', label: 'Home' },
  { test: (p) => p === '/tools', label: 'Tools' },
  { test: (p) => p === '/projects' || p === '/dashboard', label: 'Dashboard' },
  { test: (p) => p === '/discover' || p.startsWith('/discover/'), label: 'Discover' },
]

const norm = (p) => (p.length > 1 ? p.replace(/\/+$/, '') : p).toLowerCase()

export function placeLabel(pathname) {
  if (!isLocalPath(pathname)) return null
  const p = norm(pathname.split(/[?#]/)[0])
  return PLACES.find((x) => x.test(p))?.label || null
}

const memory = new Map()
function store(storage) {
  if (storage) return storage
  try { if (typeof sessionStorage !== 'undefined') return sessionStorage } catch { /* blocked */ }
  return { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) }
}

const keyFor = (to) => PREFIX + norm(String(to || ''))
const clean = (s, lead) => (typeof s === 'string' && s.length <= 500 && (s === '' || s.startsWith(lead)) && !/[\t\r\n\\]/.test(s) ? s : '')

// Check a stored or supplied origin; returns it rebuilt from known parts, or null.
export function validOrigin(o) {
  if (!o || typeof o !== 'object') return null
  const label = placeLabel(o.path)
  if (!label) return null
  const y = Number(o.scrollY)
  return {
    path: o.path.split(/[?#]/)[0],
    search: clean(o.search, '?'),
    hash: clean(o.hash, '#'),
    label,
    scrollY: Number.isFinite(y) && y > 0 ? Math.min(Math.round(y), 1e7) : 0,
  }
}

// Called when a visit to `to` starts from `from` (a router location). An origin
// that is not on the allow-list clears the old one, so a stale place never lingers.
export function recordOrigin(to, from, scrollY = 0, storage) {
  const s = store(storage)
  const origin = from && norm(from.pathname || '') !== norm(to) ? validOrigin({ ...from, path: from.pathname, scrollY }) : null
  try {
    if (origin) s.setItem(keyFor(to), JSON.stringify(origin))
    else s.removeItem(keyFor(to))
  } catch { /* storage full or blocked */ }
  return origin
}

export function readOrigin(to, storage) {
  try { return validOrigin(JSON.parse(store(storage).getItem(keyFor(to)) || 'null')) } catch { return null }
}

// A fresh visit (typed address, bookmark, another site) has no in-app past.
export function clearOrigins(storage) {
  const s = store(storage)
  try {
    const keys = []
    for (let i = 0; i < (s.length || 0); i++) { const k = s.key(i); if (k && k.startsWith(PREFIX)) keys.push(k) }
    keys.forEach((k) => s.removeItem(k))
    memory.clear()
  } catch { /* nothing to clear */ }
}

// What the Back control uses: { to, label, name, scrollY } or null for the default.
export function backTarget(origin) {
  const o = validOrigin(origin)
  if (!o) return null
  return { to: o.path + o.search + o.hash, label: `Back to ${o.label}`, name: o.label, scrollY: o.scrollY }
}

// The link state a Back control passes: the page it returns to restores its place
// from it (`navBack` is set even when the scroll was at the top).
export const backState = (target) => ({ navBack: true, ...(target?.scrollY ? { navRestore: target.scrollY } : {}) })

// Where a tool's Back goes for the tool at `pathname`: the recorded origin, else /tools.
export function backDestination(pathname, storage) {
  const t = backTarget(readOrigin(pathname, storage))
  return t
    ? { to: t.to, label: t.label, state: backState(t) }
    : { to: '/tools', label: 'Back to all tools', state: undefined }
}

// The scroll a page saved for a router location key, so Back can put it back.
const scrolls = new Map()
export const saveScroll = (key, y, height = 0) => { scrolls.set(key, { y: Math.max(0, Math.round(y) || 0), h: Math.max(0, Math.round(height) || 0) }); if (scrolls.size > 60) scrolls.delete(scrolls.keys().next().value) }
export const savedScroll = (key) => scrolls.get(key)?.y || 0
// The page height at that moment: Back holds the new page open to it so the position can be reached at once.
export const savedHeight = (key) => scrolls.get(key)?.h || 0

// Put the page back at `y`, then stop. `getY`/`setY` read and move the scroll;
// `onInput(stop)` registers the user-input listeners and returns their cleanup.
// Any wheel, touch, key or pointer press cancels it at once, so the visitor's
// own scroll is never undone. Returns a cancel function.
export function restoreScroll({ y, getY, setY, onInput, now = () => performance.now(), raf = requestAnimationFrame, caf = cancelAnimationFrame, ms = 600, patientMs = 5000, onDone }) {
  if (!(y > 0)) return () => {}
  const started = now()
  let reachedAt = null
  let handle = 0
  let done = false
  const stop = () => { if (done) return; done = true; caf(handle); off(); onDone?.() }
  const off = onInput(stop)
  const tick = () => {
    if (done) return
    if (Math.abs(getY() - y) > 2) setY(y)
    // A page still too short to reach `y` (its sections load as it grows) keeps trying up to
    // `patientMs`; once `y` has been reached, the usual window runs from that moment.
    if (reachedAt === null && Math.abs(getY() - y) <= 2) reachedAt = now()
    if (reachedAt === null ? now() - started >= patientMs : now() - reachedAt >= ms) { stop(); return }
    handle = raf(tick)
  }
  handle = raf(tick)
  return stop
}

// Whether the visitor scrolled, touched or pressed a key after the navigation that
// is landing now. A page that mounts late (a lazy route) installs its own restore
// after that input, so it asks here first and leaves the page where the visitor put it.
// A click or a history step marks the navigation; wheel, touch and key stamp the input.
let navAt = 0
let inputAt = 0
if (typeof window !== 'undefined') {
  const stamp = (set) => () => set(performance.now())
  window.addEventListener('click', stamp((t) => { navAt = t }), true)
  window.addEventListener('popstate', stamp((t) => { navAt = t }), true)
  ;['wheel', 'touchstart', 'keydown'].forEach((e) => window.addEventListener(e, stamp((t) => { inputAt = t }), { capture: true, passive: true }))
}
export const inputSinceNavigation = () => inputAt > navAt
