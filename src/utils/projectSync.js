// CROSS-DEVICE PROJECT SYNC — the merge rules, the document shape, and the
// migration between the two shapes, with no React and no Firebase SDK, so every
// rule here is reachable from a unit test (tests/unit/project-sync.test.js).
//
// ═══════════════════════════════════════════════════════════════════════════
// THE DOCUMENT SHAPES
// ═══════════════════════════════════════════════════════════════════════════
// v2, the live shape:
//
//     users/{uid}/projects/{projectId} = { project, updatedAt, deletedAt,
//                                          _updatedAt }
//     users/{uid}/sync/projects        = { index: [{id, updatedAt}],
//                                          deleted: {…}, v: 2, _updatedAt }
//
//   One document per project, so Firestore's 1 MiB ceiling applies to each
//   project on its own rather than to the account's whole list: a project with
//   a 32 KB logo fills one 32 KB document. The index is ~60 bytes per project.
//   `match /users/{userId}/projects/{projectId}` in firestore.rules grants this
//   collection to its owner only.
//
// v1, one document holding every project. The live path reads and migrates
// it, and writes only the v2 index fields over it — never `list`:
//
//     users/{uid}/sync/projects = { list: [ …projects… ],
//                                   deleted: { <id>: <ISO deletedAt> },
//                                   _updatedAt, v: 1 }
//
//   An account with a v1 `list` is moved across by migrateToPerProject() on its
//   next pull. The `list` is left in place as a frozen copy of what the account
//   held before migrating. The live writer stores
//   each project separately and checks each against DOC_BYTE_BUDGET.
//
// ═══════════════════════════════════════════════════════════════════════════
// THE MERGE RULE
// ═══════════════════════════════════════════════════════════════════════════
// Union by id. The name, whether it is archived, and the design each have a time
// of their own (`nameAt`, `archivedAt`, `designAt`), and for each the later one is
// kept, so a save changes only the part that was changed. `updatedAt` is the
// latest of the three. The icon goes by `iconAt`, and saved colours are added
// together. A tombstone removes a project unless its design was changed after the
// delete. What came from the other copy is reported: mergeProjects() returns it
// and the caller shows it.
//
// The times come from each device's own clock. A change is always stamped later
// than every time already on the copy it was made to (nextStamp), so a clock that
// is wrong can't win or lose against a change it has seen. Two changes to the
// same part that had not seen each other still go by the two clocks.

/** Firestore's hard per-document ceiling. */
export const DOC_BYTE_CEILING = 1024 * 1024

/**
 * What we will actually put in one document.
 *
 * Below the ceiling on purpose. Firestore counts field names, its own type
 * tags and index entries toward the 1 MiB, and none of those are in a JSON
 * string — so a payload that measures 1,048,575 bytes here is already rejected
 * in production. The gap is the margin for that difference plus one more
 * project's worth of edits arriving between the check and the write.
 */
export const DOC_BYTE_BUDGET = 900 * 1024

/** v1: one document holding `list`. v2: one document per project. */
export const SYNC_SCHEMA_VERSION_SINGLE = 1
export const SYNC_SCHEMA_VERSION_PER_PROJECT = 2

/** The document id under users/{uid}/sync — unchanged, and now the v2 index. */
export const SYNC_DOC = 'projects'

/** The v2 collection: users/{uid}/projects/{projectId}. */
export const PROJECTS_COLLECTION = 'projects'

/** Tombstones older than this are pruned; a device offline longer re-adds. */
export const TOMBSTONE_TTL_MS = 180 * 24 * 60 * 60 * 1000

/* ── Pure: timestamps ─────────────────────────────────────────────────────── */

// The last moment of year 9999. A later date can't be moved on by a moment, so it counts as no time.
const LAST_TIME = 253402300799999

/** Date.parse that answers NaN as "no opinion" rather than as year zero. */
function timeOf(value) {
  const t = Date.parse(value)
  return Number.isNaN(t) || t > LAST_TIME ? null : t
}

/**
 * Which side of a two-device disagreement is newer?
 *
 * Returns 'local', 'remote' or 'equal'. An unparseable or missing timestamp is
 * never treated as older-than-everything — it loses to a real timestamp, and
 * two unknowns resolve to 'equal', which keeps local. Anything else would let a
 * project with a corrupt `updatedAt` be silently replaced.
 */
export function newerSide(localAt, remoteAt) {
  const l = timeOf(localAt)
  const r = timeOf(remoteAt)
  if (l === null && r === null) return 'equal'
  if (l === null) return 'remote'
  if (r === null) return 'local'
  if (r > l) return 'remote'
  if (l > r) return 'local'
  return 'equal'
}

/* ── Pure: the time of each part ──────────────────────────────────────────── */

const PARTS = { name: 'nameAt', archived: 'archivedAt', design: 'designAt' }
// Changed without counting as an edit: each has its own time and never moves `updatedAt`.
const SIDE_PARTS = { icon: 'iconAt', cover: 'coverAt' }

const laterStamp = (a, b) => (newerSide(a, b) === 'remote' ? b : a) || b || null
const latestOf = (stamps) => stamps.reduce(laterStamp, null)

const justAfter = (at, ms = 1) => new Date(Math.min(timeOf(at) + ms, LAST_TIME)).toISOString()

/**
 * The time to give a change made now to something last changed at `seen`. When the clock here is
 * well behind that, it is some moment in the next second: two devices that both saw it and both
 * change it must not land on the same time, because neither change would then be the later one.
 * Quick edits in a row are only just behind, and stay next to the clock.
 */
export function nextStamp(seen, at = new Date().toISOString()) {
  if (newerSide(seen, at) === 'remote' || timeOf(seen) === null) return at
  const behind = timeOf(seen) - (timeOf(at) ?? timeOf(seen))
  return justAfter(seen, behind > 1000 ? 1 + Math.floor(Math.random() * 1000) : 1)
}

// A project with no part times, or one an app version that only knows `updatedAt` has saved since,
// goes by `updatedAt` for every part. This version always writes the latest part time as `updatedAt`,
// so an earlier one is that older version saving with its clock behind: it had seen those part times,
// so its save counts as just after them. Its saves keep their own order: the further behind its clock
// says, the sooner after (a millisecond for each second, up to two hours behind).
const BEHIND_S = 2 * 3600
function partTimes(project) {
  const own = Object.values(PARTS).map((key) => project?.[key])
  const latest = latestOf(own)
  const behind = own.every((at) => timeOf(at) !== null) && newerSide(latest, project.updatedAt) === 'local' && timeOf(project.updatedAt) !== null
  const by = behind ? Math.floor((timeOf(latest) - timeOf(project.updatedAt)) / 1000) : 0
  const whole = behind ? justAfter(latest, Math.max(1, BEHIND_S - by)) : project?.updatedAt || null
  const wholeIsLater = newerSide(latest, whole) === 'remote'
  return Object.fromEntries(Object.entries(PARTS).map(([part, key]) => [
    part, wholeIsLater || timeOf(project?.[key]) === null ? whole : project[key],
  ]))
}
const stampsFrom = (times) => ({
  ...Object.fromEntries(Object.entries(PARTS).map(([part, key]) => [key, times[part]])),
  updatedAt: latestOf(Object.values(times)),
})

/** When the design itself was last changed. */
export const designTime = (project) => partTimes(project).design

/** The time fields for a project whose `parts` (of name, archived, design) are being changed. */
export function stampParts(project, parts, at) {
  const times = partTimes(project)
  const changed = nextStamp(latestOf(Object.values(times)), at)
  for (const part of parts) times[part] = changed
  return stampsFrom(times)
}

/**
 * `fresh` with only the `fields` an edit changed taken from `value`. Its times are worked out part by
 * part, since `updatedAt` belongs to the whole project and either copy's may be the later one.
 */
export function layFields(fresh, value, fields) {
  const out = { ...fresh, ...Object.fromEntries(fields.map((key) => [key, value[key]])) }
  const own = Object.keys(PARTS).filter((part) => fields.includes(PARTS[part]))
  if (!own.length) return out
  const times = partTimes(fresh)
  const theirs = partTimes(value)
  for (const part of own) times[part] = theirs[part]
  return { ...out, ...stampsFrom(times) }
}

/** The later of now and just after the project's last change, for the note that it was deleted. */
export const deleteStamp = (project, at) => nextStamp(latestOf(Object.values(partTimes(project))), at)

// Every time a copy carries. Two copies that agree on all of them hold the same project.
const stampsOf = (project) => ({
  ...stampsFrom(partTimes(project)),
  ...Object.fromEntries([...Object.values(SIDE_PARTS), 'colorsAt'].map((key) => [key, project?.[key] || null])),
})
const sameStamps = (a, b) => {
  const mine = stampsOf(a)
  const theirs = stampsOf(b)
  return Object.keys(mine).every((key) => mine[key] === theirs[key])
}
// Saved colours are joined, not replaced, so two copies with the same times can still hold different ones.
const coloursOf = (project) => (Array.isArray(project?.savedColors) ? project.savedColors : [])
  .map((c) => String(c?.hex || '').toUpperCase()).sort().join()
const heldBy = (project) => ({ ...stampsOf(project), colours: coloursOf(project) })
// The design was changed after this delete was noted, so the project outlives it.
const outlives = (project, deletedAt) => newerSide(deletedAt, designTime(project)) === 'remote'

/* ── Pure: tombstones ─────────────────────────────────────────────────────── */

/** A tombstone map is `{ [projectId]: ISO string }` and nothing else. */
export function normaliseTombstones(raw) {
  const out = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [id, at] of Object.entries(raw)) {
    if (typeof at !== 'string' || timeOf(at) === null) continue
    out[id] = at
  }
  return out
}

/** Union of two tombstone maps; the later delete wins. */
export function mergeTombstones(a, b) {
  const left = normaliseTombstones(a)
  const right = normaliseTombstones(b)
  const out = { ...left }
  for (const [id, at] of Object.entries(right)) {
    if (!out[id] || newerSide(out[id], at) === 'remote') out[id] = at
  }
  return out
}

/** Drop tombstones past their TTL so the map cannot grow without bound. */
export function pruneTombstones(tombstones, now = Date.now()) {
  const out = {}
  for (const [id, at] of Object.entries(normaliseTombstones(tombstones))) {
    if (now - timeOf(at) < TOMBSTONE_TTL_MS) out[id] = at
  }
  return out
}

/* ── Pure: the merge ──────────────────────────────────────────────────────── */

/**
 * Shallow structural compare keyed by id + the times — enough to know whether a
 * merged list differs from the one already on disk and therefore needs saving.
 */
export function projectListsEqual(a, b) {
  if (a === b) return true
  if (!Array.isArray(a) || !Array.isArray(b)) return false
  if (a.length !== b.length) return false
  const aById = new Map(a.map((p) => [p && p.id, p]))
  for (const p of b) {
    const other = aById.get(p && p.id)
    if (!other) return false
    if (!sameStamps(other, p)) return false
    if (coloursOf(other) !== coloursOf(p)) return false
  }
  return true
}

// A project's single saved colours from two copies, each colour once (by hex,
// whatever its spelling), the first copy's order first. Saving a colour does
// not move `updatedAt`, so whichever copy wins the merge, neither device's
// colours are dropped; `colorsAt` is the later of the two.
function unionSavedColours(a, b) {
  const list = []
  const seen = new Set()
  for (const c of [...(Array.isArray(a?.savedColors) ? a.savedColors : []), ...(Array.isArray(b?.savedColors) ? b.savedColors : [])]) {
    const key = String(c?.hex || '').toUpperCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    list.push(c)
  }
  return list
}

// One project from this device's copy and the account's. Each part comes from the copy that changed
// it later, ties staying with `mine`; anything with no time of its own comes with the design.
function mergeCopies(mine, theirs) {
  const a = partTimes(mine)
  const b = partTimes(theirs)
  const fromTheirs = Object.keys(PARTS).filter((part) => newerSide(a[part], b[part]) === 'remote')
  const base = fromTheirs.includes('design') ? theirs : mine
  let merged = base
  const take = (key, from) => {
    if (merged[key] === from[key]) return
    const { [key]: _was, ...rest } = merged
    merged = from[key] === undefined ? rest : { ...rest, [key]: from[key] }
  }
  for (const part of ['name', 'archived']) take(part, fromTheirs.includes(part) ? theirs : mine)
  for (const [key, at] of Object.entries(SIDE_PARTS)) {
    const side = newerSide(mine[at], theirs[at])
    const from = side === 'equal' ? base : side === 'remote' ? theirs : mine
    take(key, from)
    take(at, from)
  }
  const times = Object.fromEntries(Object.keys(PARTS).map((part) => [part, fromTheirs.includes(part) ? b[part] : a[part]]))
  const stamps = stampsFrom(times)
  if (!sameStamps(merged, { ...merged, ...stamps }) || (merged.updatedAt || null) !== stamps.updatedAt) merged = { ...merged, ...stamps }
  if (mine.savedColors?.length || theirs.savedColors?.length) {
    const savedColors = unionSavedColours(mine, theirs)
    const colorsAt = laterStamp(mine.colorsAt, theirs.colorsAt)
    if (coloursOf({ savedColors }) !== coloursOf(merged) || (merged.colorsAt || null) !== colorsAt) {
      merged = { ...merged, savedColors, colorsAt }
    }
  }
  return { merged, replaced: fromTheirs.length > 0 }
}

/**
 * NON-DESTRUCTIVE merge of two project lists, with deletes.
 *
 * @param {Array}  localList
 * @param {Array}  remoteList
 * @param {object} [opts]
 * @param {object} [opts.localTombstones]  `{ id: ISO }` deletes made here
 * @param {object} [opts.remoteTombstones] `{ id: ISO }` deletes made elsewhere
 * @param {number} [opts.now]              for pruning; injectable for tests
 * @returns {{ list: Array, tombstones: object,
 *             replaced: Array<{id,name}>, removed: Array<{id,name}> }}
 *
 *   `replaced` — projects where BOTH devices had a copy and the name, archive or
 *                design of the remote one was newer, so this device now shows it.
 *                This is the sentence the user gets on a conflict: nothing was
 *                lost, but what is on screen changed under them and saying so
 *                is the difference between sync and a haunting.
 *   `removed`  — projects deleted on another device and now gone from here.
 *
 * A project whose design was edited AFTER it was deleted elsewhere SURVIVES and
 * its tombstone is dropped: resurrecting work beats destroying it. A new name,
 * icon, colour or archive is not work that would be lost, so none of those does.
 */
export function mergeProjects(localList, remoteList, opts = {}) {
  const local = Array.isArray(localList) ? localList : []
  const remote = Array.isArray(remoteList) ? remoteList : []
  const now = opts.now ?? Date.now()

  const byId = new Map()
  // Seed with local so local wins ties by default.
  for (const p of local) {
    if (p && p.id != null) byId.set(p.id, p)
  }

  const replaced = []
  for (const r of remote) {
    if (!r || r.id == null) continue
    const existing = byId.get(r.id)
    if (!existing) {
      byId.set(r.id, r)
      continue
    }
    const copy = mergeCopies(existing, r)
    if (copy.replaced) replaced.push({ id: r.id, name: copy.merged.name || 'Untitled' })
    byId.set(r.id, copy.merged)
  }

  let tombstones = mergeTombstones(opts.localTombstones, opts.remoteTombstones)

  const removed = []
  for (const [id, deletedAt] of Object.entries(tombstones)) {
    const project = byId.get(id)
    if (!project) continue
    // Edited after the delete? The edit wins, and the tombstone goes with it —
    // otherwise the project would be deleted again on the next device to sync.
    if (outlives(project, deletedAt)) {
      const { [id]: _dropped, ...rest } = tombstones
      tombstones = rest
      continue
    }
    byId.delete(id)
    removed.push({ id, name: project.name || 'Untitled' })
  }

  return {
    list: Array.from(byId.values()),
    tombstones: pruneTombstones(tombstones, now),
    replaced,
    removed,
  }
}

/* ── Pure: the OTHER sync document's conflict rule ────────────────────────── */

/**
 * Should a remote snapshot of users/{uid}/sync/data be applied over what this
 * device holds? (`firestore-sync-last-writer-wins`, 2026-09-06 review.)
 *
 * It lives here rather than in the hook that uses it for one reason: the hook
 * imports React and the Firebase broker, so a decision inside it cannot be
 * reached by a unit test — which is why this decision was missing entirely.
 *
 * A remote document with NO `_updatedAt` counts as 0. That is deliberate rather
 * than lenient: pushToFirestore has always written the field, so a document
 * without one is either brand new or corrupt, and neither is worth overwriting a
 * known-newer local edit for. A device with no local stamp has `local = 0`, and
 * `0 < 0` is false, so a first sync on a fresh device still applies.
 *
 * @returns {{ apply: boolean, reason: 'newer'|'first-sync'|'stale-remote' }}
 */
export function shouldApplyRemote(remoteUpdatedAt, localUpdatedAt) {
  const remote = Number(remoteUpdatedAt) || 0
  const local = Number(localUpdatedAt) || 0
  if (remote < local) return { apply: false, reason: 'stale-remote' }
  return { apply: true, reason: local === 0 ? 'first-sync' : 'newer' }
}

/* ── Pure: how big is this, and will Firestore take it ────────────────────── */

// TextEncoder is a browser global and a Node global; this module runs in both.
const encoder = new TextEncoder()

/** Byte length of a payload once serialised. */
export function payloadBytes(payload) {
  return encoder.encode(JSON.stringify(payload ?? null)).length
}

/** What is true of a change the browser refused to store: only the open tab has it. */
export const UNSTORED_MESSAGE = 'Some changes couldn’t be saved in this browser. Keep this tab open until they reach your account.'

/**
 * Say how a save went: `message` when it was stored, and the plain fact when
 * the browser refused it (`held`), whatever the account does with it later.
 */
export function sayKept(say, held, message, ...rest) {
  if (held) say?.(UNSTORED_MESSAGE, 'error')
  else say?.(message, ...rest)
}

/**
 * The sentence the user reads when sync stops.
 *
 * Written here, next to the failure, rather than in the component: a message
 * that names its cause is the whole point of the fix, and a component that
 * mapped error codes to prose would put that mapping out of reach of a unit
 * test. Every branch says the same two things first — your work is safe, and
 * this device is still the copy that has it, unless `held`: the browser
 * refused a write, so those changes live only in the open tab.
 */
export function syncFailureMessage(reason, detail, { held = false } = {}) {
  const safe = held
    ? UNSTORED_MESSAGE
    : 'Everything is still saved on this device.'
  if (reason === 'too-large') {
    return `Your projects are too large to sync to your account (${detail || 'over the size limit'}). ${safe} Deleting or archiving a project with a large logo will let syncing resume.`
  }
  if (reason === 'permission-denied') {
    // Signing out drops what only this tab holds, so it is not suggested then.
    return `Your account refused the sync. ${safe}${held ? '' : ' Signing out and back in usually clears it.'}`
  }
  if (reason === 'offline') {
    return `Your projects aren’t syncing. This device looks offline. ${safe} Syncing resumes on its own once you’re back.`
  }
  return `Your projects aren’t syncing to your account right now. ${safe} They will sync again once the connection recovers.`
}

/** Classify a thrown Firebase error into one of syncFailureMessage's reasons. */
export function classifyError(error) {
  const code = String(error?.code || '').toLowerCase()
  const message = String(error?.message || '').toLowerCase()
  if (code.includes('permission-denied')) return 'permission-denied'
  if (code.includes('unauthenticated')) return 'permission-denied'
  if (code.includes('unavailable') || message.includes('offline')) return 'offline'
  if (code.includes('invalid-argument') || message.includes('longer than')) return 'too-large'
  return 'unknown'
}

/* ── IO: the v1 single document ───────────────────────────────────────────── */

function legacyRef(fs, uid) {
  return fs.doc(fs.db, 'users', uid, 'sync', SYNC_DOC)
}

function projectRef(fs, uid, id) {
  return fs.doc(fs.db, 'users', uid, PROJECTS_COLLECTION, id)
}

function projectsCollection(fs, uid) {
  return fs.collection(fs.db, 'users', uid, PROJECTS_COLLECTION)
}

/**
 * Read whatever the account has, from whichever shape it is in.
 *
 * Reads the v1 document ALWAYS, even in v2 mode: a device that has not migrated
 * yet is still pushing there, and dropping its projects on the floor during the
 * rollout would be the same data loss by a different route.
 *
 * `stored` (v2 only) is what each per-project document holds right now,
 * `id -> { …its times, colours, deletedAt }`. Handing it back to writeRemoteProjects()
 * is what limits a push to the projects this device actually changed.
 *
 * `needsMigration` (v2 only) is true while the v1 document still carries a
 * `list` that has not been moved across — a fresh account on v1, or a device
 * still running the v1 client that pushed since the last migration.
 *
 * `opts.step` wraps each network call (the document, then the collection) so a caller can bound one
 * step at a time; it takes the call's promise and returns one.
 *
 * @returns {{ list, tombstones, version, found, stored?, needsMigration? }}
 */
export async function readRemoteProjects(fs, uid, opts = {}) {
  const step = opts.step || ((promise) => promise)
  const snap = await step(fs.getDoc(legacyRef(fs, uid)))
  const head = snap.exists() ? snap.data() || {} : null
  const legacyList = head && Array.isArray(head.list) ? head.list : []
  const legacyTombstones = normaliseTombstones(head?.deleted)
  const version = Number(head?.v) || SYNC_SCHEMA_VERSION_SINGLE

  const docs = await step(fs.getDocs(projectsCollection(fs, uid)))
  const perList = []
  const perTombstones = {}
  const stored = new Map()
  docs.forEach((d) => {
    const data = d.data() || {}
    stored.set(d.id, {
      ...heldBy(data.project || { updatedAt: data.updatedAt }),
      deletedAt: data.deletedAt || null,
    })
    if (data.deletedAt) { perTombstones[d.id] = data.deletedAt; return }
    if (data.project && data.project.id != null) perList.push(data.project)
  })

  // Union, so neither shape can shadow the other during a rollout.
  const merged = mergeProjects(perList, legacyList, {
    localTombstones: perTombstones,
    remoteTombstones: legacyTombstones,
    now: opts.now,
  })
  return {
    list: merged.list,
    tombstones: merged.tombstones,
    version,
    found: !!head || docs.size > 0,
    stored,
    needsMigration: legacyList.length > 0 && version < SYNC_SCHEMA_VERSION_PER_PROJECT,
  }
}

/**
 * The pull the provider runs on sign-in: read, and if the account is still on
 * the v1 document, migrate it and read again.
 *
 * A migration that fails does not fail the pull. The first read already holds
 * the union of both shapes, so the device still merges everything the account
 * has; `migration` carries the refusal so the caller can say sync is not
 * complete, and the next pull tries again (the migration is safe to repeat).
 *
 * `opts.step` bounds each network step on its own (see readRemoteProjects); the migration is one step.
 *
 * @returns {{ list, tombstones, version, found, stored?, migration? }}
 */
export async function pullRemoteProjects(fs, uid, opts = {}) {
  const first = await readRemoteProjects(fs, uid, opts)
  if (!first.needsMigration) return first
  const step = opts.step || ((promise) => promise)
  const migration = await step(migrateToPerProject(fs, uid, { now: opts.now }))
  if (!migration.ok) return { ...first, migration }
  const second = await readRemoteProjects(fs, uid, opts)
  return { ...second, migration }
}

/**
 * Settle one project, or one delete, with whatever its document holds at that
 * moment, by the rules a pull merges by. In a transaction, so an edit from
 * another device can't land between the check and the write.
 *
 * @returns {{ wrote: boolean, holds: object, project: object|null }} what the document has now:
 *   `holds` its times and colours, `project` the project itself, null when it is deleted
 */
async function settleOne(fs, uid, id, { project = null, deletedAt = null, now }) {
  const ref = projectRef(fs, uid, id)
  return fs.runTransaction(fs.db, async (tx) => {
    const snap = await tx.get(ref)
    const there = snap.exists() ? snap.data() || {} : {}
    const theirs = there.project && !there.deletedAt ? there.project : null
    const merged = mergeProjects(project ? [project] : [], theirs ? [theirs] : [], {
      localTombstones: deletedAt ? { [id]: deletedAt } : {},
      remoteTombstones: there.deletedAt ? { [id]: there.deletedAt } : {},
      now,
    })
    const keep = merged.list[0] || null
    const gone = keep ? null : merged.tombstones[id] || there.deletedAt || null
    const holds = { ...heldBy(keep), deletedAt: gone }
    const same = keep ? !!theirs && projectListsEqual([keep], [theirs]) : gone === (there.deletedAt || null)
    if (same) return { wrote: false, holds, project: keep }
    tx.set(ref, { project: keep, updatedAt: keep?.updatedAt || null, deletedAt: gone, _updatedAt: now })
    return { wrote: true, holds, project: keep }
  })
}

/**
 * Push the account's projects.
 *
 * NEVER THROWS, and never silently succeeds either — it returns what happened
 * so the caller can put it on screen. `{ ok: false, reason }` is the whole
 * reason this function exists as something other than a setDoc call.
 *
 * Each project and each delete is merged with its own document as it is written
 * (see settleOne), so nothing saved by another device since the last read is lost.
 * `settled` is what those documents hold afterwards, for the caller to show.
 *
 * `opts.unread: true` is for an account whose list could not be read: nothing is
 * then said about the projects this device cannot see.
 *
 * @returns {{ ok: boolean, reason?: string, bytes?: number, written?: number,
 *             stored?: Map, settled?: { list: Array, tombstones: object }, error?: Error }}
 */
export async function writeRemoteProjects(fs, uid, opts = {}) {
  const unread = !!opts.unread
  const now = opts.now ?? Date.now()
  // A JSON round-trip strips `undefined`, which Firestore rejects outright —
  // that rejection used to land in an empty catch and stop sync forever.
  const list = JSON.parse(JSON.stringify(Array.isArray(opts.list) ? opts.list : []))
  const tombstones = pruneTombstones(opts.tombstones, now)

  // v2 — one document per project, plus a small index.
  //
  // `stored` is what the account held at the last pull or push. A project whose
  // document already carries these times is not sent again.
  const stored = opts.stored instanceof Map ? new Map(opts.stored) : new Map()
  const settled = { list: [], tombstones: {} }
  let written = 0
  const settle = async (id, mine) => {
    const held = await settleOne(fs, uid, id, { ...mine, now })
    if (held.wrote) written += 1
    if (held.project) settled.list.push(held.project)
    else if (held.holds.deletedAt) settled.tombstones[id] = held.holds.deletedAt
    return held
  }
  try {
    for (const project of list) {
      if (!project || project.id == null) continue
      const bytes = payloadBytes(project)
      if (bytes > DOC_BYTE_BUDGET) {
        return { ok: false, reason: 'too-large', bytes, projectId: project.id }
      }
      const there = stored.get(project.id)
      const deletedAt = tombstones[project.id]
      if (there && !there.deletedAt && sameStamps(there, project) && there.colours === coloursOf(project) && (!deletedAt || outlives(project, deletedAt))) continue
      stored.set(project.id, (await settle(project.id, { project, deletedAt })).holds)
    }
    for (const [id, deletedAt] of Object.entries(tombstones)) {
      if (stored.get(id)?.deletedAt === deletedAt) continue
      // Still in the list, so settled above by the same rules.
      if (list.some((p) => p?.id === id)) continue
      const { wrote, holds } = await settle(id, { deletedAt })
      // A newer edit there outlives this delete. Noted as answered, so it is not asked again.
      stored.set(id, wrote ? holds : { ...holds, deletedAt })
    }
    if (unread) {
      // The shared document is only touched. Its index and version describe the whole account, and
      // a version set here would stop an unread older list from being moved across.
      await fs.setDoc(legacyRef(fs, uid), { _updatedAt: now }, { merge: true })
      return { ok: true, written, stored, settled }
    }
    // A delete the project outlived is not one any more. An empty map would replace the account's
    // own notes instead of adding to them, so it is left out.
    const living = new Set([...list, ...settled.list].map((p) => p?.id))
    const deleted = Object.fromEntries(Object.entries({ ...tombstones, ...settled.tombstones })
      .filter(([id]) => settled.tombstones[id] || !living.has(id)))
    await fs.setDoc(
      legacyRef(fs, uid),
      {
        index: list.map((p) => ({ id: p.id, updatedAt: p.updatedAt || null })),
        ...(Object.keys(deleted).length ? { deleted } : null),
        v: SYNC_SCHEMA_VERSION_PER_PROJECT,
        _updatedAt: now,
      },
      { merge: true },
    )
    return { ok: true, written, stored, settled }
  } catch (error) {
    return { ok: false, reason: classifyError(error), error }
  }
}

/**
 * Move an account from the v1 document to v2 documents.
 *
 * SAFE TO RUN TWICE, and the two properties that make it so are worth naming:
 *
 *   1. It is a write-if-newer, not a write, checked again as each one is written. A project whose per-document copy
 *      already carries the same `updatedAt` is skipped, so a second run writes
 *      nothing at all and `migrated` comes back 0.
 *   2. IT NEVER DELETES THE v1 DOCUMENT. `list` is left exactly as it was, as a
 *      frozen pre-migration copy of everything the account had. Only `index`,
 *      `deleted` and `v` are written over it, with merge: true.
 *
 * The second run's store is byte-identical to the first's when `now` is fixed —
 * which is what tests/unit/project-sync.test.js asserts rather than argues.
 */
export async function migrateToPerProject(fs, uid, opts = {}) {
  const now = opts.now ?? Date.now()
  let head
  try {
    head = await fs.getDoc(legacyRef(fs, uid))
  } catch (error) {
    return { ok: false, reason: classifyError(error), error }
  }
  if (!head.exists()) return { ok: true, migrated: 0, skipped: 0, reason: 'nothing-to-migrate' }

  const data = head.data() || {}
  const list = Array.isArray(data.list) ? data.list : []
  const tombstones = normaliseTombstones(data.deleted)

  let existing
  try {
    existing = await fs.getDocs(projectsCollection(fs, uid))
  } catch (error) {
    return { ok: false, reason: classifyError(error), error }
  }
  // { deleted, updatedAt } rather than a bare timestamp: a live project with no
  // `updatedAt` and a tombstone both read as "null", and conflating them would
  // make the migration skip a tombstone it had never written.
  const already = new Map()
  existing.forEach((d) => {
    const v = d.data() || {}
    already.set(d.id, {
      deleted: !!v.deletedAt,
      updatedAt: v.project?.updatedAt ?? v.updatedAt ?? null,
      designAt: v.project ? designTime(v.project) : null,
    })
  })

  let migrated = 0
  let skipped = 0
  try {
    for (const project of list) {
      if (!project || project.id == null) continue
      if (tombstones[project.id]) { skipped += 1; continue }
      const there = already.get(project.id)
      // Present, not a tombstone, and not older than what we hold — nothing to
      // do. This is the line that makes a second run a no-op.
      if (there && !there.deleted && newerSide(there.updatedAt, project.updatedAt) !== 'remote') {
        skipped += 1
        continue
      }
      // Settled, not written: this can still be running after the pull gave up on it, and an edit or a
      // delete sent since then is newer than what was read above.
      const settled = await settleOne(fs, uid, project.id, { project, now })
      if (settled.wrote) migrated += 1
      else skipped += 1
    }
    for (const [id, deletedAt] of Object.entries(tombstones)) {
      const there = already.get(id)
      // Already a tombstone, or a live copy edited after this delete: the edit
      // wins, the same rule mergeProjects() applies.
      if (there?.deleted || (there && newerSide(deletedAt, there.designAt) === 'remote')) {
        skipped += 1
        continue
      }
      const settled = await settleOne(fs, uid, id, { deletedAt, now })
      if (settled.wrote) migrated += 1
      else skipped += 1
    }
    await fs.setDoc(
      legacyRef(fs, uid),
      {
        index: list
          .filter((p) => p && p.id != null && !tombstones[p.id])
          .map((p) => ({ id: p.id, updatedAt: p.updatedAt || null })),
        ...(Object.keys(tombstones).length ? { deleted: tombstones } : null),
        v: SYNC_SCHEMA_VERSION_PER_PROJECT,
        migratedAt: now,
      },
      { merge: true },
    )
  } catch (error) {
    return { ok: false, reason: classifyError(error), error, migrated, skipped }
  }
  return { ok: true, migrated, skipped }
}
