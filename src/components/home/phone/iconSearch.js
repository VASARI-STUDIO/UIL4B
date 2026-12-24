import { iconifyFetch, ICONIFY_HOST, HELD_HEADER } from '../../../utils/iconifyFetch'
import { safeBody } from '../try/iconBody'

// Finds Phosphor's Regular icons for a word and reads their drawings. Each drawing is checked
// (iconBody.js) before the page draws it. Nothing is asked for until somebody types.

const WEIGHT = /-(bold|fill|duotone|light|thin)$/
const NAME = /^[a-z0-9-]{1,48}$/

const read = (path) => iconifyFetch(`${ICONIFY_HOST}/${path}`, { timeout: 8000 })
  .then((r) => (r && r.ok && !r.headers.get(HELD_HEADER) ? r.json() : Promise.reject(new Error('refused'))))

/** Up to `most` icons as [{ name, body }]. Rejects when the icons can't be reached. */
export async function findIcons(text, most) {
  const found = await read(`search?query=${encodeURIComponent(text)}&prefixes=ph&limit=200`)
  const names = [...new Set((found?.icons || []).map((n) => String(n).replace(/^ph:/, '').replace(WEIGHT, '')))]
    .filter((n) => NAME.test(n)).slice(0, most)
  if (!names.length) return []
  const set = await read(`ph.json?icons=${names.join(',')}`)
  return names.map((name) => ({ name, body: safeBody(set?.icons?.[name]?.body) })).filter((i) => i.body)
}
