// Activation events for Vercel Web Analytics — the funnel, for everyone.
//
// The existing counters in utils/analytics.js write to Firestore, and only for
// a signed-in account, so a signed-out visitor, which is most of them,
// never appeared in the funnel at all. These go to Vercel Web Analytics
// through `track()`, which needs no account:
//
//   first_tool_used      the first real interaction inside any Create tool
//   first_copy_export    the first copy or export of a result (activation)
//   sign_up              a new account, email or Google
//   checkout_started     the embedded Stripe checkout asked for a session
//   upgrade_gate_shown   any Pro gate opened (one event, a gate id)
//   upgrade_gate_clicked a press on a gate's way to Pro, by the same gate id
//   tool_used            a tool was used, once per tool per tab
//   export_made          a copy or file was handed over (tool, kind, plan)
//   kit_exported         a brand kit file was handed over (kit)
//   preview_opened       a tool's preview was opened (tool, free or pro scene)
//   project_saved        a new project was saved (the tool it was saved from)
//   purchase_completed   the server confirmed a checkout (billing period)
//   search_empty         a search found nothing (the tool, never the words)
//
// "first_" events and tool_used fire once per tab, remembered in memory only. Nothing is
// written to the device for them, so they need no consent; the cost is that a
// returning visitor in a new tab counts again.
//
// NO PII, BY CONSTRUCTION. Properties pass an allowlist of keys, every value
// is a short string, number or boolean, and a string that looks like an email
// address is dropped. Nothing here reads the account. Custom events need a
// Vercel plan that includes them; on one that does not, track() is a no-op.
import { track } from '@vercel/analytics'

export const EVENTS = Object.freeze({
  firstToolUsed: 'first_tool_used',
  firstCopyExport: 'first_copy_export',
  signUp: 'sign_up',
  checkoutStarted: 'checkout_started',
  upgradeGateShown: 'upgrade_gate_shown',
  upgradeGateClicked: 'upgrade_gate_clicked',
  toolUsed: 'tool_used',
  exportMade: 'export_made',
  kitExported: 'kit_exported',
  previewOpened: 'preview_opened',
  projectSaved: 'project_saved',
  purchaseCompleted: 'purchase_completed',
  searchEmpty: 'search_empty',
})

// `from` names the surface a checkout was opened from (the export gallery).
const ALLOWED_KEYS = Object.freeze(['tool', 'kind', 'plan', 'gate', 'from', 'period', 'kit', 'scene'])
const MAX_LEN = 48
// `from` is a closed list of our own surfaces, never free text from a URL.
const FROM_VALUES = Object.freeze(['kit-gallery'])
// A scene is free or Pro. Its own name is never sent.
const SCENE_VALUES = Object.freeze(['free', 'pro'])

/** Only allowlisted keys, only short primitive values, never an address. */
export function cleanProps(props) {
  const out = {}
  if (!props || typeof props !== 'object') return out
  for (const key of ALLOWED_KEYS) {
    const v = props[key]
    if (key === 'from') { if (FROM_VALUES.includes(v)) out[key] = v; continue }
    if (key === 'scene') { if (SCENE_VALUES.includes(v)) out[key] = v; continue }
    if (typeof v === 'number' || typeof v === 'boolean') out[key] = v
    else if (typeof v === 'string' && v && !v.includes('@')) out[key] = v.slice(0, MAX_LEN)
  }
  return out
}

// ── What never leaves the browser ───────────────────────────────────────────

const OPT_OUT_KEY = 'vs-analytics-off'
let offInTab = false

/**
 * `?analytics=off` on any page turns analytics off for this browser, and
 * `?analytics=on` turns it back on. Only that choice is stored, and only when
 * someone makes it. Where storage is blocked it holds for the tab.
 */
export function readOptOut(search, storage) {
  const choice = new URLSearchParams(search || '').get('analytics')
  let off = choice === 'off'
  try {
    if (choice === 'off') storage.setItem(OPT_OUT_KEY, '1')
    else if (choice === 'on') storage.removeItem(OPT_OUT_KEY)
    else off = storage.getItem(OPT_OUT_KEY) === '1'
  } catch {
    // Storage blocked: the choice in the address still counts for this tab.
  }
  return off
}

// Read as the file loads, before the router can change the address.
if (typeof window !== 'undefined') {
  let storage = null
  try { storage = window.localStorage } catch { /* blocked */ }
  offInTab = readOptOut(window.location?.search, storage)
}

// Read at every send, so a tab that was already open stops as well.
function optedOut() {
  if (offInTab) return true
  try { return window.localStorage.getItem(OPT_OUT_KEY) === '1' } catch { return false }
}

/** 'off' or 'on' when this address asked for it, so the page can say it worked. */
export function optOutAsked(search) {
  const choice = new URLSearchParams(search || '').get('analytics')
  return choice === 'off' || choice === 'on' ? choice : null
}

/**
 * The address as it may be sent: no fragment, no project id or profile name, and
 * no query but utm_ tags. Checkout sessions, reset links, share links and typed searches all
 * live in the query. Null when it cannot be read, and then nothing is sent.
 */
export function cleanUrl(raw) {
  try {
    const url = new URL(raw)
    const kept = new URLSearchParams()
    for (const [key, value] of url.searchParams) {
      if (/^utm_[a-z_]+$/.test(key) && value && !value.includes('@')) kept.append(key, value.slice(0, 100))
    }
    const query = kept.toString()
    const path = url.pathname.replace(/^\/projects\/[^/]+/i, '/projects/[id]').replace(/^\/u\/[^/]+/i, '/u/[name]')
    return `${url.origin}${path}${query ? `?${query}` : ''}`
  } catch {
    return null
  }
}

/** Every page view and event passes through here last. Null sends nothing. */
export function beforeSend(event, { automated = typeof navigator !== 'undefined' && navigator.webdriver === true, off = optedOut() } = {}) {
  if (automated || off) return null
  const url = cleanUrl(event?.url)
  return url ? { ...event, url } : null
}
// What is handed to Vercel: it passes the event alone, whatever else it is called with.
export const analyticsBeforeSend = (event) => beforeSend(event)

// The plan export_made carries: App says which once the account's plan is known.
let currentPlan = null
export const setEventPlan = (plan) => { currentPlan = plan }
export const eventPlan = () => currentPlan

const GALLERIES = { palettes: 'palette-library', gradients: 'gradient-library', buttons: 'buttons', prompts: 'prompts' }

/** The tool or gallery an address belongs to, or 'other'. Never anything else from the address. */
export function toolFromPath(pathname) {
  const [, area, name] = /^\/(create|discover)\/([a-z-]{1,40})(?:\/|$)/.exec(String(pathname || '')) || []
  return (area === 'create' ? name : GALLERIES[name]) || 'other'
}

/** 'paid', 'trial', or nothing when the checkout says neither. */
export const purchaseKind = (paymentStatus) => ({ paid: 'paid', no_payment_required: 'trial' })[paymentStatus]

/**
 * export_made, for a copy or a file that has already landed. `what` is 'copy' or
 * the file's name, of which only the ending is kept. Anywhere but a tool or a
 * gallery sends nothing, unless the caller names the tool.
 */
export function exportMade(what, { tool = toolFromPath(globalThis.window?.location?.pathname), kit = '', send = track } = {}) {
  if (tool === 'other') return
  const kind = /\.([a-z0-9]{1,8})$/i.exec(what)?.[1].toLowerCase() || (what === 'copy' ? 'copy' : 'file')
  sendEvent(EVENTS.exportMade, { tool, kind, plan: eventPlan() }, { send })
  if (kit) sendEvent(EVENTS.kitExported, { kit }, { send })
}

function queueReady() {
  // <Analytics /> in main.jsx installs this same queue when it mounts, and
  // keeps an existing one (`if (window.va) return`). Installing it here means
  // an event raised before that mount is queued, not dropped.
  if (typeof window === 'undefined') return
  if (!window.va) {
    window.va = function va(...params) {
      if (!window.vaq) window.vaq = []
      window.vaq.push(params)
    }
    // Ahead of any event, so one raised before <Analytics /> mounts is filtered too.
    window.va('beforeSend', analyticsBeforeSend)
  }
}

export function sendEvent(name, props, { send = track } = {}) {
  try {
    queueReady()
    send(name, cleanProps(props))
    return true
  } catch {
    // Analytics never breaks the thing being measured.
    return false
  }
}

const sentThisTab = new Set()

// Earlier builds kept a `uil4b-event-once:` marker per event in localStorage.
// They are removed once per tab, so no browser keeps one.
const OLD_MARKER = 'uil4b-event-once:'
let oldMarkersCleared = false
export function clearOldMarkers(storage = null) {
  if (oldMarkersCleared && !storage) return
  oldMarkersCleared = true
  try {
    const store = storage || window.localStorage
    for (let i = store.length - 1; i >= 0; i--) {
      const key = store.key(i)
      if (key && key.startsWith(OLD_MARKER)) store.removeItem(key)
    }
  } catch {
    // Storage blocked or absent: there is nothing to remove.
  }
}

/** Once per tab, or once per `key` per tab. Returns whether it sent. */
export function sendOnce(name, props, { key = name, seen = sentThisTab, send = track } = {}) {
  clearOldMarkers()
  if (seen.has(key)) return false
  seen.add(key)
  return sendEvent(name, props, { send })
}
