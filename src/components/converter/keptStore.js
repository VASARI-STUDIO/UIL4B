// What the File Converter holds while the visitor is somewhere else: added
// files, settings and results, so coming back shows them as they were.
//
// Memory only. Nothing here is written to disk or sent anywhere, so a reload or
// closing the tab forgets it all. It belongs to one account: signing out, or a
// different account signing in, releases everything.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { whenAuthSdk } from '../../utils/firebaseAccess'

// Files and results together. Leaving the page with more than this keeps none
// of it, rather than pin that much memory behind pages that don't use it.
export const KEPT_LIMIT_BYTES = 300 * 1024 * 1024

const kept = new Map()
const listeners = new Set()
let generation = 0 // bumped by every release; stale components stop writing
let owner = null // the account the files belong to; null is a signed-out visitor
let tooBig = false
let watching = false

function walk(value, seen, visit) {
  if (typeof value === 'string') { if (value.startsWith('blob:')) visit(value); return }
  if (!value || typeof value !== 'object' || seen.has(value)) return
  seen.add(value)
  if (value instanceof Blob) { visit(value); return }
  if (Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype) {
    Object.values(value).forEach(v => walk(v, seen, visit))
  }
}

/** Frees everything under `prefix` (all of it by default), object URLs included. */
export function releaseKept(prefix = '') {
  const seen = new Set()
  for (const [key, value] of kept) {
    if (!key.startsWith(prefix)) continue
    walk(value, seen, v => { if (typeof v === 'string') URL.revokeObjectURL(v) })
    kept.delete(key)
  }
}

function releaseAll() {
  releaseKept()
  generation += 1
  // Deferred: an account change can be noticed while React is rendering.
  queueMicrotask(() => listeners.forEach(tell => tell()))
}

/** Names the account now on this tab. A signed-out visitor's files follow them into their account. */
export function claimKept(uid) {
  const next = uid || null
  if (owner && owner !== next) releaseAll()
  owner = next
}

// Sign-out and account switches happen on other pages too, so the session is
// watched for as long as the tab lives. whenAuthSdk() waits for the app to load
// the SDK for its own reasons; this never makes it load.
export function watchAccount() {
  if (watching) return
  watching = true
  whenAuthSdk()
    .then(A => A.onAuthStateChanged(A.auth, user => claimKept(user?.uid)))
    .catch(() => { watching = false })
}

/** Called on leaving the page. */
export function enforceKeptLimit() {
  let bytes = 0
  const seen = new Set()
  for (const value of kept.values()) walk(value, seen, v => { if (typeof v !== 'string') bytes += v.size })
  if (bytes <= KEPT_LIMIT_BYTES) return
  tooBig = true
  releaseAll()
}

/** True once, after files were too large to keep. */
export function takeTooBig() {
  const was = tooBig
  tooBig = false
  return was
}

const subscribe = (tell) => { listeners.add(tell); return () => listeners.delete(tell) }
const readGeneration = () => generation

/** Changes when everything is released; use it as a key to start panels afresh. */
export function useKeptGeneration() {
  return useSyncExternalStore(subscribe, readGeneration)
}

/**
 * useState that survives leaving the page. `stays` is for a value held by a
 * component a release does not remount: it goes on being kept afterwards.
 */
export function useKept(key, initial, stays = false) {
  const now = useKeptGeneration()
  const [born] = useState(readGeneration)
  const [state, setState] = useState(() => (kept.has(key) ? kept.get(key) : typeof initial === 'function' ? initial() : initial))
  useEffect(() => { if (stays || born === generation) kept.set(key, state) }, [key, born, state, stays, now])
  return [state, setState]
}

/** Calls `tell` once on arrival when leaving cut short a job that was `running`. */
export function useStoppedByLeaving(key, running, tell) {
  const [wasRunning, setWasRunning] = useKept(key, false)
  useEffect(() => {
    if (wasRunning) tell()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Only what was true on arrival counts.
  }, [])
  useEffect(() => { setWasRunning(running) }, [running, setWasRunning])
}
