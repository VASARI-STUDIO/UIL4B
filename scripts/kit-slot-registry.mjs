// The slot registry of each v2 kit: every piece of text, logo or picture a person could change on a page, found by drawing the kit's
// pages once and reading the data-slot attributes the page functions write (see slotAttr in 08_v2_book/lib/blocks.js).
//
//   node scripts/kit-slot-registry.mjs            write api/_lib/exportThemes/v2/slots/<kit>.json for the four kits
//   node scripts/kit-slot-registry.mjs --check    exit 1 when a committed file is out of date
//
// One entry per slot: { type: 'text' | 'logo' | 'image', default, limit, pages, shapes, size, lines, width }.
//   pages   every page that draws the slot (a shared slot, such as the footer, lists them all)
//   limit   the most characters that still fit the slot at its smallest allowed size, set in the widest common glyphs of the face
//   drawing true when the slot is several pieces laid out together, which one line of text would flatten (left out of the editor's list)
//   shapes  'sample' (the kit's own sample brand) and/or 'project' (a project's brand laid over the kit)
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { slotProbe } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/blocks.js'
import { faceFor, measure } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/fit.js'
import { KITS, SIZES, SHAPES, renderKitPages } from './kit-render-pages.mjs'
import { DESIGN } from './kit-zip-trees.mjs'

const { parseFragment } = createRequire(import.meta.url)('parse5')
const HERE = dirname(fileURLToPath(import.meta.url))
export const SLOTS_DIR = join(HERE, '..', 'api', '_lib', 'exportThemes', 'v2', 'slots')
// The smallest a slot's type may be set at is this share of its drawn size (judgement; the editor's two steps down), never under 12 px.
export const MIN_SCALE = 0.75, MIN_SIZE = 12
// The widest common glyphs, in the mix a name or a sentence holds them: the limit is counted in these, so any text of that many characters fits.
const WIDE = 'MWmwOQDHNGAUBwmMwW0'

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const plain = (html) => decode(String(html).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim()
/**
 * True when a slot is a small drawing, not a line of words: its markup sets words against words with no space between them (a mail's name,
 * line and address, each its own element). Written over as one text it would lose its layout, so the editor never lists it. Styled words
 * inside a sentence keep their spaces and stay a text.
 */
export const isDrawing = (html) => /[\p{L}\p{N}.,!?]\u0001+[\p{L}\p{N}]/u.test(String(html).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '\u0001'))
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

// A slot the server turns into brand data (so one edit reaches the book, the title, the website and the page PNG):
//   brand: 'name'      the brand name, set on the brand before the kit reads it (every output)
//   brand: 'colour'    a palette-page colour name: the server reads which colour the page draws there for this project, then renames that
//                      colour on the brand. `twin` is the slot the A4 page draws the same name in, where it is not the same slot.
//   brand: 'colour-alias'  that A4 slot
//   brand: 'line' | 'about'  the website's line and about text
// The name is fixed here; the others are found by drawing a project whose colours, line and about carry marker words and keeping the
// palette (or any) slot whose words are exactly that marker, so only a one-to-one slot is ever linked. Two probes (3 and 5 colours)
// of each must both draw the slot as a colour name. A nine-colour project has name slots no smaller palette draws.
const BRAND_NAME_SLOT = 'all.name'
const NAME_LIMIT = 19 // the tightest limit the kits' own name slot has (Foundry's cover)
// The longest colour name each palette swatch draws cleanly (two lines at most, no split word, clear of the words and swatches beside
// it), measured in a browser on project palettes of three, five and nine colours, wide and A4, with the name set as an edit is. The
// general capacity() sum is far too small here: a swatch wraps a name, and the server already draws project names this long.
// Fieldwork's A4 names were tried up to 40 letters, the longest words tried. Toolbook's page sets every name to fit its own block. A palette-page slot with no entry keeps the capacity() number.
export const COLOUR_NAME_LIMITS = {
  '38-foundry': { 'palette.text-b5': 19, 'palette.text-b6': 19, 'palette.text-b7': 19, 'palette.text-b8': 19, 'palette.text': 27, 'palette.text-b': 37, 'palette.text-b2': 19, 'palette.text-b3': 19, 'palette.text-b4': 19, 'palette.text2': 37 },
  '42-fieldwork': { 'palette.text-i': 24, 'palette.text-i2': 24, 'palette.text-i3': 24, 'palette.text-i4': 24, 'palette.text-i5': 24, 'palette.text-i6': 24, 'palette.text-i7': 24, 'palette.text-i8': 24, 'palette.text-i9': 24, 'palette.text-f9': 40, 'palette.text-f': 40, 'palette.text-f2': 40, 'palette.text-f3': 40, 'palette.text-f4': 40, 'palette.text-f5': 40, 'palette.text-f6': 40, 'palette.text-f7': 40, 'palette.text-f8': 40 },
  '43-daybook': { 'palette.text-d': 40, 'palette.text-d2': 26, 'palette.text-d3': 16, 'palette.text-d4': 16, 'palette.text-d5': 20, 'palette.text-d6': 20, 'palette.text-d7': 16, 'palette.text-d8': 16, 'palette.text-d9': 16, 'palette.text-b7': 24, 'palette.text-b8': 24, 'palette.text-b9': 24, 'palette.text-b': 24, 'palette.text-b2': 24, 'palette.text-b3': 24, 'palette.text-b4': 24, 'palette.text-b5': 24, 'palette.text-b6': 24 },
  '45-uil4b': { 'palette.name': 24, 'palette.name2': 24, 'palette.name3': 24, 'palette.name4': 24, 'palette.name5': 24, 'palette.name6': 24, 'palette.name7': 24, 'palette.name8': 24, 'palette.name9': 24, 'palette.name10': 24, 'palette.name11': 24, 'palette.name12': 24 },
}
const KIT_DIRS = { '38-foundry': '38_foundry', '42-fieldwork': '42_fieldwork', '43-daybook': '43_daybook', '45-uil4b': '45_uil4b' }
const FIVE = { palette: { base: '#2F6B4F', harmony: 'auto', colors: ['#2F6B4F', '#1B1F1C', '#E9C46A', '#F4F1EA', '#C8553D'] }, fonts: DESIGN.fonts }
export const NINE = { palette: { base: '#2F6B4F', harmony: 'auto', colors: [...FIVE.palette.colors, '#3A5BA0', '#8E5A9B', '#D98E04', '#777F7A'] }, fonts: DESIGN.fonts }
async function brandSlots(kit) {
  const found = [] // one map per probe: slot id -> brand field
  const drawnAs = {} // colour slot -> the event that drew it
  for (const design of [DESIGN, FIVE, NINE]) {
    const map = {}
    for (const size of SIZES) {
      const events = []
      slotProbe.log = (e) => { if (e.P.ctx.size.key === size) events.push(e) } // the A4 palette also draws the 16:9 one, to match its slot ids
      let drawn
      try { drawn = await renderKitPages(kit, 'project', size, { design, line: 'Zqline', about: 'Zqabout', colourNames: (k) => `Zq${k}` }) } finally { slotProbe.log = null }
      const names = drawn.theme.colours.map((c) => c.name)
      for (const e of events) {
        if (e.type !== 'text') continue
        const text = plain(e.o.html ?? e.o.h ?? e.o.label ?? '')
        const page = e.P.ctx.id
        const m = /^Zq(\d+)$/.exec(text)
        if (m && page === 'palette' && e.id.startsWith('palette.')) {
          if (!names.includes(text)) continue
          drawnAs[e.id] = drawnAs[e.id] || e
          if (size === 'wide') map[e.id] = 'colour'
          else map[e.id] = map[e.id] || 'colour-alias'
        } else if (size === 'wide' && text === 'Zqline') map[e.id] = 'line'
        else if (size === 'wide' && text === 'Zqabout') map[e.id] = 'about'
      }
    }
    found.push(map)
  }
  // the first probe to draw a slot names it; a later one that draws it as something else (a ratio where a name was) says nothing
  const fields = {}
  for (const map of found) for (const [id, field] of Object.entries(map)) fields[id] = fields[id] || field
  return { fields, drawnAs }
}

/** The registry of one kit: { kit, pages, slots }. */
export async function buildRegistry(kit) {
  const slots = {}, pages = [], seenText = {}
  for (const shape of SHAPES) for (const size of SIZES) {
    const events = []
    slotProbe.log = (e) => { if (e.P.ctx.size.key === size) events.push(e) } // the A4 palette also draws the 16:9 one, to match its slot ids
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
      if (type === 'text' && isDrawing(e.o.html ?? e.o.h ?? e.o.label ?? '')) cur.drawing = true
    }
  }
  // a slot drawn on many pages shows the words most of them draw (the first page may draw a variant); its limit is never under that default
  for (const [id, c] of Object.entries(seenText)) {
    const best = [...c].reduce((a, b) => (b[1] > a[1] ? b : a))[0], cur = slots[id]
    if (best !== cur.default) { cur.default = best; cur.limit = Math.max(cur.limit, [...best].length) }
  }
  const linked = await brandSlots(kit)
  // the name slots only a larger palette draws
  for (const [id, e] of Object.entries(linked.drawnAs)) if (!slots[id]) slots[id] = { type: 'text', default: 'Colour name', ...capacity({ ...e, text: 'Colour name' }), pages: ['palette'], shapes: ['project'] }
  for (const [id, field] of Object.entries(linked.fields)) if (slots[id]) { slots[id].brand = field; if (!slots[id].shapes.includes('project')) slots[id].shapes.push('project') }
  // the palette's name slots hold what their swatch was measured to draw (the A4 page's names are slots of their own, not linked)
  for (const [id, n] of Object.entries(COLOUR_NAME_LIMITS[kit])) if (slots[id]) slots[id].limit = Math.max(n, [...slots[id].default].length)
  // a kit that never draws the bare name as words (Fieldwork) still has the name slot: the editor lists it, the server sets it on the brand
  if (!slots[BRAND_NAME_SLOT]) {
    const sample = (await import(`../api/_lib/exportThemes/fonts/v2/03_themes/${KIT_DIRS[kit]}/index.js`)).default
    slots[BRAND_NAME_SLOT] = { type: 'text', default: sample.brand.name, size: 16, lines: 1, width: 0, limit: Math.max(NAME_LIMIT, [...sample.brand.name].length), pages: ['cover'], shapes: ['project'] }
  }
  if (slots[BRAND_NAME_SLOT]) { slots[BRAND_NAME_SLOT].brand = 'name'; if (!slots[BRAND_NAME_SLOT].shapes.includes('project')) slots[BRAND_NAME_SLOT].shapes.push('project') }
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
