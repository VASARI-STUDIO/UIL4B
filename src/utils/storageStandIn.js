// A browser set to block site data throws on every use of localStorage and sessionStorage, even
// `typeof localStorage`. This gives such a visit a store in memory, so pages open and work until
// the tab reloads; nothing is kept after that. main.jsx imports it before anything reads storage.

/** The part of the Storage interface this app uses. */
export function memoryStore() {
  const held = new Map()
  return {
    get length() { return held.size },
    key: (i) => [...held.keys()][i] ?? null,
    getItem: (k) => held.get(String(k)) ?? null,
    setItem: (k, v) => { held.set(String(k), String(v)) },
    removeItem: (k) => { held.delete(String(k)) },
    clear: () => held.clear(),
  }
}

/** Puts a memory store in place of each blocked one. Returns the names it replaced. */
export function standInForBlockedStorage(win) {
  return ['localStorage', 'sessionStorage'].filter((name) => {
    try { void win[name]; return false } catch { /* blocked */ }
    try { Object.defineProperty(win, name, { configurable: true, value: memoryStore() }); return true } catch { return false }
  })
}

const replaced = typeof window === 'undefined' ? [] : standInForBlockedStorage(window)

/** True when nothing saved in this browser outlasts a reload, so the page must not say it is kept. */
export const localIsTemporary = replaced.includes('localStorage')

/** True when this tab's session store will not outlive a reload. */
export const sessionIsTemporary = replaced.includes('sessionStorage')
