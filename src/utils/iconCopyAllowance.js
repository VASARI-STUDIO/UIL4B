// The free daily icon-copy allowance, kept in one place so every surface that copies an icon
// counts against the same tally.
//
// A free (or signed-out) visitor gets FREE_COPIES_PER_DAY copies per local day, stored as
// { date: 'YYYY-MM-DD', count } under COPY_DAY_KEY. A new day starts the count again. Pro has
// no limit, so callers check `isPro` first and never touch the tally for a Pro account.
//
// `storage` is injectable (it defaults to localStorage) so the count can be tested without a browser.

export const COPY_DAY_KEY = 'vs-icon-copy-day'
export const FREE_COPIES_PER_DAY = 10

/** What the upgrade prompt says when the day's copies are used up. */
export const COPY_LIMIT_PROMPT = Object.freeze({
  title: 'You’ve hit today’s free copy limit',
  subtitle: `The free plan includes ${FREE_COPIES_PER_DAY} icon copies per day. The counter resets tomorrow. Go Pro for unlimited copies.`,
})

export function localDay(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const defaultStorage = () => (typeof localStorage === 'undefined' ? null : localStorage)

/** Copies made today. A stored count from another day, or one that cannot be read, is zero. */
export function readCopyCount(storage = defaultStorage(), now = new Date()) {
  try {
    const o = JSON.parse(storage?.getItem(COPY_DAY_KEY) || 'null')
    return o && o.date === localDay(now) ? (Number(o.count) || 0) : 0
  } catch { return 0 }
}

/** Count one more copy for today. */
export function bumpCopyCount(storage = defaultStorage(), now = new Date()) {
  try {
    storage?.setItem(COPY_DAY_KEY, JSON.stringify({ date: localDay(now), count: readCopyCount(storage, now) + 1 }))
  } catch { /* storage full or blocked: the copy still happened */ }
}

/** True when a non-Pro viewer has used today's allowance. */
export function copyLimitReached(isPro, storage = defaultStorage(), now = new Date()) {
  return !isPro && readCopyCount(storage, now) >= FREE_COPIES_PER_DAY
}
