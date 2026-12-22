// A stored map keyed by account that every open tab writes: the saved projects
// and the record of deletes.
//
// A tab's own copy is only as new as its last read, so writing it back would
// drop what another tab has saved since. Every change is therefore made on a
// fresh read of storage and written at once. DOM-free so a unit test can pin it.

export function sharedStore(key, storage = () => globalThis.localStorage) {
  // What a refused write (full or blocked storage) left only in this tab.
  let unwritten = null

  const read = () => {
    if (unwritten) return unwritten
    try { return JSON.parse(storage().getItem(key) || '{}') || {} } catch { return {} }
  }

  return {
    read,
    /** Change one account's entry on the latest copy, write it, and return the whole map. */
    update(account, change) {
      const all = read()
      const next = { ...all, [account]: change(all[account]) }
      try {
        storage().setItem(key, JSON.stringify(next))
        unwritten = null
      } catch {
        unwritten = next
      }
      return next
    },
    /** Another writer has replaced the stored copy: read it, not this tab's unwritten one. */
    forget() { unwritten = null },
  }
}
