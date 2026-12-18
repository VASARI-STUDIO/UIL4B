// The Export window's handle on a project's kit edits: one store per project (signed out: one shared), kept for the page's life.
//
//   const edits = useKitEdits(projectId, kitId)   { store, version, kitEdits, ready }
//     kitEdits   the kit's edits as the requests send them, or undefined when there are none (or the saved ones are still loading)
//   kitEditsToSend(projectId, kitId)              async: waits for the kit to load, then the same; for a request made on a click
//   preloadKitEdits(kitId)                        call on hover or focus of "Edit words and pages", so nothing opens behind a spinner
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { createKitEditStore, SIGNED_OUT } from './store.js'
import { peekKitSlots, preloadKitSlots } from './slots.js'
import { createFirestoreRemote } from './remote.js'
import { KIT_EDITS_SYNC_ENABLED } from '../../data/kitEditSync.js'

const stores = new Map()

function localStorageOrNull() {
  try { return globalThis.localStorage || null } catch { return null }
}

/** The store for a project; `uid` and the flag decide whether it also writes to the account. */
export function storeFor(projectId, uid = null) {
  const id = projectId ? String(projectId) : SIGNED_OUT
  const k = `${id}|${KIT_EDITS_SYNC_ENABLED && uid ? uid : ''}`
  if (!stores.has(k)) {
    const store = createKitEditStore({ projectId: id, storage: localStorageOrNull(), getSlots: peekKitSlots, preload: preloadKitSlots })
    stores.set(k, store)
    if (KIT_EDITS_SYNC_ENABLED && uid && id !== SIGNED_OUT) attachRemote(store, id, uid)
  }
  return stores.get(k)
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
