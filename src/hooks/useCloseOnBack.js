import { useEffect, useLayoutEffect, useRef } from 'react'

// THE BACK GESTURE CLOSES THE OVERLAY — the one history stack every overlay shares.
//
//   useCloseOnBack(open, onBack)
//
//   open    boolean. While true, the overlay owns one history entry.
//   onBack  called when the visitor presses Back (or swipes back) while the
//           overlay is open. Close the overlay in it; do not navigate. Return
//           false when it stays open (a step inside it), so Back still has it to close.
//
// useModalDialog and usePopover call useBackOnPhone below, so a sheet built on
// either closes on Back without asking. A component that also calls this hook
// gets one entry, not two.
//
// WHY. On a phone a sheet, a dialog or a full-screen menu looks like a page, so
// the system back gesture is how people try to leave it — and without this it
// left the site, or the tool, with whatever was in the overlay.
//
// HOW. Opening pushes one entry that carries the router's own state (so React
// Router still reads the same location and index) plus a STACK of overlay ids.
// Back pops it; the overlay whose id is no longer on the stack calls onBack, so
// one Back closes only the top overlay. Closing any other way takes the entry
// back off; overlays closing together come off in one go.
//
// WHEN. The entry goes on in a layout effect, in the same task that puts the
// overlay on screen. From a passive effect it came after the paint, 10ms later on
// a computer and 200ms on a slow phone, and a Back in between left the page.
//
// ONE OVERLAY HANDING OVER TO ANOTHER. history.back() is asynchronous, so a
// push made straight after it would be the entry that back() then pops. While
// a back() of ours is pending, a new overlay's push waits for it, and the
// popstate it produces is marked as ours and ignored by every overlay.
//
// CHANGING PAGE OR ADDRESS FROM AN OVERLAY. A push made while an overlay's
// entry is on top takes that entry's place, so no spare copy of the page is
// left behind. A replace keeps the overlay's marker, and the newer address is
// carried down to the entry underneath when the overlay's entry is left, through
// every overlay below it.
//
// CHANGING PAGE WHILE A STEP BACK IS PENDING. A push or replace made then
// (close the sheet, await something, navigate) is written over the current
// entry at once, so the router reads the new address, and is also remembered.
// The pending step leaves that entry; when it lands, the router is not told,
// and the remembered calls are made again on the entry underneath. A push from
// an overlay stacked on another uses the same route to take both entries off.
const PHONE_QUERY = '(max-width: 767px)'
const session = Math.random().toString(36).slice(2, 7)

let seq = 0
let pendingBacks = 0
let flushDue = false
let queued = []
let explicit = false
let carried = null
let held = []
let original = null
const released = new Set()
const shared = new Map()

const stackOf = (state) => state?.__overlays || []

function runQueued() {
  if (pendingBacks > 0 || flushDue) return
  const run = queued
  queued = []
  run.forEach((fn) => fn())
}

export function whenSettled(fn) {
  if (pendingBacks > 0 || flushDue) queued.push(fn)
  else fn()
}

// Takes every closed overlay off the top of the stack with one traversal.
function flush() {
  flushDue = false
  // The entry on top is already being left; the landing runs this again.
  if (pendingBacks > 0) return
  const stack = stackOf(window.history.state)
  let count = 0
  while (count < stack.length && released.has(stack[stack.length - 1 - count])) count += 1
  if (count) {
    pendingBacks += 1
    window.history.go(-count)
  } else runQueued()
}

function scheduleFlush() {
  if (flushDue) return
  flushDue = true
  queueMicrotask(flush)
}

function claim(onBack, extra) {
  const id = `ov-${session}-${++seq}`
  let alive = true
  let pushed = false
  const push = () => {
    if (!alive) return
    const prev = window.history.state || {}
    window.history.pushState({ ...prev, ...extra, __overlays: [...stackOf(prev), id] }, '')
    pushed = true
  }
  const onPop = (event) => {
    if (event.__overlaySelf || !pushed || stackOf(event.state).includes(id)) return
    pushed = false
    onBack()
  }
  window.addEventListener('popstate', onPop)
  whenSettled(push)
  return {
    // For an overlay that stayed open through a Back (busy, or a step inside it).
    restore: () => { if (alive && !pushed) whenSettled(push) },
    release: () => {
      alive = false
      window.removeEventListener('popstate', onPop)
      if (!pushed) return
      released.add(id)
      scheduleFlush()
    },
  }
}

function install() {
  const { history } = window
  const push = history.pushState
  const replace = history.replaceState
  original = { push, replace }

  // Written over the current entry now; made for real once the step back lands.
  const hold = (kind, state, title, url) => {
    replace.call(history, state, title, url)
    held.push({ kind, state, title, url: window.location.href })
  }

  history.pushState = function pushState(state, title, url) {
    if (pendingBacks > 0) return hold('push', state, title, url)
    const depth = stackOf(history.state).length
    if (!depth || stackOf(state).length) return push.call(history, state, title, url)
    if (depth === 1) return replace.call(history, state, title, url)
    hold('push', state, title, url)
    pendingBacks += 1
    history.go(-depth)
    return undefined
  }
  history.replaceState = function replaceState(state, title, url) {
    if (pendingBacks > 0) return hold('replace', state, title, url)
    const over = stackOf(history.state)
    if (!over.length) return replace.call(history, state, title, url)
    const rest = { ...state }
    delete rest.__overlays
    replace.call(history, { ...rest, __overlays: over }, title, url)
    carried = { state: rest, url: window.location.href, depth: over.length }
    return undefined
  }

  // Capture phase, so both run before the router reads the address.
  window.addEventListener('popstate', (event) => {
    const ours = pendingBacks > 0
    if (ours) {
      pendingBacks -= 1
      event.__overlaySelf = true
    }
    const under = stackOf(event.state)
    if (carried && under.length < carried.depth) {
      const { state, url } = carried
      carried = null
      // The same router index means the entry directly under the overlay.
      if (state.idx === event.state?.idx) {
        original.replace.call(history, under.length ? { ...event.state, ...state, __overlays: under } : state, '', url)
        // Another overlay's entry keeps its marker and hands the address on in turn.
        if (under.length) carried = { state, url, depth: under.length }
      }
    }
    if (!ours) return
    if (held.length) {
      // The router already shows where these calls lead, so it must not hear
      // of the step back.
      event.stopImmediatePropagation()
      const calls = held
      held = []
      // Through the wrappers: what is underneath may be another overlay's entry.
      calls.forEach((c) => history[`${c.kind}State`](c.state, c.title, c.url))
    }
    scheduleFlush()
  }, true)
}
if (typeof window !== 'undefined') install()

// An explicit hook speaks for whatever else opens in the same commit, so the
// automatic one below stands down.
function markExplicit() {
  explicit = true
  setTimeout(() => { explicit = false }, 0)
}

export function useCloseOnBack(open, onBack, extra) {
  const onBackRef = useRef(onBack)
  useEffect(() => { onBackRef.current = onBack }, [onBack])
  const extraRef = useRef(extra)

  useLayoutEffect(() => {
    if (!open || typeof window === 'undefined') return undefined
    markExplicit()
    const entry = claim(() => {
      if (onBackRef.current?.() === false) setTimeout(entry.restore, 0)
    }, extraRef.current)
    return entry.release
  }, [open])
}

// The entry a sheet or dialog gets on a phone without asking for one. `ref` is
// its panel: two hooks on the same panel share one entry.
export function useBackOnPhone(open, onBack, ref) {
  const onBackRef = useRef(onBack)
  useEffect(() => { onBackRef.current = onBack })

  useLayoutEffect(() => {
    if (!open || typeof window === 'undefined' || !window.matchMedia?.(PHONE_QUERY).matches) return undefined
    let alive = true
    let key = null
    // Waits for every effect in the commit, so an explicit hook is seen first.
    queueMicrotask(() => {
      if (!alive || explicit) return
      key = ref.current || {}
      let entry = shared.get(key)
      if (!entry) {
        entry = { users: 0 }
        entry.handle = claim(() => {
          onBackRef.current?.()
          setTimeout(() => entry.handle.restore(), 0)
        })
        shared.set(key, entry)
      }
      entry.users += 1
    })
    return () => {
      alive = false
      const entry = key && shared.get(key)
      if (!entry || --entry.users > 0) return
      shared.delete(key)
      entry.handle.release()
    }
  }, [open, ref])
}

// While a modal overlay is open, everything behind it is inert: no
// focus, no pointer, and assistive tech does not read the page under the sheet.
// `selector` defaults to the app's <main>. Pass the overlay's own open flag.
export function useInertBehind(open, selector = '#main') {
  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined
    const el = document.querySelector(selector)
    if (!el || el.hasAttribute('inert')) return undefined
    el.setAttribute('inert', '')
    return () => el.removeAttribute('inert')
  }, [open, selector])
}
