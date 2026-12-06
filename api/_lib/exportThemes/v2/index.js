// The v2 guideline kits (38 to 42) for the export route. The book library (08_v2_book/lib) and the themes (03_themes) are copied in by
// scripts/sync-v2-kits.mjs and are not edited here; this file is the only app code between them and api/_lib/exportThemeRoute.js.
// The copy sits in exportThemes/fonts/v2: the kits read their fonts and pictures from disk beside their code, and the font folder is the
// one folder outside src/ that the function bundle carries whole (vercel.json includeFiles).
//
//   renderV2Export({ theme, format, brand, design, page, free }) -> { html } (print) | { files } (the website, for a zip)
//   renderV2Page({ theme, brand, design, page, size })          -> { html } (one page, for the live preview)
//
// `brand` is projectToBrand's output, so a v2 export reads the same colours, fonts and words as every other theme. A theme keeps its
// own copy for anything the project has no field for; the project's name, words, colours, fonts and logo replace the rest.
// A page that cannot draw this brand is drawn by the library's own page for that id, so the page list and folios never change.

import { applyBrand } from '../fonts/v2/08_v2_book/lib/brand/adapter.js'
import { buildDoc, pageFn } from '../fonts/v2/08_v2_book/lib/doc.js'
import { defaults } from '../fonts/v2/08_v2_book/lib/pages.js'
import { pages as pageList } from '../fonts/v2/08_v2_book/lib/pagelist.js'
import { buildSite } from '../fonts/v2/08_v2_book/lib/site/shell.js'
import { catalogueEntry } from '../fontCatalogue.js'

// Literal paths, so Vercel's file tracing carries every theme with the function.
const THEMES = Object.freeze({
  '38-foundry': () => import('../fonts/v2/03_themes/38_foundry/index.js'),
  '39-dispatch': () => import('../fonts/v2/03_themes/39_dispatch/index.js'),
  '40-doorlist': () => import('../fonts/v2/03_themes/40_doorlist/index.js'),
  '41-harvest': () => import('../fonts/v2/03_themes/41_harvest/index.js'),
  '42-fieldwork': () => import('../fonts/v2/03_themes/42_fieldwork/index.js'),
  '43-daybook': () => import('../fonts/v2/03_themes/43_daybook/index.js'),
  '45-uil4b': () => import('../fonts/v2/03_themes/45_uil4b/index.js'),
})
export const V2_THEME_IDS = Object.freeze(Object.keys(THEMES))
export const isV2Theme = (id) => typeof id === 'string' && Object.hasOwn(THEMES, id)

/** How many pages a kit declares in its PRO list (the book it draws) and in its FREE list (no longer drawn; kept with the kit's source). */
export async function v2PageCounts(themeId) {
  if (!isV2Theme(themeId)) throw new Error(`not a v2 theme: ${themeId}`)
  const { PRO, FREE } = pageList((await THEMES[themeId]()).default)
  return { pro: PRO.length, free: FREE.length }
}

// The credit a Free edition carries on every page. A theme that draws it in its own footer keeps that; any other page gets this plate,
// set in the bottom 4px so it clears a folio set in the page's bottom corner.
export const V2_FREE_CREDIT = 'Made with UI L4B'
const CREDIT_CSS = '.uil4b-credit{position:absolute;right:16px;bottom:4px;z-index:2147483647;margin:0;padding:3px 8px;border-radius:4px;'
  + 'background:rgba(255,255,255,.92);color:#16181d;font:500 12px/1.4 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:0;pointer-events:none}'
const PAGE_OPEN = /<section\b[^>]*\bclass="(?:[^"]*\s)?pg(?:\s[^"]*)?"[^>]*>/

// Font files live in api/_lib/exportThemes/fonts. The library checks a brand's font paths from its kit folder (fonts/v2), and the
// themes read them from their own folder (fonts/v2/03_themes/<theme>), so a path is written from the first and lifted to the second.
const FONT_FROM_KITS = '../'
const FONT_FROM_THEME = '../../'

const PLACE_PHONE = 'Your phone number'
const KINDS = { serif: 'serif', 'sans-serif': 'sans', monospace: 'mono', display: 'sans', handwriting: 'sans' }
const kindOf = (family) => KINDS[catalogueEntry(family)?.category] || 'sans'

// Anything in an SVG that can run, load or link out. The kit library inlines the logo's markup into its pages (and the website keeps
// its own script), so a logo holding any of these is not used: the monogram and name are drawn instead. Checked on the markup as
// uploaded, before the library's own clean-up, and entities are refused outright so none of these can be spelled around.
// An animation can rewrite href or any attribute after load, so animate, animateTransform, animateMotion and set are refused too.
const SVG_HAZARD = /<\s*(?:script|foreignobject|iframe|embed|object|style|link|meta|base|animate|set\b|!doctype|!entity)|[\s/"']on[a-z]+\s*=|javascript:|vbscript:|@import|url\(\s*(?!['"]?#)|(?:xlink:)?href\s*=\s*(?!['"]?#)|&#|&[a-z]+;/i

// An SVG logo the project uploaded, as markup; any other kind of logo is drawn as the monogram and name.
function svgLogo(design) {
  const src = design && typeof design === 'object' && design.logo && typeof design.logo.src === 'string' ? design.logo.src : ''
  const m = /^data:image\/svg\+xml(;base64)?,(.*)$/s.exec(src)
  if (!m) return null
  try {
    const svg = m[1] ? Buffer.from(m[2], 'base64').toString('utf8') : decodeURIComponent(m[2])
    return /<svg[\s>]/i.test(svg) && !SVG_HAZARD.test(svg) ? { type: 'lockup', svg } : null
  } catch { return null }
}

function uniqueNames(list) {
  const seen = new Map()
  return list.map((c) => {
    const n = (seen.get(c.name.toLowerCase()) || 0) + 1
    seen.set(c.name.toLowerCase(), n)
    return n === 1 ? c : { ...c, name: `${c.name} ${n}` }
  })
}

export { svgLogo }

/** projectToBrand's brand, in the shape the v2 library reads (its brand/schema.md). */
export function v2BrandFrom(brand, design) {
  const faces = brand.fonts
  const files = []
  for (const role of ['display', 'body', 'mono']) {
    const f = faces[role]
    for (const w of f.weights) if (!files.some((x) => x.family === f.family && x.weight === w)) files.push({ family: f.family, weight: w, file: `${FONT_FROM_KITS}${f.file}-${w}.woff2` })
  }
  const colours = uniqueNames(brand.colours.filter((c) => c.role !== 'label').slice(0, 9).map((c) => ({ name: c.name, hex: c.hex.toUpperCase(), role: c.role, share: Math.round(c.share * 100) })))
  const card = brand.applications?.card || {}
  return {
    schema: 1, id: brand.slug, name: brand.name, description: brand.description, audience: brand.audience,
    lines: { primary: brand.lines.primary, supports: brand.lines.others.slice(0, 2).map((text) => ({ text, use: 'Say where this line goes.' })) },
    voice: brand.voice.principles.slice(0, 4).map((v) => ({ title: v.title, example: v.example })),
    words: brand.voice.writeThis.map((w) => ({ write: w.write, not: w.not, why: w.because })),
    contact: { name: card.person || 'Your name', role: card.role || 'Your title', email: brand.contact.email, phone: PLACE_PHONE, site: brand.applications?.site?.url || 'brand.example' },
    colours,
    fonts: {
      display: faces.display.family, body: faces.body.family, mono: faces.mono.family, files,
      displayWeight: faces.display.logoWeight ?? faces.display.weights[0],
      kinds: { display: kindOf(faces.display.family), body: kindOf(faces.body.family), mono: 'mono' },
    },
    logo: svgLogo(design),
    edition: 'slot',
  }
}

// The keys some themes find a colour by, from the roles the library's palette reader gave each colour.
function keyColours(theme) {
  const pal = theme.pal || {}
  const keyOf = new Map([['ground', pal.ground], ['ink', pal.ink], ['accent', pal.accent], ['highlight', pal.highlight || pal.accent], ['second', pal.second]]
    .filter(([, c]) => c).map(([k, c]) => [c.hex.toUpperCase(), k]))
  const used = new Set()
  return theme.colours.map((c) => {
    const k = keyOf.get(c.hex.toUpperCase())
    if (!k || used.has(k)) return c
    used.add(k)
    return { ...c, key: k }
  })
}

// Every theme lists three faces (display, body, values); a project whose roles share a family lists fewer.
function threeFaces(info, theme) {
  const out = info.slice()
  while (out.length < 3) out.push({ ...(out[out.length - 1] || theme.faceInfo[0]) })
  return out
}

// A page whose own footer sets the credit keeps it; the brand's name is left out of that test, so a name that reads like the
// credit still gets the plate.
function withCredit(html, name) {
  const words = String(name || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const rest = words ? html.replace(new RegExp(words, 'gi'), '') : html
  return /Made with UI L4B/i.test(rest) ? html : html.replace(PAGE_OPEN, (tag) => `${tag}<p class="uil4b-credit">${V2_FREE_CREDIT}</p>`)
}

// The last resort for a page neither the theme nor the library can draw for this brand: the page's title on the brand's ground, at
// the page's size, so the book keeps its page count and folios.
function titlePage(theme, size, ctx) {
  const ground = theme.pal?.ground?.hex || '#FFFFFF', ink = theme.pal?.ink?.hex || '#16181D'
  const title = String(ctx.title || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  return `<section class="pg" data-id="${ctx.id}" style="width:${size.w}px;height:${size.h}px;background:${ground};color:${ink}">`
    + `<div class="t" style="left:48px;top:48px;font:600 32px/40px ${theme.fonts.display}">${title}</div>`
    + `<div class="t" style="right:48px;bottom:32px;font:400 14px/20px ${theme.fonts.body}">${ctx.folio} / ${ctx.total}</div></section>`
}

// Every page of the theme, each falling back to the library's page for its id when the theme's own cannot draw this brand.
function guardPages(theme, free) {
  const pages = {}
  for (const id of pageList(theme).PRO) {
    const own = pageFn(theme, id)
    const plain = id.startsWith('open-') ? defaults.divider : defaults[id]
    pages[id] = (th, size, ctx) => {
      let html
      try { html = own(th, size, ctx) } catch (err) {
        console.warn(`[export] v2 page ${id} drawn plain (${err?.name || 'Error'})`)
        try {
          if (!plain || plain === own) throw err
          html = plain(th, size, ctx)
        } catch (again) {
          if (again?.code === 'font_missing') throw again
          html = titlePage(th, size, ctx)
        }
      }
      return free ? withCredit(html, th.brand?.name) : html
    }
  }
  return { ...theme, hooks: { ...theme.hooks, pages } }
}

/** The theme with this project's brand laid over it, ready for the library's builders. */
export async function v2Theme(themeId, brand, design, { free = false } = {}) {
  if (!isV2Theme(themeId)) throw new Error(`not a v2 theme: ${themeId}`)
  const base = (await THEMES[themeId]()).default
  const b = v2BrandFrom(brand, design)
  const t = applyBrand(base, b)
  const theme = {
    ...t,
    // the theme's own copy for every field the project has none for
    brand: { ...base.brand, ...t.brand },
    // the theme reads its pictures from its own folder, so the brand's font paths are written from there
    dir: base.dir,
    fonts: { ...t.fonts, files: t.fonts.files.map((f) => ({ ...f, file: FONT_FROM_THEME + f.file })) },
    faceInfo: threeFaces(t.faceInfo, base),
  }
  theme.colours = keyColours(theme)
  return guardPages(theme, free)
}

const sizeOf = (page) => (page === 'a4-portrait' ? 'a4' : 'wide')
// The print and picture documents hold no script (the print window allows none). The library's one script scales an oversize
// wordmark down to its box; without it the box clips the wordmark instead.
const noScript = (html) => html.replace(/<script>[\s\S]*?<\/script>/g, '')
const addCreditCss = (html) => html.replace('</style>', `${CREDIT_CSS}</style>`)

/**
 * format 'pdf': { html } the whole book as one print document. format 'html': { files } the website (index.html and assets/), which
 * the route zips. Both draw every page of the kit's PRO list; `free` adds the credit to each (the free kit for a plan that is not Pro).
 */
export async function renderV2Export({ theme: themeId, format, brand, design, page, free = false }) {
  const theme = await v2Theme(themeId, brand, design, { free })
  const edition = 'pro'
  if (format === 'html') {
    const site = buildSite(theme, { edition })
    return { files: { 'index.html': free ? addCreditCss(site.html) : site.html, ...site.files } }
  }
  const doc = buildDoc(theme, { size: sizeOf(page), edition })
  return { html: noScript(free ? addCreditCss(doc.html) : doc.html), count: doc.count }
}

// The dialog's preview names its two guidelines pages as every theme does; a kit draws them as its cover and its brand colours.
const PREVIEW_IDS = { guideCover: 'cover', guidePalette: 'palette' }

/** One page for the live preview: the page id when the book has it, else the cover. */
export async function renderV2Page({ theme: themeId, brand, design, page, size }) {
  const theme = await v2Theme(themeId, brand, design)
  const doc = buildDoc(theme, { size: sizeOf(size), edition: 'pro' })
  const { PRO } = pageList(theme)
  const want = PREVIEW_IDS[page] || page
  const id = PRO.includes(want) ? want : 'cover'
  const sections = doc.html.match(/<section\b[^>]*\bclass="(?:[^"]*\s)?pg(?:\s[^"]*)?"[\s\S]*?(?=<section\b[^>]*\bclass="(?:[^"]*\s)?pg|<script>)/g) || []
  const one = sections[PRO.indexOf(id)] || sections[0] || ''
  const start = doc.html.indexOf(sections[0])
  return { html: noScript(doc.html.slice(0, start) + one + doc.html.slice(doc.html.lastIndexOf('<script>'))) }
}
