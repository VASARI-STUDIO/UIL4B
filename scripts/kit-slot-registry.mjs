// The slot registry of each v2 kit: every piece of text, logo or picture a person could change on a page, found by drawing the kit's
// pages once and reading the data-slot attributes the page functions write (see slotAttr in 08_v2_book/lib/blocks.js).
//
//   node scripts/kit-slot-registry.mjs            write api/_lib/exportThemes/v2/slots/<kit>.json for the four kits
//   node scripts/kit-slot-registry.mjs --check    exit 1 when a committed file is out of date
//
// One entry per slot: { type: 'text' | 'logo' | 'image', default, limit, pages, shapes, size, lines, width }.
//   pages   every page that draws the slot (a shared slot, such as the footer, lists them all)
//   limit   the most characters that still fit the slot at its smallest allowed size, set in the widest common glyphs of the face
//   shapes  'sample' (the kit's own sample brand) and/or 'project' (a project's brand laid over the kit)
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { slotProbe } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/blocks.js'
import { faceFor, measure } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/fit.js'
import { KITS, SIZES, SHAPES, renderKitPages } from './kit-render-pages.mjs'

const { parseFragment } = createRequire(import.meta.url)('parse5')
const HERE = dirname(fileURLToPath(import.meta.url))
export const SLOTS_DIR = join(HERE, '..', 'api', '_lib', 'exportThemes', 'v2', 'slots')
// The smallest a slot's type may be set at is this share of its drawn size (judgement; the editor's two steps down), never under 12 px.
export const MIN_SCALE = 0.75, MIN_SIZE = 12
// The widest common glyphs, in the mix a name or a sentence holds them: the limit is counted in these, so any text of that many characters fits.
const WIDE = 'MWmwOQDHNGAUBwmMwW0'

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const plain = (html) => decode(String(html).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim()
/** True when a text holds words: a run of two letters or more once colours, numbers and units are set aside. */
export const hasWords = (text) => /\p{L}{2,}/u.test(String(text).replace(/#[0-9a-f]{3,8}\b/gi, ' ').replace(/\d+(?:\.\d+)?\s*(?:px|pt|em|rem|ms|x|%|ch)\b/gi, ' '))

/** Every text node of a page that sits outside a data-slot / data-fixed element and holds words: [{ text, path }]. */
export function unslotted(html) {
  const out = []
  const walk = (node, covered, path) => {
    if (node.nodeName === '#text') { if (!covered && hasWords(node.value)) out.push({ text: node.value.trim(), path }); return }
    const a = Object.fromEntries((node.attrs || []).map((x) => [x.name, x.value]))
    if (['style', 'script', 'title'].includes(node.tagName)) return
    const here = covered || 'data-slot' in a || 'data-fixed' in a
    const label = `${path}>${node.tagName || ''}${a.class ? '.' + a.class.split(' ')[0] : ''}`
    for (const c of node.childNodes || []) walk(c, here, label)
  }
  walk(parseFragment(html), false, '')
  return out
}

// ---- measuring a slot
function capacity(e) {
  const { P, o, text } = e
  const f = o.f || 'b', role = f === 'd' ? 'display' : f === 'm' ? 'mono' : 'body'
  const size = o.size ?? 16, min = Math.max(MIN_SIZE, Math.round(size * MIN_SCALE)), wt = o.wt ?? (f === 'd' ? P.theme.type.displayWeight : 400)
  const face = faceFor(P.theme, role, wt), track = o.ls ?? (f === 'd' ? P.theme.type.track(size) : 0)
  const x = o.right != null ? 0 : o.x ?? 0
  const width = o.w ?? Math.max(0, (o.right != null ? o.right : P.g.right) - (o.right != null ? P.g.margin : x))
  const per = measure(WIDE, face, min, track) / [...WIDE].length
  const natural = o.w != null ? Math.max(1, Math.ceil(measure(text, face, size, track) / o.w)) : 1
  const lines = o.lines ?? natural
  return { size, lines, width: Math.round(width), limit: Math.max(1, [...text].length, Math.floor((width * lines) / per)) }
}

/** The registry of one kit: { kit, pages, slots }. */
export async function buildRegistry(kit) {
  const slots = {}, pages = [], seenText = {}
  for (const shape of SHAPES) for (const size of SIZES) {
    const events = []
    slotProbe.log = (e) => events.push(e)
    let drawn
    try { drawn = await renderKitPages(kit, shape, size) } finally { slotProbe.log = null }
    if (shape === 'sample' && size === 'wide') pages.push(...drawn.map((p) => p.id))
    for (const e of events) {
      const type = e.type
      e.text = type === 'text' ? plain(e.o.html ?? e.o.h ?? e.o.label ?? '') : ''
      if (type === 'text' && !hasWords(e.text)) continue
      const page = e.id.startsWith(`${e.P.ctx.id}.`) ? e.P.ctx.id : null
      const cur = slots[e.id] || (slots[e.id] = { type, default: e.text, ...(type === 'text' ? capacity(e) : {}), pages: [], shapes: [] })
      // a shared slot has to fit every page that draws it: it takes the tightest limit (never under its own default)
      if (type === 'text' && cur.limit != null) { const cap = capacity(e); if (cap.limit < cur.limit) cur.limit = Math.max(cap.limit, [...cur.default].length) }
      if (type === 'text') { const c = seenText[e.id] || (seenText[e.id] = new Map()); c.set(e.text, (c.get(e.text) || 0) + 1) }
      if (page && !cur.pages.includes(page)) cur.pages.push(page)
      if (!page && !cur.pages.includes(e.P.ctx.id)) cur.pages.push(e.P.ctx.id)
      if (!cur.shapes.includes(shape)) cur.shapes.push(shape)
    }
  }
  // a slot drawn on many pages shows the words most of them draw (the first page may draw a variant); its limit is never under that default
  for (const [id, c] of Object.entries(seenText)) {
    const best = [...c].reduce((a, b) => (b[1] > a[1] ? b : a))[0], cur = slots[id]
    if (best !== cur.default) { cur.default = best; cur.limit = Math.max(cur.limit, [...best].length) }
  }
  return { kit, pages, slots: Object.fromEntries(Object.entries(slots).sort(([a], [b]) => a.localeCompare(b))) }
}
export const registryText = (r) => JSON.stringify(r, null, 1) + '\n'
export const registryFile = (kit) => join(SLOTS_DIR, `${kit}.json`)

if (process.argv[1] && process.argv[1].endsWith('kit-slot-registry.mjs')) {
  const check = process.argv.includes('--check')
  let stale = 0
  mkdirSync(SLOTS_DIR, { recursive: true })
  for (const kit of KITS) {
    const r = await buildRegistry(kit), text = registryText(r), file = registryFile(kit)
    if (check) { if (!existsSync(file) || readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== text) { stale++; console.log('out of date:', kit) } continue }
    writeFileSync(file, text)
    console.log(kit, Object.keys(r.slots).length, 'slots on', r.pages.length, 'pages')
  }
  if (stale) process.exit(1)
}
