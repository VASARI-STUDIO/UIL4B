// The Alt Text page's pictures and written text, kept in this browser so a
// reload or Back never spends an AI allowance twice. IndexedDB, because the
// pictures are too large for web storage. Nothing here is sent anywhere.
//
// Every call settles quietly: with storage blocked or full the page still works,
// it just does not keep anything.

// Characters of picture data. Written pictures are kept first.
export const ALT_KEPT_LIMIT = 40 * 1024 * 1024

let opening = null
function open() {
  opening ||= new Promise((resolve, reject) => {
    const req = indexedDB.open('uil4b-alt-text', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('rows')
      req.result.createObjectStore('images')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }).catch(err => { opening = null; throw err })
  return opening
}

const settled = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = resolve
  tx.onabort = () => reject(tx.error)
})

/** The rows that fit under the limit, written ones first, in their own order. */
function fitting(items) {
  const usable = items.filter(it => it.previewUrl)
  const keep = new Set()
  let size = 0
  for (const it of [...usable].sort((a, b) => Number(!!b.altText) - Number(!!a.altText))) {
    if (size + it.previewUrl.length > ALT_KEPT_LIMIT) continue
    size += it.previewUrl.length
    keep.add(it.id)
  }
  return usable.filter(it => keep.has(it.id))
}

/** Stores the page's rows for `owner` (null: signed out). No rows removes everything. */
export async function saveAltKept(owner, items) {
  try {
    const db = await open()
    const tx = db.transaction(['rows', 'images'], 'readwrite')
    const done = settled(tx)
    const images = tx.objectStore('images')
    const keep = fitting(items)
    if (keep.length) {
      tx.objectStore('rows').put({
        owner,
        rows: keep.map(({ id, name, size, mimeType, altText, status, decorative, tone, error }) => ({
          id, name, size, mimeType, altText, decorative, tone,
          // A request in flight does not survive: the row comes back unwritten.
          status: status === 'generating' ? (altText ? 'done' : 'ready') : status,
          error: status === 'error' ? error : null,
        })),
      }, 'current')
    } else tx.objectStore('rows').clear()
    const held = images.getAllKeys()
    held.onsuccess = () => {
      const have = new Set(held.result)
      const want = new Set(keep.map(it => it.id))
      held.result.filter(id => !want.has(id)).forEach(id => images.delete(id))
      keep.filter(it => !have.has(it.id)).forEach(it => images.put(it.previewUrl, it.id))
    }
    await done
  } catch { /* storage blocked or full */ }
}

export const dropAltKept = () => saveAltKept(null, [])

/** What was kept, if `owner` may see it; another account's is removed. */
export async function loadAltKept(owner) {
  try {
    const db = await open()
    const tx = db.transaction(['rows', 'images'], 'readonly')
    const record = tx.objectStore('rows').get('current')
    const keys = tx.objectStore('images').getAllKeys()
    const values = tx.objectStore('images').getAll()
    await settled(tx)
    const kept = record.result
    if (!kept) return []
    // A signed-out visitor's rows follow them into their account.
    if (kept.owner && kept.owner !== owner) { await dropAltKept(); return [] }
    const images = new Map(keys.result.map((id, i) => [id, values.result[i]]))
    return kept.rows.filter(row => images.has(row.id)).map(row => {
      const previewUrl = images.get(row.id)
      return { ...row, file: null, previewUrl, base64: previewUrl.split(',')[1] }
    })
  } catch { return [] }
}
