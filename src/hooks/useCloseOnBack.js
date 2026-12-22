import { useEffect, useRef } from 'react'

// THE BACK GESTURE CLOSES THE OVERLAY — the one history stack every overlay shares.
//
//   useCloseOnBack(open, onBack)
//
//   open    boolean. While true, the overlay owns one history entry.
//   onBack  called when the visitor presses Back (or swipes back) while the
//           overlay is open. Close the overlay in it; do not navigate.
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
// ONE OVERLAY HANDING OVER TO ANOTHER. history.back() is asynchronous, so a
// push made straight after it would be the entry that back() then pops. While
// a back() of ours is pending, a new overlay's push waits for it, and the
// popstate it produces is marked as ours and ignored by every overlay.
//
// CHANGING PAGE OR ADDRESS FROM AN OVERLAY. A push made while an overlay's
// entry is on top takes that entry's place, so no spare copy of the page is
// left behind. A replace keeps the overlay's marker, and the newer address is
// carried down to the entry underneath when the overlay's entry is left.
const PHONE_QUERY = '(max-width: 767px)'
const session = Math.random().toString(36).slice(2, 7)

let seq = 0
let pendingBacks = 0
let flushDue = false
let queued = []
let explicit = false
let carried = null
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

  history.pushState = function pushState(state, title, url) {
    const leaving = stackOf(history.state).length > 0 && !stackOf(state).length
    return (leaving ? replace : push).call(history, state, title, url)
  }
  history.replaceState = function replaceState(state, title, url) {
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
    if (pendingBacks > 0) {
      pendingBacks -= 1
      event.__overlaySelf = true
    }
    if (carried && stackOf(event.state).length < carried.depth) {
      const { state, url } = carried
      carried = null
      // The same router index means the entry directly under the overlay.
      if (state.idx === event.state?.idx) window.history.replaceState(state, '', url)
    }
    if (event.__overlaySelf) queueMicrotask(runQueued)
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

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined
    markExplicit()
    return claim(() => onBackRef.current?.(), extraRef.current).release
  }, [open])
}

// The entry a sheet or dialog gets on a phone without asking for one. `ref` is
// its panel: two hooks on the same panel share one entry.
export function useBackOnPhone(open, onBack, ref) {
  const onBackRef = useRef(onBack)
  useEffect(() => { onBackRef.current = onBack })

  useEffect(() => {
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
