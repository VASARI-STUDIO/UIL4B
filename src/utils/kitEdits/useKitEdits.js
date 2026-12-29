// The Export window's handle on a project's kit edits: one store per project of the person signed in (or nobody), kept until that changes.
//
//   const edits = useKitEdits(projectId, kitId)   { store, version, kitEdits, ready }
//     kitEdits   the kit's edits as the requests send them, or undefined when there are none (or the saved ones are still loading)
//   kitEditsToSend(projectId, kitId)              async: waits for the kit to load, then the same; for a request made on a click
//   preloadKitEdits(kitId)                        call on hover or focus of "Edit words and pages", so nothing opens behind a spinner
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { createKitEditStore } from './store.js'
import { NO_PROJECT } from './keys.js'
import { peekKitSlots, preloadKitSlots } from './slots.js'
import { createFirestoreRemote } from './remote.js'
import { KIT_EDITS_SYNC_ENABLED } from '../../data/kitEditSync.js'

const stores = new Map()
let owner = ''

function localStorageOrNull() {
  try { return globalThis.localStorage || null } catch { return null }
}

/** The store for a person's project; the flag decides whether it also writes to the account. */
export function storeFor(projectId, uid = null) {
  // Another person (or nobody) now: nothing of the last one's stays in memory.
  if ((uid || '') !== owner) { stores.clear(); owner = uid || '' }
  const id = projectId ? String(projectId) : NO_PROJECT
  if (!stores.has(id)) {
    const store = createKitEditStore({ uid, projectId, storage: localStorageOrNull(), getSlots: peekKitSlots, preload: preloadKitSlots })
    stores.set(id, store)
    if (KIT_EDITS_SYNC_ENABLED && uid && projectId) attachRemote(store, id, uid)
  }
  return stores.get(id)
}

// Flag on only: give the store its account writer once firestore has loaded.
function attachRemote(store, projectId, uid) {
  Promise.all([import('firebase/firestore'), import('../firebase.js')]).then(([fs, { db }]) => {
    store.setRemote(createFirestoreRemote({ fs, db, uid, projectId }))
  }).catch(() => {})
}

export const preloadKitEdits = (kitId) => preloadKitSlots(kitId)

export async function kitEditsToSend(projectId, kitId, uid = null) {
  const store = storeFor(projectId, uid)
  await store.prepare(kitId)
  return store.editsToSend(kitId)
}

export default function useKitEdits(projectId, kitId, uid = null) {
  const store = storeFor(projectId, uid)
  const version = useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion)
  useEffect(() => { store.prepare(kitId) }, [store, kitId])
  useEffect(() => {
    const on = (e) => store.onStorage(e)
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [store])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const kitEdits = useMemo(() => store.editsToSend(kitId), [store, kitId, version])
  return { store, version, kitEdits, ready: store.isReady(kitId) }
}
