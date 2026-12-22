// The Alt Text page's pictures and written text, kept in this browser so a
// reload or Back never spends an AI allowance twice. IndexedDB, because the
// pictures are too large for web storage. Nothing here is sent anywhere.
//
// One record per picture, so two open tabs never overwrite each other's work.
// Every call settles quietly: with storage blocked or full the page still works,
// it just does not keep anything.

// Characters of picture data across everything stored.
export const ALT_KEPT_LIMIT = 40 * 1024 * 1024
const NAME = 'uil4b-alt-text'

let opening = null
function open() {
  opening ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore('pictures', { keyPath: 'id' }) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }).catch(err => { opening = null; throw err })
  return opening
}

/** Runs `work(store)` in one transaction and waits for it to commit. */
async function transact(work) {
  const db = await open()
  const tx = db.transaction('pictures', 'readwrite')
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = resolve
    tx.onabort = () => reject(tx.error)
  })
  work(tx.objectStore('pictures'))
  await done
}

// One channel per tab, so a tab hears the others and not itself.
let channel
function tabs() {
  if (channel === undefined) channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(NAME) : null
  return channel
}

/** Calls `tell` when another tab removes everything. Returns the unsubscribe. */
export function onAltCleared(tell) {
  const c = tabs()
  c?.addEventListener('message', tell)
  return () => c?.removeEventListener('message', tell)
}

/**
 * Removes every picture, then tells the other tabs to empty their pages. In that
 * order: a picture another tab adds after hearing it is a new one, and stays.
 */
export async function dropAltKept() {
  try { await transact(store => { store.clear() }) } catch { /* storage blocked */ }
  tabs()?.postMessage('cleared')
}

const content = ({ name, size, mimeType, altText, status, decorative, tone, error }) => ({
  name, size, mimeType, altText, decorative, tone,
  // A request in flight does not survive: the row comes back unwritten.
  status: status === 'generating' ? (altText ? 'done' : 'ready') : status,
  error: status === 'error' ? error : null,
})

/**
 * One tab's view of the store. It writes only pictures it loaded or added, only
 * when they are new or changed since its own last save, and never puts back one
 * that has since gone.
 */
export function createAltKeeper() {
  const mine = new Map() // id -> what this tab last saved or loaded

  return {
    /** What `owner` may see (null: signed out). */
    async load(owner) {
      try {
        let all
        await transact(store => {
          const req = store.getAll()
          req.onsuccess = () => {
            all = req.result
            // A different signed-in account: the earlier one's pictures go. A
            // signed-out load only hides them (the sign-in library may have failed).
            if (owner) all.filter(r => r.owner && r.owner !== owner).forEach(r => store.delete(r.id))
          }
        })
        // A signed-out visitor's pictures follow them into their account.
        return all.filter(r => !r.owner || r.owner === owner).sort((a, b) => a.added - b.added).map(r => {
          mine.set(r.id, JSON.stringify(content(r)))
          return { ...content(r), id: r.id, file: null, previewUrl: r.previewUrl, base64: r.previewUrl.split(',')[1] }
        })
      } catch { return [] }
    },

    async save(owner, items) {
      const before = new Map()
      try {
        await transact(store => {
          const req = store.getAll()
          req.onsuccess = () => {
            const held = new Map(req.result.map(r => [r.id, r]))
            let size = req.result.reduce((sum, r) => sum + r.previewUrl.length, 0)
            // Written pictures first, so they are the ones that fit.
            const usable = items.filter(it => it.previewUrl).sort((a, b) => Number(!!b.altText) - Number(!!a.altText))
            for (const it of usable) {
              const row = content(it)
              const signature = JSON.stringify(row)
              const stored = held.get(it.id)
              if (mine.has(it.id) && !stored) continue
              if (mine.get(it.id) === signature) {
                // Signing in claims the picture without replacing its text.
                if (owner && !stored.owner) store.put({ ...stored, owner })
                continue
              }
              if (!stored) {
                if (size + it.previewUrl.length > ALT_KEPT_LIMIT) continue
                size += it.previewUrl.length
              }
              before.set(it.id, mine.get(it.id))
              mine.set(it.id, signature)
              store.put({ ...row, id: it.id, owner, previewUrl: it.previewUrl, added: stored?.added ?? Date.now() + items.indexOf(it) / 1000 })
            }
          }
        })
      } catch {
        // Nothing was written: try these again next time.
        before.forEach((signature, id) => { if (signature === undefined) mine.delete(id); else mine.set(id, signature) })
      }
    },

    /** Deletes everything this tab has saved: one may have landed after a clear. */
    forget() { return this.remove([...mine.keys()]) },

    /** Deletes pictures this tab removed, without waiting for a render. */
    async remove(ids) {
      try { await transact(store => { ids.forEach(id => store.delete(id)) }) } catch { /* storage blocked */ }
    },
  }
}
