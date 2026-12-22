// The brand guidelines website (step 2 of the export kits): one HTML page per kit, fed by a JSON block this file writes.
//
//   siteData(theme, brand, design, { embed })  -> the page's data object (the shape of the kit pages' brand-northbridge.js)
//   buildKitSite({ themeId, theme, brand, design, free }) -> { html, files }  the page and its fonts, for the zip
//   buildKitSitePreview(...)                                -> { html }        the same page, fonts inside it, for an iframe srcdoc
//   hasKitSite(themeId)
//
// The page runs script and the customer's words go into it, so nothing from the customer is ever markup:
//   - every string is cleaned here (control and direction-override characters out, length capped) and goes in as JSON text;
//   - a colour is a six-digit hex or it is dropped; a mark is path characters only, or a data-URI picture; a font is a catalogue
//     family, its files are read from the app's own font folder, never from a path the customer sent;
//   - the JSON sits in <script type="application/json">, with < > & U+2028 U+2029 written as \u escapes, so no text can close the tag;
//   - the page carries a Content-Security-Policy meta: no network, no frames, script only by the hash of its own code.
// The page then checks the data again before it uses it (guard() in each template), and puts text in through esc().

import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve, sep } from 'node:path'
import { OFL_LICENCE, APACHE_LICENCE, UFL_LICENCE } from '../fontLicence.js'
import { sfntOf } from '../fonts/v2/08_v2_book/lib/site/fontFiles.js'
import { drawable, fileWord } from '../../../../src/config/kitLetters.js'
import { appFiles } from '../fonts/v2/08_v2_book/lib/site/appExports.js'

// kit id -> its page (copied from the studio's 05_webpage by hand; the markup, script and style are the studio's, apart from the data
// block, guard() and the picture mark, which this app adds).
const SITES = Object.freeze({ '45-uil4b': true, '38-foundry': true, '42-fieldwork': true, '43-daybook': true })
export const hasKitSite = (id) => typeof id === 'string' && Object.hasOwn(SITES, id)

// The book pages that stand behind a part of the site (a kit's map). The site draws its own sections from the brand's data, so a part
// leaves it only where a page maps to it: every site hides its Voice section once its voice and words are empty, so turning off the
// pages that hold them leaves the section out. Daybook's book has no such pages, so its site never changes.
const SITE_PAGES = Object.freeze({
  '38-foundry': { voice: 'voice', words: 'words' }, '42-fieldwork': { voice: 'voice', words: 'words' },
  '45-uil4b': { voice: 'voice', words: 'words' }, '43-daybook': {},
})
export function siteHidden(themeId, theme) {
  const off = theme?.pageEdit?.off || [], map = SITE_PAGES[themeId] || {}
  return { voice: Boolean(map.voice) && off.includes(map.voice), words: Boolean(map.words) && off.includes(map.words) }
}

// The app-ready files a Free kit leaves out (see the edition gate in buildKitSite), and the one line the Free page shows in their place.
const PRO_ONLY_PATH = /^(?:figma\/|adobe\/)/
const PRO_FILES_NOTE = Object.freeze({ group: 'Figma and Adobe files', note: 'The Figma variables, Tokens Studio and Adobe swatch files (.ase, .aco) come with Pro.' })

const FONT_ROOT = resolve(fileURLToPath(new URL('../fonts/', import.meta.url)))
// the folders a site font may come from: the shared font folder and each kit's own fonts/ folder, nothing else
const inFontFolder = (dir) => dir === FONT_ROOT || (dir.startsWith(join(FONT_ROOT, 'v2', '03_themes') + sep) && /^[\\/][0-9]{2}_[a-z0-9]+[\\/]fonts$/.test(dir.slice(join(FONT_ROOT, 'v2', '03_themes').length)))
const templateOf = (id) => readFileSync(new URL(`../fonts/v2/sites/${id}.html`, import.meta.url), 'utf8')

// ---- clean values -------------------------------------------------------------------------------------------------------------
// Text: a string, normalised, with control, zero-width and direction-override characters removed, capped.
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2028\u2029\u2060-\u206F\uFEFF\uFFF9-\uFFFC]/g
export function cleanText(v, max = 200) {
  if (typeof v !== 'string') return ''
  return v.normalize('NFC').replace(UNSAFE_CHARS, '').replace(/\s+/g, ' ').trim().slice(0, max)
}
export const HEX = /^#[0-9A-Fa-f]{6}$/
const PATH_DATA = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,+\-\s]+$/
const FAMILY = /^[A-Za-z0-9][A-Za-z0-9 .-]{0,59}$/
// The main line a brand without one carries; no website prints it, the headline is the brand's name instead.
const NO_LINE = /^(?:Your main line goes here\.?|Write this in your own words\.)$/i
// The example copy of a brand that has not written its voice; a website never prints it.
const FILLER = /^(?:Write this in your own words\.|Writing rule \d+|Write this \d+|Not this \d+|Trait \d+|A (?:second|third) line\.)$/i
const PLACEHOLDER = /^(?:Your name|Your title|Your phone number|Write this in your own words\.)$|\.example$/i
const slugOf = (s) => fileWord(s) || 'brand'
const WNAME = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' }
const JOBS = { ground: 'The page.', text: 'Text and the mark.', action: 'Actions and links.', highlight: 'The highlight. One thing a page.', panel: 'Panels and dark grounds.', support: 'A supporting colour.' }

// ---- the mark -----------------------------------------------------------------------------------------------------------------
const num = (n) => Math.round(n * 100) / 100
// The same rounded rectangle drawn the other way round, so under the non-zero rule it is a hole in the one drawn with rr.
const rrBack = (x, y, w, h, r) => `M${x + r} ${y}A${r} ${r} 0 0 0 ${x} ${y + r}V${y + h - r}A${r} ${r} 0 0 0 ${x + r} ${y + h}H${x + w - r}A${r} ${r} 0 0 0 ${x + w} ${y + h - r}V${y + r}A${r} ${r} 0 0 0 ${x + w - r} ${y}Z`
const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`

// A logo drawn only with <path d> elements of one colour, as a single path. Anything else (shapes, text, images, gradients, strokes,
// transforms, several paths) is not flattened, because flattening would change how it looks: it is shown as a picture instead.
export function singlePath(svg) {
  const body = String(svg).replace(/^[\s\S]*?<svg\b[^>]*>/i, '').replace(/<\/svg>\s*$/i, '')
  if (/<(?!\/?(?:path|g|title|desc)\b)[a-z!?]/i.test(body)) return null
  const tags = [...body.matchAll(/<path\b([^>]*?)\/?>/gi)]
  if (tags.length !== 1) return null
  const attrs = tags[0][1]
  if (/\b(?:stroke|transform|clip-path|mask|filter|style|opacity)\s*=/i.test(attrs) || /<g\b[^>]*\b(?:transform|style|clip-path|mask|filter|opacity)\s*=/i.test(body)) return null
  const fill = /\bfill\s*=\s*"([^"]*)"/i.exec(attrs)
  if (fill && !/^(?:#[0-9a-f]{3,8}|currentColor|black|white|none)$/i.test(fill[1]) ) return null
  if (fill && /^none$/i.test(fill[1])) return null
  const d = /\bd\s*=\s*"([^"]*)"/i.exec(attrs)?.[1]?.trim()
  return d && d.length < 20000 && PATH_DATA.test(d) ? d : null
}

function svgBoxOf(svg) {
  const open = /<svg\b[^>]*>/i.exec(svg)?.[0] || ''
  const vb = /\bviewBox\s*=\s*"([^"]+)"/i.exec(open)?.[1]?.trim().split(/[\s,]+/).map(Number)
  if (vb?.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0) return { x: vb[0], y: vb[1], w: vb[2], h: vb[3] }
  const w = parseFloat(/\swidth\s*=\s*"([\d.]+)/i.exec(open)?.[1]), h = parseFloat(/\sheight\s*=\s*"([\d.]+)/i.exec(open)?.[1])
  return w > 0 && h > 0 ? { x: 0, y: 0, w, h } : { x: 0, y: 0, w: 100, h: 100 }
}

const PICTURE = /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/
const PICTURE_MAX = 900_000
const MAGIC = { png: [0x89, 0x50, 0x4e, 0x47], jpeg: [0xff, 0xd8, 0xff], gif: [0x47, 0x49, 0x46, 0x38], webp: [0x52, 0x49, 0x46, 0x46] }
// The project's raster logo, only if its bytes are the type it says.
function bitmapLogo(design) {
  const src = design && typeof design === 'object' && design.logo && typeof design.logo.src === 'string' ? design.logo.src : ''
  if (src.length > PICTURE_MAX || !PICTURE.test(src)) return null
  const kind = /^data:image\/(\w+);/.exec(src)[1]
  const head = Buffer.from(src.slice(src.indexOf(',') + 1, src.indexOf(',') + 24), 'base64')
  return MAGIC[kind].every((b, i) => head[i] === b) ? src : null
}

// The monogram the kits draw without a logo (a rounded square outline and the first letter), as outlines, so it is one path.
export function monogram(theme) {
  let ch = [...cleanText(theme.brand?.name || '', 80)][0]?.toUpperCase() || ''
  // Drawn to be filled with the non-zero rule (`nz`): a variable font's letter is built of overlapping strokes, which the even-odd rule
  // would cut away where they cross. The ring's inner edge runs the other way, so it is still a hole.
  const ring = `${rr(0.5, 0.5, 63, 63, 15.5)}${rrBack(3.5, 3.5, 57, 57, 12.5)}`
  const out = { w: 64, h: 64, view: [0, 0, 64, 64], d: ring, nz: true }
  try {
    const ot = createRequire(import.meta.url)('opentype.js')
    const fam = /'([^']+)'/.exec(theme.fonts.display)?.[1]
    const f = theme.fonts.files.find((x) => x.family === fam && x.weight === theme.type.displayWeight) || theme.fonts.files.find((x) => x.family === fam)
    const file = ownFontFile(theme, f, ['.ttf'])
    if (!file || !ch) return out
    const b = readFileSync(file), font = ot.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
    ch = drawable(font, ch)
    const size = 38, adv = font.getAdvanceWidth(ch, size)
    out.d = ring + font.getPath(ch, num(32 - adv / 2), 45, size).toPathData(2)
    const bb = font.getPath(ch, 0, 0, size).getBoundingBox(), w = bb.x2 - bb.x1, h = bb.y2 - bb.y1
    if (w > 0 && h > 0) out.crop = { w: num(w), h: num(h), nz: true, d: font.getPath(ch, -bb.x1, -bb.y1, size).toPathData(2) }
  } catch { /* the ring alone */ }
  return out
}

function markOf(theme, design) {
  const logo = theme.logo
  if (logo?.svg) {
    const box = svgBoxOf(logo.svg), d = singlePath(logo.svg)
    if (d) return { w: num(box.w), h: num(box.h), view: [box.x, box.y, box.w, box.h], d, ...(box.x || box.y ? { origin: [box.x, box.y] } : {}) }
    const img = `data:image/svg+xml;base64,${Buffer.from(logo.svg, 'utf8').toString('base64')}`
    return { w: num(box.w), h: num(box.h), d: '', img }
  }
  if (logo?.image) return { w: logo.image.w, h: logo.image.h, d: '', img: logo.image.src }
  const bmp = bitmapLogo(design)
  if (bmp) return { w: 200, h: 100, d: '', img: bmp }
  return monogram(theme)
}

// ---- fonts --------------------------------------------------------------------------------------------------------------------
// A font file of this theme, only from inside the app's own font folder and only a font type.
function ownFontFile(theme, f, exts = ['.woff2']) {
  if (!f || typeof f.file !== 'string') return null
  try {
    const file = resolve(fileURLToPath(new URL(f.file.replace(/\.[^.]+$/, exts[0]), theme.dir)))
    return inFontFolder(dirname(file)) && exts.includes(file.slice(file.lastIndexOf('.'))) ? file : null
  } catch { return null }
}

function faceOf(theme, family, embed, bundle) {
  const files = theme.fonts.files.filter((f) => f.family === family && !f.style)
  const weights = [...new Set(files.map((f) => Number(f.weight)).filter((w) => Number.isFinite(w)))].sort((a, b) => a - b)
  const out = { family: FAMILY.test(family) ? family : 'sans-serif', weights: weights.map((w) => [w, WNAME[w] || `Weight ${w}`]), files: [] }
  if (!FAMILY.test(family)) return out
  for (const f of files) {
    const path = ownFontFile(theme, f)
    if (!path) continue
    let bytes
    try { bytes = readFileSync(path) } catch { continue }
    const w = Number(f.weight), name = `${family.replace(/[^A-Za-z0-9]+/g, '')}-${w}.woff2`
    const uri = `data:font/woff2;base64,${bytes.toString('base64')}`
    const label = `${family} ${WNAME[w] || w}`
    if (embed) out.files.push({ weight: String(w), src: uri, label })
    else { bundle[`fonts/${name}`] = bytes; out.files.push({ weight: String(w), src: `fonts/${name}`, data: uri, label }) }
  }
  return out
}

// ---- the data -----------------------------------------------------------------------------------------------------------------
const splitLine = (text) => {
  const t = cleanText(text, 120)
  if (t.length <= 16 || !t.includes(' ')) return [t]
  const mid = t.length / 2
  let best = -1
  ;[...t].forEach((ch, i) => { if (ch === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i })
  return [t.slice(0, best), t.slice(best + 1)]
}
const STATUS = [['success', 'Success', 'Something worked.'], ['warning', 'Warning', 'Take care here.'], ['danger', 'Error', 'Something went wrong.'], ['info', 'Information', 'Worth knowing.']]
const DEFAULT_COLOURS = [{ name: 'Ink', hex: '#16181D', job: 'Text and the mark.' }, { name: 'Paper', hex: '#F6F4EF', job: 'The page.' }, { name: 'Accent', hex: '#1F5FA8', job: 'Actions and links.' }]

/**
 * The page's data for this brand, with every value cleaned. `embed` puts the font files inside the data (a preview); otherwise they go
 * into `bundle` ({ path: Buffer }) for the zip and the data holds the relative path as well as the bytes, so the page works when it is
 * opened from disk.
 */
export function siteData(theme, brand, design, { embed = false, bundle = {}, free = true, hide = {} } = {}) {
  const b = theme.brand || {}
  // the person's edits to the words the site draws from brand data (see brandEdits in kitEdits.js)
  const se = theme.siteEdit || {}
  const name = cleanText(b.name, 80) || 'Your name'
  const raw = (theme.colours || []).filter((c) => c && typeof c.hex === 'string' && HEX.test(c.hex))
  const seen = new Set()
  const colours = (raw.length ? raw : DEFAULT_COLOURS).slice(0, 9).map((c) => {
    let n = cleanText(se.colours && Object.hasOwn(se.colours, c.name) ? se.colours[c.name] : c.name, 60) || 'Colour', k = n.toLowerCase(), i = 1
    while (seen.has(k)) { i += 1; k = `${n.toLowerCase()} ${i}` }
    if (i > 1) n = `${n} ${i}`
    seen.add(k)
    return { name: n, hex: c.hex.toUpperCase(), job: cleanText(c.job, 120) || JOBS[c.role] || JOBS.support, ...(Number(c.share) > 0 ? { share: Math.min(100, Math.round(Number(c.share))) } : {}) }
  })
  const byHex = (c) => (c?.hex ? colours.find((x) => x.hex === String(c.hex).toUpperCase())?.name : undefined)
  const pal = theme.pal || {}
  const fam = (css) => /'([^']+)'/.exec(String(css))?.[1] || ''
  const display = fam(theme.fonts.display), body = fam(theme.fonts.body)
  const font = faceOf(theme, display, embed, bundle)
  font.display = Number(theme.type?.displayWeight) || font.weights[0]?.[0] || 400
  font.licence = cleanText(theme.faceInfo?.[0]?.licence, 80) || 'SIL Open Font Licence 1.1'
  if (body && body !== display) font.text = faceOf(theme, body, embed, bundle)
  // where the drawn font is a stand-in, the one plain line saying so; where the person set a heading letter spacing, its em
  const note = (theme.faceInfo || []).map((r) => cleanText(r?.note, 160)).filter(Boolean).join(' ')
  if (note) font.note = note
  if (Number.isFinite(theme.headingSpacing)) font.spacing = theme.headingSpacing
  // the status colours the person set, at their Base step; a project that set none carries none
  const status = theme.status ? STATUS.map(([key, name, job]) => ({ name, hex: String(theme.status.light[key].base).toUpperCase(), job })).filter((c) => HEX.test(c.hex)) : []
  // every ramp, under the name its colour has on this page, for the CSS and JSON the page saves
  const tints = (theme.source?.tintRamps || []).map((r) => ({ name: colours.find((c) => c.hex === r.of)?.name || cleanText(r.name, 60) || 'Colour', steps: r.steps.filter((s) => HEX.test(s.hex)).map((s) => [cleanText(String(s.step), 4), s.hex]) }))
  const prose = (v, n) => { const s = cleanText(v, n); return PLACEHOLDER.test(s) || FILLER.test(s) ? '' : s }
  const card = (v) => { const s = cleanText(v, 120); return s && !PLACEHOLDER.test(s) ? s : '' }
  const contact = {}
  for (const [k, v] of [['site', b.site], ['name', b.contactName], ['role', b.contactRole], ['email', b.email], ['phone', b.phone]]) { const s = card(v); if (s) contact[k] = s }
  const real = (v, n) => { const t = cleanText(v, n); return FILLER.test(t) ? '' : t }
  const voice = hide.voice ? [] : (b.voice || []).slice(0, 4).map((v) => ({ title: real(v.t, 120), example: real(v.ex, 240) })).filter((v) => v.title || v.example)
  const words = hide.words ? [] : (b.words || []).slice(0, 5).map((w) => ({ write: real(w.write, 160), not: real(w.not, 160) })).filter((w) => w.write && w.not)
  return {
    name, file: slugOf(name),
    line: splitLine(!cleanText(se.line ?? b.line, 120) || NO_LINE.test(cleanText(se.line ?? b.line, 120)) ? name : (se.line ?? b.line)),
    about: prose(se.about ?? b.description, 400), support: prose(b.supports?.[0]?.t, 200) || prose(b.audience, 200),
    version: cleanText(b.version, 80),
    contact, free: free === true, ...(free === true ? { proFiles: PRO_FILES_NOTE } : {}),
    paper: byHex(pal.ground) || colours[0].name, ink: byHex(pal.ink) || colours[0].name, accent: byHex(pal.accent) || colours[Math.min(1, colours.length - 1)].name,
    colours, ...(status.length ? { status } : {}), tints, mark: markOf(theme, design), font, voice, words,
  }
}

// ---- the page -----------------------------------------------------------------------------------------------------------------
// JSON for a <script type="application/json"> block: nothing in it can end the tag, open a comment, or break a JS string.
export function jsonForScript(data) {
  return JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)
}

const BRAND_BLOCK = '<script type="application/json" id="brand"></script>'
const RUN_OPEN = '<script>\n'

export function csp(scriptHash) {
  return `default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src 'self' data:; script-src 'sha256-${scriptHash}'; base-uri 'none'; form-action 'none'`
}

/** The base64 SHA-256 of the template's own script (the text node, leading newline included), which is what its CSP names. */
export function scriptHash(template) {
  if (!template.includes(BRAND_BLOCK) || !template.includes('<!--CSP-->')) throw new Error('site template is missing its data block or CSP slot')
  const at = template.indexOf(RUN_OPEN, template.indexOf(BRAND_BLOCK))
  const end = template.indexOf('</script>', at)
  if (at < 0 || end < 0) throw new Error('site template has no script')
  return createHash('sha256').update(template.slice(at + '<script>'.length, end)).digest('base64')
}

/** The four pages' script hashes, by kit id. The app's own policy has to allow an inline script by hash, if it ever stops allowing it outright. */
export const siteScriptHashes = () => Object.fromEntries(Object.keys(SITES).map((id) => [id, `sha256-${scriptHash(templateOf(id))}`]))

// The person's heading letter spacing on every rule that sets the display face (its weight is the display weight, or it is a display
// class or heading); other tracking, and tracking of 0, stays as the page set it. Only the style block changes, never the script.
const SPACED = /letter-spacing:\s*-?\d*\.?\d+em/
const DISPLAY_RULE = /\.d(?![\w-])|\.tester|(?:^|[\s,>+~])h[12](?![\w-])/
export function withHeadingSpacing(template, spacing) {
  if (!Number.isFinite(spacing)) return template
  const end = template.indexOf('</style>')
  if (end < 0) return template
  const css = template.slice(0, end).replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body) => {
    if (!SPACED.test(body)) return all
    return body.includes('var(--dw)') || DISPLAY_RULE.test(sel) ? `${sel}{${body.replace(SPACED, `letter-spacing:${spacing}em`)}}` : all
  })
  return css + template.slice(end)
}

// When the person set a body font apart from the heading font, the page's running text takes the body font (its body rule reads
// var(--text), which the page's script sets) and every rule that carries the display weight, a display class, a heading or a type
// specimen is pinned to the heading font. A page with one family is left as it is.
const SPECIMEN = ['.chars', '.alpha', '.seg button', '.step b']
export function withDisplayFace(template, data) {
  if (!data?.font?.text || !template.includes('var(--text,var(--font))')) return template
  const end = template.indexOf('</style>')
  if (end < 0) return template
  const css = template.slice(0, end), picked = new Set(SPECIMEN)
  css.replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body) => {
    if (/^\s*@/.test(sel) || sel.includes(':root')) return all
    if (body.includes('var(--dw)') || DISPLAY_RULE.test(sel)) sel.split(',').forEach((x) => { x = x.trim(); if (x && !x.startsWith('@')) picked.add(x) })
    return all
  })
  const rule = `${[...picked].join(',')}{font-family:var(--font),system-ui,sans-serif}.chars.bodyface{font-family:var(--text),system-ui,sans-serif}`
  return css + rule + template.slice(end)
}

// A long brand name on the page, at any width: text that holds the name and is wider than its box steps down until it fits, and may break
// at the smallest size, so it never runs off the page. Drawn text is measured after the fonts load, on a resize and when a section opens.
const FIT_NAME = `;(()=>{const words=JSON.parse(document.getElementById('brand').textContent).name.split(' ').filter(w=>w.length>3),done=new Map();let q=0;
const fit=()=>{q=0;for(const [e,f] of done){e.style.fontSize=f;e.style.overflowWrap=e.style.whiteSpace=''}done.clear();
const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),els=new Set();while(w.nextNode()){const e=w.currentNode.parentElement;if(e&&!e.closest('script,style,svg')&&words.some(x=>w.currentNode.data.includes(x)))els.add(e)}
const room=e=>{let end=innerWidth-8;for(let b=e;b&&b!==document.body;b=b.parentElement){const c=getComputedStyle(b);if(b!==e&&/auto|scroll/.test(c.overflowX))return Math.min(end,b.getBoundingClientRect().left+b.scrollWidth);if(/^(inline|contents)/.test(c.display))continue;const r=b.getBoundingClientRect();if(!r.width||!b.offsetWidth)return 0;end=Math.min(end,r.right-(parseFloat(c.paddingRight)+parseFloat(c.borderRightWidth))*r.width/b.offsetWidth)}return end};
for(const e of els){const g=document.createRange();g.selectNodeContents(e);let a=g.getBoundingClientRect(),end=room(e);if(!end||a.width<1||a.right<=end+1)continue;
done.set(e,e.style.fontSize);let s=parseFloat(getComputedStyle(e).fontSize);const low=Math.min(s,s<14?7:12);for(let i=0;i<6&&a.right>end+1&&s>low;i++){s=Math.max(low,Math.floor(s*Math.min(.97,Math.max(.2,(end-a.left)/a.width))*10)/10);e.style.fontSize=s+'px';a=g.getBoundingClientRect();end=room(e)}
if(a.right>end+1){e.style.whiteSpace='normal';e.style.overflowWrap='anywhere'}
for(const o of e.parentElement.children)if(o!==e&&els.has(o)&&o.tagName===e.tagName&&parseFloat(getComputedStyle(o).fontSize)>s){if(!done.has(o))done.set(o,o.style.fontSize);o.style.fontSize=s+'px'}}};
const ask=()=>{q=q||requestAnimationFrame(fit)};document.fonts.ready.then(ask);addEventListener('resize',ask);new MutationObserver(ask).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','open']})})();`
const isLongName = (name) => String(name || '').length > 24 || String(name || '').split(' ').some((w) => w.length > 13)
const withFittedName = (template, data) => {
  const end = template.lastIndexOf('</script>')
  return end < 0 || !isLongName(data?.name) ? template : template.slice(0, end) + FIT_NAME + template.slice(end)
}

/** The template with this data in it and its CSP meta set to the hash of the page's own script. */
export function assemble(template, data) {
  template = withHeadingSpacing(template, data?.font?.spacing)
  template = withDisplayFace(template, data)
  template = withFittedName(template, data)
  const hash = scriptHash(template)
  return template
    .replace('<!--CSP-->', () => `<meta http-equiv="Content-Security-Policy" content="${csp(hash)}">`)
    .replace(BRAND_BLOCK, () => `<script type="application/json" id="brand">${jsonForScript(data)}</script>`)
}

// The licences whose fonts may be handed on with the kit (the catalogue's own list, keyed by the family with its spaces and marks dropped).
const SHAREABLE = new Set(['OFL-1.1', 'Apache-2.0', 'UFL-1.0'])
let licenceMap
function licenceOf(family) {
  if (licenceMap === undefined) {
    try { licenceMap = JSON.parse(readFileSync(new URL('../../../../src/data/fontLicences.json', import.meta.url), 'utf8')) } catch { licenceMap = null }
  }
  return licenceMap ? licenceMap[family.toLowerCase().replace(/[^a-z0-9]/g, '')] || '' : 'OFL-1.1'
}

/**
 * The TTF of every face the theme draws with, for the desktop apps. A family whose licence is not one that allows sharing, or that has no
 * TTF beside its web font, is left out and named in `notShipped`, so the install note can say where to get it. Never throws.
 */
export function desktopFonts(theme) {
  const ttf = [], notShipped = [], seen = new Set()
  for (const f of theme.fonts?.files || []) {
    const family = String(f.family || '')
    if (!FAMILY.test(family) || notShipped.includes(family)) continue
    const path = SHAREABLE.has(licenceOf(family)) ? ownFontFile(theme, f, ['.ttf']) : null
    let bytes
    try { bytes = path ? sfntOf(readFileSync(path)) : null } catch { bytes = null }
    if (!bytes) { if (!ttf.some((x) => x.family === family)) notShipped.push(family); continue }
    const file = path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1)
    if (seen.has(file)) continue
    seen.add(file); ttf.push({ family, file, bytes })
  }
  return { ttf, notShipped: notShipped.filter((x) => !ttf.some((t) => t.family === x)) }
}

// One licence file per licence the shipped families carry, and FONTS.txt mapping every family to its licence and where to get it. A family
// under Apache or UFL is never described as OFL; one with no recorded licence says so.
const LICENCES = {
  'OFL-1.1': { file: 'OFL.txt', name: 'the SIL Open Font License, Version 1.1', short: 'SIL Open Font License 1.1', text: OFL_LICENCE },
  'Apache-2.0': { file: 'LICENSE-Apache-2.0.txt', name: 'the Apache License, Version 2.0', short: 'Apache License 2.0', text: APACHE_LICENCE },
  'UFL-1.0': { file: 'UFL.txt', name: 'the Ubuntu Font Licence, Version 1.0', short: 'Ubuntu Font Licence 1.0', text: UFL_LICENCE },
}
export function fontLicenceFiles(families) {
  const rows = [...new Set(families.filter(Boolean))].map((family) => ({ family, lic: LICENCES[licenceOf(family)] || null })), out = {}
  for (const lic of Object.values(LICENCES)) {
    const own = rows.filter((r) => r.lic === lic).map((r) => r.family)
    if (own.length) out[`fonts/${lic.file}`] = `The font files in this kit (${own.join(', ')}) are licensed under ${lic.name}.\n\n${lic.text}`
  }
  const pad = Math.max(6, ...rows.map((r) => r.family.length)) + 2
  const line = (r) => `${r.family.padEnd(pad)}${r.lic ? `${r.lic.short} (${r.lic.file})` : 'licence not recorded, so check the source before you share it'}\n${' '.repeat(pad)}https://fonts.google.com/specimen/${encodeURIComponent(r.family).replace(/%20/g, '+')}`
  out['fonts/FONTS.txt'] = `FONTS IN THIS KIT\n=================\n\nEach font below is licensed for use, embedding and sharing under the licence beside its name. The licence texts are in this folder.\n\n${rows.map(line).join('\n')}\n\nThe .woff2 files are for websites. The .ttf files in desktop/ are for installing on your computer.\n`
  return out
}

// ---- the design files the page lists beside its own downloads -----------------------------------------------------------------
// Built from the zip's real file names, so the page never names a file the zip does not hold. Each group is { group, note?, links }.
// The preview has no files beside it and carries no list; the page shows the list only when it has one.
export function downloadList(paths) {
  const has = (p) => paths.includes(p), out = [], link = (label, href) => ({ label, href })
  // First: it is the file that explains the rest.
  const readme = ['README.txt', 'INSTALL FONTS FIRST.txt'].filter(has)
  if (readme.length) out.push({ group: 'Read first', links: readme.map((p) => link(p.slice(0, -4).replace('README', 'About these files').replace('INSTALL FONTS FIRST', 'Install the fonts first'), p)) })
  const logos = []
  for (const kind of ['symbol', 'wordmark', 'lockup']) {
    const svg = paths.find((p) => new RegExp(`^logos/svg/[^/]+-${kind}-[a-z]+\\.svg$`).test(p))
    if (!svg) continue
    const K = kind[0].toUpperCase() + kind.slice(1), base = svg.slice(10, -4)
    logos.push(link(`${K} SVG`, svg))
    if (has(`logos/pdf/${base}.pdf`)) logos.push(link(`${K} PDF`, `logos/pdf/${base}.pdf`))
    if (has(`logos/png/${base}-2048.png`)) logos.push(link(`${K} PNG`, `logos/png/${base}-2048.png`))
  }
  // One logo group: the outlined files are linked; the rest of the folder is covered by it and named in the note.
  if (has('logos/README.txt')) logos.push(link('Logo folder guide', 'logos/README.txt'))
  const anyLogo = paths.some((p) => /^logos\/(?:png|pdf|svg)\//.test(p))
  if (logos.length) out.push({ group: 'Logos, outlined', ...(anyLogo ? { covers: ['logos/'] } : {}), note: 'The light version of each. The dark and brand-colour versions, the vector PDF and PNGs at 512, 1024 and 2048 are in the logos folder.', links: logos })
  const book = paths.find((p) => /^book\/[^/]+\.pdf$/.test(p))
  if (book) out.push({ group: 'Brand book', links: [link('Brand book PDF', book)] })
  const figma = paths.filter((p) => /^figma\/[^/]+\.(?:json|txt)$/.test(p))
  if (figma.length) out.push({ group: 'Figma', links: figma.map((p) => link(p.slice(6).replace('.tokens.json', ' variables').replace('tokens-studio.json', 'Tokens Studio').replace('HOW-TO-figma.txt', 'How to import'), p)) })
  const adobe = paths.filter((p) => /^adobe\/[^/]+\.(?:ase|aco)$/.test(p))
  if (adobe.length) out.push({ group: 'Adobe swatches', links: adobe.map((p) => link(p.endsWith('.ase') ? 'Swatches ASE' : 'Swatches ACO', p)) })
  const ttf = paths.filter((p) => /^fonts\/desktop\/[^/]+\.ttf$/.test(p)), lic = paths.filter((p) => /^fonts\/(?:FONTS|OFL|UFL|LICENSE-[A-Za-z0-9.-]+)\.txt$/.test(p))
  if (ttf.length) out.push({ group: 'Fonts for your computer', links: [...ttf.map((p) => link(`${p.slice(14, -4)} TTF`, p)), ...lic.map((p) => link(p.slice(6, -4), p))] })
  if (has('code/tokens.json')) out.push({ group: 'Code', links: [link('tokens.json', 'code/tokens.json')] })
  // What the links above leave out, named by group (each links one real file that explains the group; `covers` is the folder it stands for).
  if (paths.some((p) => /^fonts\/[^/]+\.woff2$/.test(p)) && has('fonts/FONTS.txt')) out.push({ group: 'Web fonts', covers: ['fonts/'], note: 'The .woff2 files for websites, each font listed in FONTS.txt', links: [link('Web fonts guide', 'fonts/FONTS.txt')] })
  return out.filter((g) => g.links.length)
}

/** Does the list name this zip path, by a link or by a group's `covers` folder? index.html is the page itself. */
export function listCovers(list, path) {
  return path === 'index.html' || list.some((g) => (g.covers || []).some((c) => path.startsWith(c)) || g.links.some((l) => l.href === path))
}

/** The names in the zip's fonts folder: { web, desktop, text }. The kits' files pages print these, so a page never names a font the zip lacks. */
export function kitFontNames(theme, brand, design) {
  const bundle = {}, data = siteData(theme, brand, design, { bundle }), dk = desktopFonts(theme)
  const names = (o) => Object.keys(o).filter((p) => p.startsWith('fonts/')).map((p) => p.slice(6))
  return { web: names(bundle), desktop: dk.ttf.map((f) => f.file), text: names(fontLicenceFiles(shippedFamilies(data, dk))) }
}
const shippedFamilies = (data, dk) => [data.font.family, data.font.text?.family, ...dk.ttf.map((t) => t.family)]

/**
 * { html, files } for the zip: index.html, the font files under fonts/ with their licences, and the files design apps open. `extra` is
 * more files for the zip (the logo pack, the book PDF), made by the caller; the page lists them.
 */
export function buildKitSite({ themeId, theme, brand, design, free = true, extra = {} }) {
  if (!hasKitSite(themeId)) throw new Error(`no website for ${themeId}`)
  const bundle = {}
  const data = siteData(theme, brand, design, { embed: false, bundle, free, hide: siteHidden(themeId, theme) })
  const dk = desktopFonts(theme)
  const notes = (theme.faceInfo || []).map((r) => cleanText(r?.note, 160)).filter(Boolean)
  const paths = Object.keys(extra)
  const files = { ...bundle, ...appFiles({ theme, ttf: dk.ttf, notShipped: dk.notShipped, notes, logos: paths.some((p) => p.startsWith('logos/')), book: paths.some((p) => p.startsWith('book/')), appReady: !free }), ...extra }
  // EDITION GATE (server-enforced, the one place): the Free kit has no app-ready files. Whatever built them above, nothing under
  // figma/ or adobe/ (Figma variables, Tokens Studio, .ase, .aco) leaves the server in a Free zip; the page list below is made from
  // the files that remain, so it cannot link one. Pro is untouched. Code tokens (code/), fonts and logos stay free.
  if (free) for (const p of Object.keys(files)) if (PRO_ONLY_PATH.test(p)) delete files[p]
  Object.assign(files, fontLicenceFiles(shippedFamilies(data, dk)))
  data.files = downloadList(Object.keys(files))
  return { html: assemble(templateOf(themeId), data), files, data }
}

/** The same page as one self-contained HTML string (fonts inside it), for the menu's Web view. */
export function buildKitSitePreview({ themeId, theme, brand, design, free = true }) {
  if (!hasKitSite(themeId)) throw new Error(`no website for ${themeId}`)
  return { html: assemble(templateOf(themeId), siteData(theme, brand, design, { embed: true, free, hide: siteHidden(themeId, theme) })) }
}
