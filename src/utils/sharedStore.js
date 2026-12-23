// A stored map keyed by account that every open tab writes: the saved projects
// and the record of deletes.
//
// A tab's own copy is only as new as its last read, so writing it back would
// drop what another tab has saved since. Every change is therefore made on a
// fresh read of storage and written at once. A change storage refuses (full or
// blocked) is held in this tab, laid over every fresh read, and written again
// with the next save. DOM-free so a unit test can pin it.

import { mergeProjects, newerSide } from './projectSync.js'

const NOT_SAVED_MESSAGE = 'That project could not be saved. Your work is kept here. Try again.'
/** The error a save throws when nothing was stored; the code tells it from the project cap. */
export const notSavedError = () => Object.assign(new Error(NOT_SAVED_MESSAGE), { code: 'project-not-saved' })
/** For a surface that only holds the message. */
export const isNotSavedMessage = (message) => message === NOT_SAVED_MESSAGE
export const isNotSavedError = (error) => error?.code === 'project-not-saved'
/** The project was saved somewhere else after the working design was opened from it. */
export const changedElsewhereError = () => Object.assign(new Error('This project was changed somewhere else since you opened it'), { code: 'project-changed-elsewhere' })
export const isChangedElsewhereError = (error) => error?.code === 'project-changed-elsewhere'

// An account's entry is a list of records with ids, or a map of id to value.
const byId = (value) => (Array.isArray(value)
  ? new Map(value.map((item) => [item.id, item]))
  : new Map(Object.entries(value || {})))
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const isRecord = (value) => !!value && typeof value === 'object'

/** Add what turns `before` into `after` to the changes still to be written. */
function note(changes, before, after) {
  const was = byId(before)
  const now = byId(after)
  for (const [id, value] of now) {
    const old = was.get(id)
    if (was.has(id) && same(old, value)) continue
    const held = changes.get(id)
    // `fields` names what an edit changed; null means the whole value is new.
    let fields = null
    if (was.has(id) && isRecord(value) && !(held && !held.gone && !held.fields)) {
      const keys = Object.keys({ ...old, ...value }).filter((key) => !same(old[key], value[key]))
      fields = [...new Set([...(held?.fields || []), ...keys])]
    }
    changes.set(id, { value, fields })
  }
  for (const id of was.keys()) if (!now.has(id)) changes.set(id, { gone: true })
}

/**
 * A held record against the fresh copy, by the rules two devices are merged by
 * (projectSync). Undefined when a delete noted since removes it.
 */
function settle(mine, fresh, tombstones) {
  const [record] = mergeProjects([mine], fresh ? [fresh] : [], { localTombstones: tombstones }).list
  // An icon choice has its own stamp, so the later one stays whichever copy won.
  const icon = [mine, fresh].find((copy) => copy && newerSide(record?.iconAt, copy.iconAt) === 'remote')
  return record && icon ? { ...record, icon: icon.icon, iconAt: icon.iconAt } : record
}

/** Lay the held changes over a fresh copy of the entry. */
function lay(entry, { list, changes }, tombstones) {
  const out = byId(entry)
  for (const [id, { value, fields, gone }] of changes) {
    const fresh = out.get(id)
    if (gone) out.delete(id)
    else if (!list) out.set(id, value)
    // An edit to a record another tab has since deleted leaves it deleted.
    else if (!fields || fresh) {
      const mine = fields ? { ...fresh, ...Object.fromEntries(fields.map((key) => [key, value[key]])) } : value
      const record = settle(mine, fresh, tombstones)
      if (record) out.set(id, record)
      else out.delete(id)
    }
  }
  return list ? [...out.values()] : Object.fromEntries(out)
}

/** `tombstones(account)` gives the noted deletes, so a held record cannot outlive one. */
export function sharedStore(key, storage = () => globalThis.localStorage, { tombstones } = {}) {
  // What storage refused, by account.
  const held = new Map()

  const stored = () => {
    try { return JSON.parse(storage().getItem(key) || '{}') || {} } catch { return {} }
  }
  const read = () => {
    const all = stored()
    for (const [account, pending] of held) all[account] = lay(all[account], pending, tombstones?.(account))
    return all
  }
  const write = (all) => {
    try {
      storage().setItem(key, JSON.stringify(all))
      held.clear()
      return true
    } catch {
      return false
    }
  }

  return {
    read,
    /**
     * Change one account's entry on the latest copy, write it, and return the
     * whole map. With `keepRefused: false` a refused write changes nothing and
     * returns null.
     */
    update(account, change, { keepRefused = true } = {}) {
      const all = read()
      const before = all[account]
      const after = change(before)
      const next = { ...all, [account]: after }
      if (write(next)) return next
      if (!keepRefused) return null
      const pending = held.get(account) || { list: Array.isArray(after), changes: new Map() }
      note(pending.changes, before, after)
      held.set(account, pending)
      return next
    },
    /** Try again to write what storage refused. */
    flush() { if (held.size) write(read()) },
    /** True while this tab holds changes storage refused. */
    holding: () => held.size > 0,
    /** The account signed out or its data was cleared here: drop what was held. */
    forget() { held.clear() },
  }
}

/**
 * Delete a record and note that it was deleted. The note is written first, so
 * a tab that reads between the two writes never takes the record for a new one.
 */
export function deleteWithTombstone(list, tombstones, account, id, record) {
  const notes = tombstones.update(account, record)
  const next = list.update(account, (items) => (items || []).filter((item) => item.id !== id))
  return [next, notes]
}

/**
 * Change the record with this id on the latest copy. Returns null when it is
 * no longer there (deleted elsewhere), or when the write was refused and
 * `keepRefused` is false.
 */
export function changeExisting(store, account, id, change, opts) {
  if (!(store.read()[account] || []).some((item) => item.id === id)) return null
  return store.update(account, (items) => (items || []).map((item) => (item.id === id ? change(item) : item)), opts)
}
