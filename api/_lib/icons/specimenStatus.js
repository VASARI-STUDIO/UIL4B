// Is /create/icons/<name>/styles a real page? Asked by middleware.js, which
// answers for an address vercel.json cannot list: the names are Iconify's, far
// too many to write out as rewrites.
//
// Real means Iconify draws the icon. A full ref (`ph:heart`) is looked up in
// its own pack. A bare name (`home`) is what IconStyleSpecimen reads it as:
// Lucide first, then every other pack it asks for the same base name.
//
// When Iconify cannot be reached the answer is "yes": a shared link to a real
// icon must not turn into a 404 because an upstream was slow.

import { parseIconRef } from '../../../src/data/iconGroups.js'
import { STYLE_SETS, splitStyle } from '../../../src/utils/iconStyleVariants.js'

const HOST = 'https://api.iconify.design'
const SLUG = /^[a-z0-9]+([-_]+[a-z0-9]+)*$/
const PATH = /^\/create\/icons\/([^/]+)\/styles\/?$/

/** The icon ref in a styles-page path, or null when it is not one a pack could use. */
export function specimenRef(pathname) {
  const segment = PATH.exec(pathname)?.[1]
  if (!segment) return null
  let param
  try { param = decodeURIComponent(segment) } catch { return null }
  if (param.length > 120) return null
  const bare = !param.includes(':')
  const { pack, name } = parseIconRef(bare ? `lucide:${param}` : param)
  return SLUG.test(pack) && SLUG.test(name) ? { pack, name, bare } : null
}

// true: the pack draws it. false: it does not. null: no answer.
async function draws(pack, names, fetchImpl) {
  try {
    const res = await fetchImpl(`${HOST}/${pack}.json?icons=${names.join(',')}`, { signal: AbortSignal.timeout(2500) })
    if (res.status === 404) return false
    if (!res.ok) return null
    const data = await res.json()
    if (!data || typeof data !== 'object') return false
    return names.some((n) => Object.hasOwn(data.icons || {}, n) || Object.hasOwn(data.aliases || {}, n))
  } catch {
    return null
  }
}

/** Should this styles-page path answer as a page? */
export async function specimenExists(pathname, fetchImpl = fetch) {
  const ref = specimenRef(pathname)
  if (!ref) return false
  const own = await draws(ref.pack, [ref.name], fetchImpl)
  if (own !== false || !ref.bare) return own !== false
  const { base } = splitStyle(ref.pack, ref.name)
  const others = await Promise.all(Object.entries(STYLE_SETS)
    .filter(([pack]) => pack !== ref.pack)
    .map(([pack, styles]) => draws(pack, styles.map((s) => `${base}${s.suffix}`), fetchImpl)))
  return others.some((answer) => answer !== false)
}
