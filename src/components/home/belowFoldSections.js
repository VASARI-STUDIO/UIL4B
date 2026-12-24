// THE HOMEPAGE'S BELOW-THE-FOLD SECTION CHUNKS, AND WHEN TO FETCH THEM.
//
// Spectrum.jsx hands each loader to lazy(). `prefetchBelowFold` calls the same
// loaders once the page is idle, with nothing mounted: the chunk and its
// stylesheet are in the cache by the time a section's stand-in comes within
// reach of the viewport, so the section mounts at once and a fast scroll does not
// sit on an empty stand-in while a download runs. Mounting stays with
// DeferredSection, which still waits for the stand-in to be near.

// One import() per section, shared by lazy(), the idle prefetch and DeferredSection, so every
// caller waits on the same promise. A failed import is forgotten so a retry fetches again.
const once = (load) => {
  let pending
  return () => {
    if (!pending) pending = load().catch((error) => { pending = undefined; throw error })
    return pending
  }
}
export const loadBookmarks = once(() => import('./HomeBookmarks'))
export const loadTry = once(() => import('./HomeTry'))
export const loadExports = once(() => import('./HomeExports'))
export const loadShowcase = once(() => import('./HomeShowcase'))
export const loadPlans = once(() => import('./HomePlans'))

// A phone has its own five, so it never downloads the wide page's.
export const PHONE = '(max-width: 767px)'
export const loadPhoneBookmarks = once(() => import('./phone/PhoneBookmarks'))
export const loadPhoneTools = once(() => import('./phone/PhoneTools'))
export const loadPhoneExports = once(() => import('./phone/PhoneExports'))
export const loadPhoneKits = once(() => import('./phone/PhoneKits'))
export const loadPhonePlans = once(() => import('./phone/PhonePlans'))

// In the order a visitor reaches them.
const WIDE_LOADERS = [loadBookmarks, loadTry, loadExports, loadShowcase, loadPlans]
const PHONE_LOADERS = [loadPhoneBookmarks, loadPhoneTools, loadPhoneExports, loadPhoneKits, loadPhonePlans]

// A pause after the load event before the first chunk, so the first screen's
// own work is finished and the browser is not asked for more while it paints.
const START_DELAY_MS = 1500
// The longest a chunk waits for an idle moment before it goes anyway.
const IDLE_TIMEOUT_MS = 4000

function whenIdle(run) {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS })
    return () => window.cancelIdleCallback(id)
  }
  const id = window.setTimeout(run, 200)
  return () => window.clearTimeout(id)
}

/** Starts fetching the section chunks one at a time, each in an idle callback,
 *  after the page has loaded. Skipped when the visitor has asked to save data.
 *  Returns a function that stops it. */
export function prefetchBelowFold() {
  if (typeof window === 'undefined') return () => {}
  if (navigator.connection?.saveData) return () => {}

  const loaders = window.matchMedia?.(PHONE).matches ? PHONE_LOADERS : WIDE_LOADERS
  let cancelled = false
  let cancelStep = () => {}
  let startTimer = 0
  let index = 0

  const step = () => {
    if (cancelled || index >= loaders.length) return
    // A failed download is not reported here: the section asks for the same
    // chunk when it mounts and handles the failure there.
    loaders[index++]().catch(() => {}).finally(() => {
      if (!cancelled) cancelStep = whenIdle(step)
    })
  }
  const begin = () => {
    startTimer = window.setTimeout(() => { cancelStep = whenIdle(step) }, START_DELAY_MS)
  }

  const onLoad = () => begin()
  if (document.readyState === 'complete') begin()
  else window.addEventListener('load', onLoad, { once: true })

  return () => {
    cancelled = true
    cancelStep()
    window.clearTimeout(startTimer)
    window.removeEventListener('load', onLoad)
  }
}
