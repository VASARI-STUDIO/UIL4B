// A project's edits to the four guideline kits: words, and which pages are on and in what order.
//
//   const store = createKitEditStore({ projectId, storage, getSlots, preload, remote })
//   store.prepare(kit)          load the kit's registry copy (then the other three) and its saved edits; resolves when `kit` is ready
//   store.setText(kit, id, words) / resetText(kit, id)
//   store.setPageOn(kit, pageId, on) / movePage(kit, pageId, toIndex) / resetPage(kit, pageId)
//   store.undo() / redo()       one step is one action; a shared word (name, line, about) written to all four kits is one step
//   store.editsFor(kit)         the exact body shape the server takes
//   store.editsToSend(kit)      the same, or undefined when the kit has no edits (the requests send nothing then)
//   store.subscribe(fn), store.getVersion()   for useSyncExternalStore
//
// Where it keeps them: localStorage, one record per kit, key `kitEdits:{projectKey}:{kit}` (the key is made from ids the app holds,
// never from a stored or URL value). With `remote` (only while KIT_EDITS_SYNC_ENABLED is true) each change is also written to the
// account; a refused write reloads the record and keeps the local copy as a conflict.
import { KITS, SHARED_FIELDS, brandSlots, isKit } from './slots.js'
import { cleanRecord, cleanSlotText, emptyRecord, isEmptyRecord, readStored, serialise, toBody, LOCKED_PAGES } from './clean.js'

export const HISTORY_LIMIT = 100
export const SIGNED_OUT = 'signed-out'
const ID = /^[A-Za-z0-9_-]{1,128}$/

export const storageKey = (projectId, kit) => `kitEdits:${typeof projectId === 'string' && ID.test(projectId) ? projectId : SIGNED_OUT}:${kit}`

const clone = (r) => ({ ...r, text: Object.assign(Object.create(null), r.text), pages: { order: [...r.pages.order], off: [...r.pages.off] } })

export function createKitEditStore({ projectId = null, storage = null, getSlots, preload, remote: remote0 = null, limit = HISTORY_LIMIT } = {}) {
  let remote = remote0
  const key = typeof projectId === 'string' && ID.test(projectId) ? projectId : SIGNED_OUT
  const records = new Map()       // kit -> record, for kits whose saved edits have been read
  const revs = new Map()          // kit -> the account's rev we last saw
  const conflicts = new Map()     // kit -> { theirs: record }
  const status = new Map()        // kit -> 'saved' | 'saving' | 'failed' | 'blocked'
  const ready = new Map()
  const listeners = new Set()
  let undoStack = [], redoStack = [], version = 0, blocked = false

  const emit = () => { version += 1; for (const fn of listeners) fn() }
  const reg = (kit) => (isKit(kit) ? getSlots(kit) : null)
  const rec = (kit) => records.get(kit) || emptyRecord(kit)

  // ---- storage ----------------------------------------------------------------------------------------------------------------
  function read(kit) {
    let raw
    try { raw = storage ? storage.getItem(storageKey(key, kit)) : null } catch { raw = null }
    return readStored(kit, raw, reg(kit))
  }
  function write(kit) {
    if (!storage) return
    const r = rec(kit)
    try {
      if (isEmptyRecord(r)) storage.removeItem(storageKey(key, kit))
      else storage.setItem(storageKey(key, kit), serialise(r))
      blocked = false
    } catch { blocked = true }
  }

  // ---- loading ----------------------------------------------------------------------------------------------------------------
  function prepare(kit) {
    if (!isKit(kit)) return Promise.resolve(false)
    if (!ready.has(kit)) {
      const one = (k) => Promise.resolve(preload ? preload(k) : getSlots(k)).then((r) => {
        if (r && !records.has(k)) { records.set(k, read(k)); emit() }
        return Boolean(r)
      })
      const first = one(kit)
      ready.set(kit, first)
      // The other kits load after the chosen one: a shared word is written to all four.
      first.then(() => Promise.all(KITS.filter((k) => k !== kit).map((k) => { if (!ready.has(k)) ready.set(k, one(k)); return ready.get(k) })))
    }
    return ready.get(kit)
  }

  // ---- one step of history ----------------------------------------------------------------------------------------------------
  // `next` is a Map kit -> new record. Nothing is recorded when nothing changed.
  // `group`: a change with the same group as the last step joins it (typing in one field is one undo step, not one per key).
  function commit(next, group) {
    const before = new Map(), after = new Map()
    for (const [kit, r] of next) {
      const was = rec(kit)
      if (serialise(was) === serialise(r)) continue
      before.set(kit, was)
      after.set(kit, r)
    }
    if (!after.size) return false
    apply(after)
    const top = undoStack[undoStack.length - 1]
    if (group && top && top.group === group && top.before) {
      for (const [kit, r] of before) if (!top.before.has(kit)) top.before.set(kit, r)
      for (const [kit, r] of after) top.after.set(kit, r)
      redoStack = []
      emit()
      return true
    }
    undoStack.push({ before, after, group })
    if (undoStack.length > limit) undoStack.shift()
    redoStack = []
    emit()
    return true
  }
  function apply(map) {
    for (const [kit, r] of map) { records.set(kit, r); write(kit); push(kit) }
  }
  /** A change kept outside this store (a colour) joins the same history. A step with the last one's group joins it. */
  function record({ undo: back, redo: again }, group) {
    const top = undoStack[undoStack.length - 1]
    if (group && top && top.group === group && top.redo) top.redo = again
    else {
      undoStack.push({ undo: back, redo: again, group })
      if (undoStack.length > limit) undoStack.shift()
    }
    redoStack = []
    emit()
  }
  function undo() {
    const step = undoStack.pop()
    if (!step) return false
    if (step.undo) step.undo(); else apply(step.before)
    redoStack.push(step); emit(); return true
  }
  function redo() {
    const step = redoStack.pop()
    if (!step) return false
    if (step.redo) step.redo(); else apply(step.after)
    undoStack.push(step); emit(); return true
  }

  // ---- words ------------------------------------------------------------------------------------------------------------------
  const brandOf = (kit, id) => reg(kit)?.slots[id]?.brand
  const isShared = (field) => SHARED_FIELDS.includes(field)

  function setText(kit, id, words, group) {
    const r = reg(kit)
    if (!r || !records.has(kit) || !Object.hasOwn(r.slots, id)) return false
    const field = brandOf(kit, id)
    const next = new Map()
    if (isShared(field)) {
      // Every slot the registry marks with this brand field, in all four kits, in one step. Needs the four copies loaded.
      if (!KITS.every((k) => records.has(k))) return false
      for (const k of KITS) {
        const copy = clone(rec(k))
        for (const [sid, cap] of Object.entries(brandSlots[k][field])) {
          const s = cleanSlotText(words, cap)
          if (s) copy.text[sid] = s; else delete copy.text[sid]
        }
        next.set(k, copy)
      }
    } else {
      const copy = clone(rec(kit))
      const s = cleanSlotText(words, r.slots[id].limit)
      if (s) copy.text[id] = s; else delete copy.text[id]
      next.set(kit, copy)
    }
    return commit(next, group)
  }
  const resetText = (kit, id, group) => setText(kit, id, '', group)

  // ---- pages ------------------------------------------------------------------------------------------------------------------
  // `order` holds the whole list of the kit's pages in the edited order, or nothing when it is the kit's own order.
  const fullOrder = (kit) => {
    const r = reg(kit), o = rec(kit).pages.order
    return [...o.filter((x) => r.pages.includes(x)), ...r.pages.filter((x) => !o.includes(x))]
  }
  const withOrder = (kit, copy, list) => {
    const same = list.length === reg(kit).pages.length && list.every((x, i) => x === reg(kit).pages[i])
    copy.pages.order = same ? [] : list
    return copy
  }
  function setPageOn(kit, pageId, on) {
    if (!reg(kit) || !records.has(kit) || !reg(kit).pages.includes(pageId) || LOCKED_PAGES.includes(pageId)) return false
    const copy = clone(rec(kit))
    copy.pages.off = copy.pages.off.filter((x) => x !== pageId)
    if (!on) copy.pages.off.push(pageId)
    return commit(new Map([[kit, copy]]))
  }
  function movePage(kit, pageId, toIndex) {
    if (!reg(kit) || !records.has(kit) || !reg(kit).pages.includes(pageId) || LOCKED_PAGES.includes(pageId) || !Number.isInteger(toIndex)) return false
    const list = fullOrder(kit).filter((x) => x !== pageId)
    list.splice(Math.min(Math.max(toIndex, 1), list.length), 0, pageId) // the cover stays first
    return commit(new Map([[kit, withOrder(kit, clone(rec(kit)), list)]]))
  }
  /** Put one page back: on, and in the kit's own place. */
  function resetPage(kit, pageId) {
    if (!reg(kit) || !records.has(kit) || !reg(kit).pages.includes(pageId)) return false
    const copy = clone(rec(kit))
    copy.pages.off = copy.pages.off.filter((x) => x !== pageId)
    const home = reg(kit).pages
    const list = fullOrder(kit).filter((x) => x !== pageId)
    // back before the first page that follows it in the kit's own order
    const after = home.slice(home.indexOf(pageId) + 1).find((x) => list.includes(x))
    list.splice(after ? list.indexOf(after) : list.length, 0, pageId)
    return commit(new Map([[kit, withOrder(kit, copy, list)]]))
  }
  function resetAll(kit) {
    if (!isKit(kit) || !records.has(kit)) return false
    return commit(new Map([[kit, emptyRecord(kit)]]))
  }

  // ---- what is sent -----------------------------------------------------------------------------------------------------------
  const editsFor = (kit) => toBody(rec(kit))
  const editsToSend = (kit) => (isKit(kit) && !isEmptyRecord(rec(kit)) ? editsFor(kit) : undefined)

  // ---- signed out, then in ----------------------------------------------------------------------------------------------------
  /** Move edits made while signed out to this project (when it has none for that kit). */
  function adoptSignedOut() {
    if (!storage || key === SIGNED_OUT) return false
    let moved = false
    for (const kit of KITS) {
      if (!records.has(kit) || !isEmptyRecord(rec(kit))) continue
      let raw
      try { raw = storage.getItem(storageKey(SIGNED_OUT, kit)) } catch { raw = null }
      const r = readStored(kit, raw, reg(kit))
      if (isEmptyRecord(r)) continue
      records.set(kit, r); write(kit); push(kit)
      try { storage.removeItem(storageKey(SIGNED_OUT, kit)) } catch { /* left in place */ }
      moved = true
    }
    if (moved) emit()
    return moved
  }

  // ---- another tab ------------------------------------------------------------------------------------------------------------
  /** A `storage` event: read it the same way as any stored value; a different record is offered, never applied. */
  function onStorage(event) {
    if (!event || typeof event.key !== 'string') return false
    const kit = KITS.find((k) => event.key === storageKey(key, k))
    if (!kit || !records.has(kit)) return false
    const theirs = readStored(kit, event.newValue, reg(kit))
    if (serialise(theirs) === serialise(rec(kit))) return false
    conflicts.set(kit, { theirs })
    emit()
    return true
  }

  // ---- the account (flag on) --------------------------------------------------------------------------------------------------
  function push(kit) {
    if (!remote) return
    status.set(kit, 'saving')
    const snapshot = rec(kit)
    Promise.resolve(remote.save(kit, snapshot, revs.get(kit) || 0)).then(async (res) => {
      if (res?.ok) { revs.set(kit, res.rev); status.set(kit, 'saved') }
      else if (res?.refused) {
        const now = await remote.load(kit)
        if (now) { revs.set(kit, now.rev); conflicts.set(kit, { theirs: cleanRecord(kit, now.data, reg(kit)) }) }
        status.set(kit, 'saved')
      } else status.set(kit, 'failed')
      emit()
    }).catch(() => { status.set(kit, 'failed'); emit() })
  }
  /** Resolve a conflict: 'theirs' takes the other copy (history starts again), 'mine' keeps this one (and writes it over). */
  function resolve(kit, which) {
    const c = conflicts.get(kit)
    if (!c) return false
    conflicts.delete(kit)
    if (which === 'theirs') { records.set(kit, c.theirs); write(kit); undoStack = []; redoStack = [] } else push(kit)
    emit()
    return true
  }

  return {
    prepare, setText, resetText, setPageOn, movePage, resetPage, resetAll, record, undo, redo, editsFor, editsToSend,
    adoptSignedOut, onStorage, resolve,
    setRemote: (r) => { remote = r },
    canUndo: () => undoStack.length > 0, canRedo: () => redoStack.length > 0,
    isReady: (kit) => records.has(kit),
    conflictFor: (kit) => conflicts.has(kit),
    statusOf: (kit) => (blocked ? 'blocked' : status.get(kit) || 'saved'),
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn) },
    getVersion: () => version,
  }
}
