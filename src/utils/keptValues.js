// Things a visitor typed or chose, kept through a reload and Back.
//
// Lasting choices go in localStorage. Drafts go in sessionStorage: they die with
// the tab, and belong to one account (claimDrafts).
import { useCallback, useEffect, useState } from 'react'

export const DRAFT_KEYS = Object.freeze({
  seoMeta: 'vs-draft-seo-meta',
  seoSchema: 'vs-draft-seo-schema',
  seoContent: 'vs-draft-seo-content',
  feedback: 'vs-draft-feedback',
  typeScale: 'vs-draft-type-scale',
  onboarding: 'vs-draft-onboarding',
})
const OWNER_KEY = 'vs-draft-owner'

const area = (session) => (session ? window.sessionStorage : window.localStorage)

/** The stored value, or undefined when there is none or storage is unavailable. */
export function readKept(key, { session = false } = {}) {
  try {
    const raw = area(session).getItem(key)
    return raw === null ? undefined : JSON.parse(raw)
  } catch { return undefined }
}

/** Stores `value`; `undefined` removes the key. A blocked or full store is ignored. */
export function writeKept(key, value, { session = false } = {}) {
  try {
    if (value === undefined) area(session).removeItem(key)
    else area(session).setItem(key, JSON.stringify(value))
  } catch { /* private mode or quota: the page works, nothing is kept */ }
}

const listeners = new Set()

/** Calls `tell` when the drafts are dropped. Returns the unsubscribe. */
export function onDraftsDropped(tell) {
  listeners.add(tell)
  return () => listeners.delete(tell)
}

/** Removes every draft, in storage and on an open page. */
export function dropDrafts() {
  Object.values(DRAFT_KEYS).forEach(key => writeKept(key, undefined, { session: true }))
  writeKept(OWNER_KEY, undefined, { session: true })
  listeners.forEach(tell => tell())
}

/**
 * Names the account now on this tab. An account's drafts are dropped when it is
 * signed out or another signs in, so the next person never sees them; a
 * signed-out visitor's follow them into their account.
 */
export function claimDrafts(uid) {
  const owner = readKept(OWNER_KEY, { session: true })
  if (owner && owner !== uid) dropDrafts()
  if (uid) writeKept(OWNER_KEY, uid, { session: true })
}

/**
 * True while the drafts on this tab could still be someone else's: the account is not known yet, or it
 * is not the one they belong to and they are about to be dropped. Nothing kept may be shown until then.
 */
export function draftsUnclaimed(uid, accountLoading) {
  const owner = readKept(OWNER_KEY, { session: true })
  return !!owner && (accountLoading || owner !== uid)
}

const sameAs = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/**
 * useState that survives a reload. Only a value that differs from `initial` is
 * stored. `accept` rejects a stored value the page can no longer use.
 */
export function useStored(key, initial, { session = false, accept } = {}) {
  const [start] = useState(() => initial)
  const [value, setValue] = useState(() => {
    const kept = readKept(key, { session })
    return kept === undefined || (accept && !accept(kept)) ? start : kept
  })
  useEffect(() => { writeKept(key, sameAs(value, start) ? undefined : value, { session }) }, [key, value, start, session])
  useEffect(() => (session ? onDraftsDropped(() => setValue(start)) : undefined), [session, start])
  return [value, setValue]
}

/** One field of a stored object, as a useState pair. */
export function useStoredFields(key, initial, options) {
  const [fields, setFields] = useStored(key, initial, options)
  const setField = useCallback((name, value) => setFields(f => ({ ...f, [name]: value })), [setFields])
  return [fields, setField, setFields]
}
