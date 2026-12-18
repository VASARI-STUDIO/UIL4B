// The account half of the kit edits: users/{uid}/projects/{projectId}/kitEdits/{kitId}, one document per kit. Dead until
// KIT_EDITS_SYNC_ENABLED is true (src/data/kitEditSync.js); the firestore rules for it are a gated patch, not part of this change.
//
// `fs` is the firestore functions ({ doc, getDoc, setDoc, serverTimestamp }) and `db` the database, both handed in, so a test runs
// this with a fake. Each write carries `rev` = the last rev seen + 1 and `updatedAt: serverTimestamp()`; the rules refuse a write
// whose rev is not exactly one up, which is how another device's write shows up here (`{ refused: true }`).
import { toBody } from './clean.js'

const ID = /^[A-Za-z0-9_-]{1,128}$/

export function createFirestoreRemote({ fs, db, uid, projectId }) {
  if (!fs || !db || typeof uid !== 'string' || !uid || typeof projectId !== 'string' || !ID.test(projectId)) return null
  const ref = (kit) => fs.doc(db, 'users', uid, 'projects', projectId, 'kitEdits', kit)
  return {
    /** Write a record. Resolves { ok, rev } | { refused: true } (the rules said no: the rev moved) | { error: true }. */
    async save(kit, record, prevRev) {
      const rev = (Number.isInteger(prevRev) && prevRev >= 0 ? prevRev : 0) + 1
      try {
        await fs.setDoc(ref(kit), { ...toBody(record), rev, updatedAt: fs.serverTimestamp() })
        return { ok: true, rev }
      } catch (e) {
        return e?.code === 'permission-denied' ? { refused: true } : { error: true }
      }
    },
    /** The account's record: { data, rev } (data is untrusted until cleaned) or null. */
    async load(kit) {
      try {
        const snap = await fs.getDoc(ref(kit))
        if (!snap.exists()) return { data: null, rev: 0 }
        const data = snap.data()
        return { data, rev: Number.isInteger(data?.rev) && data.rev >= 0 ? data.rev : 0 }
      } catch { return null }
    },
  }
}
