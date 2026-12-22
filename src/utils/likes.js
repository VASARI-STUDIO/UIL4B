// Liked palettes and gradients: the stored ids, and the "Liked" filter's gate.
//
// The keys are account keys (utils/accountSync.js), so what is written here
// follows the person between devices; the account announces what it wrote and
// everything holding a set reads it again.
//
// DOM-free apart from the change event, so the rules are unit-testable.

import { onAccountApplied } from './accountEvents.js'

export const PALETTE_LIKES_KEY = 'vs-palette-likes'
export const GRADIENT_LIKES_KEY = 'vs-gradient-likes'

const CHANGED_EVENT = 'vs-likes-changed'

export function loadLikes(key, storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage.getItem(key) || '[]')
    return new Set(Array.isArray(list) ? list : [])
  } catch {
    return new Set()
  }
}

/** Flip one id, store it, and tell this tab. Returns the new set. */
export function flipLike(key, id, storage = globalThis.localStorage) {
  const next = loadLikes(key, storage)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  try { storage.setItem(key, JSON.stringify([...next])) } catch { /* quota / disabled */ }
  try { globalThis.window?.dispatchEvent(new CustomEvent(CHANGED_EVENT, { detail: { key, ids: [...next] } })) } catch { /* no window */ }
  return next
}

/** Call `onChange(set)` when the likes under `key` change. Returns the unsubscribe. */
export function watchLikes(key, onChange) {
  if (typeof window === 'undefined') return () => {}
  // The event carries the ids, so a browser that refuses the write still shows the press.
  const local = (event) => { if (event.detail?.key === key) onChange(new Set(event.detail.ids)) }
  window.addEventListener(CHANGED_EVENT, local)
  const off = onAccountApplied([key], () => onChange(loadLikes(key)))
  return () => { window.removeEventListener(CHANGED_EVENT, local); off() }
}

/** A row matcher that lets through only liked rows, then applies `match`. */
export const likedOnly = (likes, match) => (row) => (likes.has(row.id) ? match(row) : false)
