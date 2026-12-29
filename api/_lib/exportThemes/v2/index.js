// The v2 guideline kits (38 to 42) for the export route. The book library (08_v2_book/lib) and the themes (03_themes) are copied in by
// scripts/sync-v2-kits.mjs and are not edited here; this file is the only app code between them and api/_lib/exportThemeRoute.js.
// The copy sits in exportThemes/fonts/v2: the kits read their fonts and pictures from disk beside their code, and the font folder is the
// one folder outside src/ that the function bundle carries whole (vercel.json includeFiles).
//
//   renderV2Export({ theme, format, brand, design, page, free }) -> { html } (print) | { files } (the website, for a zip)
//   renderV2Page({ theme, brand, design, page, size })          -> { html } (one page, for the live preview)
//   renderV2KitPage({ theme, brand, design, pageId, free })     -> { html } (one page on its own, no folio, for a tool's PNG)
//
// `brand` is projectToBrand's output, so a v2 export reads the same colours, fonts and words as every other theme. A theme keeps its
// own copy for anything the project has no field for; the project's name, words, colours, fonts and logo replace the rest.
// A page that cannot draw this brand is drawn by the library's own page for that id, so the page list and folios never change.

import { fileWord } from '../../../../src/config/kitLetters.js'
import { applyBrand } from '../fonts/v2/08_v2_book/lib/brand/adapter.js'
import { buildDoc, pageFn } from '../fonts/v2/08_v2_book/lib/doc.js'
import { faceFor, measure } from '../fonts/v2/08_v2_book/lib/brand/fit.js'
import { defaults } from '../fonts/v2/08_v2_book/lib/pages.js'
import { pages as pageList } from '../fonts/v2/08_v2_book/lib/pagelist.js'
import { A4, WIDE } from '../fonts/v2/08_v2_book/lib/anatomy.js'
import { buildSite } from '../fonts/v2/08_v2_book/lib/site/shell.js'
import { catalogueEntry } from '../fontCatalogue.js'
import { buildKitSite, buildKitSitePreview, hasKitSite, kitFontNames } from './brandData.js'
import { logoPackFiles } from './logoPack.js'
import { bookPdf, bookPdfOn } from './bookPdf.js'
import { pictureLogo } from './logoPicture.js'
import { colorName } from '../../../../src/utils/paletteNames.js'
import { MAX_KEPT, activeColour, exportRampOf, extraRamps } from '../../../../src/utils/projectTints.js'
import { tintLabelsFor } from '../../../../src/utils/tintLabels.js'
import { semanticShades } from '../../../../src/data/semanticPresets.js'
import { ownStates, statusTones, withStatusRoles } from './statusRoles.js'
import { cleanPageStates, cleanTintScale, wordmarkOf } from '../brandFromProject.js'
import { jobOfRole } from './colourJobs.js'
import { wholePercents } from './percents.js'
import { ownTypeScale, typeSteps } from './typeSteps.js'
import { applyTextEdits, brandEdits, colourSlotIds, hasEdits, matchSlots, normaliseEdits, renameColours, slotWords, unmarkOtherSlots } from './kitEdits.js'

// Literal paths, so Vercel's file tracing carries every theme with the function.
const THEMES = Object.freeze({
  '38-foundry': () => import('../fonts/v2/03_themes/38_foundry/index.js'),
  '42-fieldwork': () => import('../fonts/v2/03_themes/42_fieldwork/index.js'),
  '43-daybook': () => import('../fonts/v2/03_themes/43_daybook/index.js'),
  '45-uil4b': () => import('../fonts/v2/03_themes/45_uil4b/index.js'),
})
export const V2_THEME_IDS = Object.freeze(Object.keys(THEMES))
export const isV2Theme = (id) => typeof id === 'string' && Object.hasOwn(THEMES, id)

// A project to count a customer's book with, its line and about filled in (the most a book can hold today; a page with no words behind it is left out): a kit's own pagelist is the sample book (Foundry 32 pages), and a customer's drops the pages about the sample app.
const COUNT_DESIGN = { identity: { line: 'Rowing for everyone', description: 'A rowing club on the river, open every morning.' }, palette: { base: '#2F6B4F', harmony: 'auto', colors: ['#2F6B4F', '#1B1F1C', '#E9C46A', '#F4F1EA', '#C8553D'] }, fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } } }

/**
 * How many pages a customer's book draws for this kit: its PRO list (the book) and its FREE list (no longer drawn; kept with the
 * kit's source). `sample` is the kit's own sample book, which is longer for Foundry, Fieldwork and Daybook.
 */
export async function v2PageCounts(themeId) {
  if (!isV2Theme(themeId)) throw new Error(`not a v2 theme: ${themeId}`)
  const sample = pageList((await THEMES[themeId]()).default)
  const { loadEngine } = await import('../../exportThemeRoute.js')
  const brand = (await loadEngine()).projectToBrand({ design: COUNT_DESIGN, projectName: 'Tidewater Rowing' })
  const { PRO, FREE } = pageList(await v2Theme(themeId, brand, COUNT_DESIGN))
  return { pro: PRO.length, free: FREE.length, sample: { pro: sample.PRO.length, free: sample.FREE.length } }
}

// The credit a Free edition carries on every page. A theme that draws it in its own footer keeps that; any other page gets this plate,
// set in the bottom 4px so it clears a folio set in the page's bottom corner.
export const V2_FREE_CREDIT = 'Made with UI L4B'
const CREDIT_CSS = '.uil4b-credit{position:absolute;top:var(--credit-top,auto);right:var(--credit-right,16px);bottom:var(--credit-bottom,4px);z-index:2147483647;margin:0;padding:3px 8px;border-radius:4px;'
  + 'background:#f7f6f2;color:#16181d;font:500 12px/1.4 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:0;pointer-events:none}'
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

// Height to width of an SVG's own box (viewBox, else width and height); 1 when it states neither.
function svgAspect(svg) {
  const open = /<svg[^>]*>/i.exec(svg)?.[0] || ''
  const vb = /viewBox\s*=\s*["']([^"']+)["']/i.exec(open)?.[1]
  const [, , w, h] = vb ? vb.trim().split(/[\s,]+/).map(Number) : []
  const ow = parseFloat(/\swidth\s*=\s*["']([\d.]+)/i.exec(open)?.[1]), oh = parseFloat(/\sheight\s*=\s*["']([\d.]+)/i.exec(open)?.[1])
  const [bw, bh] = w > 0 && h > 0 ? [w, h] : ow > 0 && oh > 0 ? [ow, oh] : [1, 1]
  return bh / bw
}
// A square-ish logo (height to width 0.6 to 1.6) is a symbol, the mark that stands for the name; a wide or tall one is a lockup.
const logoType = (hw) => (hw >= 0.6 && hw <= 1.6 ? 'symbol' : 'lockup')

// An SVG logo the project uploaded, as markup; any other kind of logo is drawn as the monogram and name.
function svgLogo(design) {
  const src = design && typeof design === 'object' && design.logo && typeof design.logo.src === 'string' ? design.logo.src : ''
  const m = /^data:image\/svg\+xml(;base64)?,(.*)$/s.exec(src)
  if (!m) return null
  try {
    const svg = m[1] ? Buffer.from(m[2], 'base64').toString('utf8') : decodeURIComponent(m[2])
    return /<svg[\s>]/i.test(svg) && !SVG_HAZARD.test(svg) ? { type: logoType(svgAspect(svg)), svg } : null
  } catch { return null }
}

// A PNG, JPG or WebP logo, drawn as a picture: square-ish ones are symbols, the rest lockups, as for an SVG.
function pictureOf(design) {
  const image = pictureLogo(design)
  return image ? { type: logoType(image.h / image.w), image } : null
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

// The type pages name each face the person set. Where the drawn font is a stand-in, its row carries one plain line saying so and no
// source or licence (those belong to the font drawn, not the one named).
// the font really drawn is the one the face's stylesheet query names ("Young+Serif:wght@400")
const drawnFont = (face) => String(face.css).split(':')[0].replace(/\+/g, ' ')
const ROLE_OF = { display: 'Display', body: 'Text', mono: 'Values' }
function faceInfoFor(faces, files) {
  if (!['display', 'body', 'mono'].some((r) => faces[r].standIn)) return null
  const fams = [...new Set(['display', 'body', 'mono'].map((r) => faces[r].family))]
  return fams.map((fam) => {
    const roles = ['display', 'body', 'mono'].filter((r) => faces[r].family === fam)
    const face = faces[roles[0]]
    const row = { role: roles.map((r) => ROLE_OF[r]).join(' and '), family: fam, weights: files.filter((x) => x.family === fam).map((x) => x.weight).join(', ') }
    return face.standIn ? { ...row, source: '', licence: '', note: `Shown in ${[...new Set(roles.map((r) => drawnFont(faces[r])))].join(' and ')}. Your font is ${fam}.` } : { ...row, source: 'Supplied with the brand', licence: 'SIL Open Font Licence 1.1' }
  })
}

// The tint ramp of every listed colour, as the app's own downloads give it (the ramp saved or kept for that colour, else the one made from it),
// then the ramps kept for colours the palette does not hold. `mine` marks the ramp of the colour the project's tints belong to.
function tintRamps(design, colours) {
  const active = String(activeColour(design) || '').toUpperCase(), names = new Set(colours.map((c) => c.name))
  const row = (name, of) => { const scale = exportRampOf(design, of), step = tintLabelsFor(scale.length); return { name, of, ...(of === active ? { mine: true } : {}), steps: scale.map((h, i) => ({ step: step[i], hex: h.toUpperCase() })) } }
  const spare = extraRamps(design).slice(-MAX_KEPT).map((r) => r.from.toUpperCase()).filter((h) => !colours.some((c) => c.hex === h)).map((of) => {
    const word = colorName(of) || 'Colour'; let name = word, k = 2
    while (names.has(name)) name = `${word} ${k++}`
    names.add(name)
    return { ...row(name, of), extra: true }
  })
  return [...colours.map((c) => row(c.name, c.hex)), ...spare]
}

/** projectToBrand's brand, in the shape the v2 library reads. */
// Ten chosen colours (the palette tool's most) and the ground and text colours the kit makes when none of the ten can be them.
const MAX_LISTED = 12
export function v2BrandFrom(brand, design) {
  const faces = brand.fonts
  const files = []
  for (const role of ['display', 'body', 'mono']) {
    const f = faces[role]
    for (const w of f.weights) if (!files.some((x) => x.family === f.family && x.weight === w)) files.push({ family: f.family, weight: w, file: `${FONT_FROM_KITS}${f.file}-${w}.woff2` })
  }
  const usable = brand.colours.filter((c) => c.role !== 'label'), listed = usable.slice(0, MAX_LISTED)
  // colours past the limit are not listed: their share is spread over the ones that are, not given to the largest
  const whole = usable.length > listed.length ? listed.reduce((a, c) => a + c.share, 0) : 1
  const shares = wholePercents(listed.map((c) => c.share / whole))
  const colours = uniqueNames(listed.map((c, i) => ({ name: c.name, hex: c.hex.toUpperCase(), role: jobOfRole(c.role), share: shares[i], ...(/^(action|primary)$/i.test(c.role) ? { main: true } : {}) })))
  const own = new Set(brand.ownCopy || [])
  const info = faceInfoFor(faces, files)
  return {
    // Only what the project has said (its line and its about) goes in; the skeleton's example copy never does. The kits leave out
    // the pages that would hold the rest (the library's brand/said.js), and a page with no copy reads the name instead.
    schema: 1, sparse: true, id: brand.slug, name: brand.name, description: own.has('description') ? brand.description : '', audience: '',
    lines: { primary: own.has('lines.primary') ? brand.lines.primary : '', supports: [] },
    voice: [], words: [],
    contact: { name: '', role: '', email: '', phone: '', site: '' },
    colours,
    fonts: {
      display: faces.display.family, body: faces.body.family, mono: faces.mono.family, files,
      displayWeight: faces.display.logoWeight ?? faces.display.weights[0], ...(info ? { info } : {}),
      kinds: { display: kindOf(faces.display.family), body: kindOf(faces.body.family), mono: 'mono' },
    },
    logo: svgLogo(design) || pictureOf(design),
    edition: 'slot',
    // the Tints tool's scale at the lengths some pages draw, and every colour's whole ramp
    ...(brand.tintScale ? { tintScale: brand.tintScale } : {}),
    tintRamps: tintRamps(design, colours),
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

// Every page of a free export carries the credit plate, whatever the page's own words say.
const withCredit = (html) => html.replace(PAGE_OPEN, (tag) => `${tag}<p class="uil4b-credit">${V2_FREE_CREDIT}</p>`)

// The last resort for a page neither the theme nor the library can draw for this brand: the page's title on the brand's ground, at
// the page's size, so the book keeps its page count and folios.
function titlePage(theme, size, ctx) {
  const ground = theme.pal?.ground?.hex || '#FFFFFF', ink = theme.pal?.ink?.hex || '#16181D'
  const title = String(ctx.title || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  return `<section class="pg" data-id="${ctx.id}" style="width:${size.w}px;height:${size.h}px;background:${ground};color:${ink}">`
    + `<div class="t" style="left:48px;top:48px;font:600 32px/40px ${theme.fonts.display}">${title}</div>`
    + `<div class="t" style="right:48px;bottom:32px;font:400 14px/20px ${theme.fonts.body}">${ctx.folio} / ${ctx.total}</div></section>`
}

// The person's heading letter spacing (em) on every line the page sets in the display face; other tracking is left as the kit set it.
const WEIGHT_NAMES = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Strong', 700: 'Bold', 800: 'Extra Bold', 900: 'Black' }
function withHeadingSpacing(html, family, em) {
  if (!family || !Number.isFinite(em)) return html
  const fam = family.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return html.replace(new RegExp(`(font-family:${fam}[^"]*?letter-spacing:)-?[\\d.]+em`, 'g'), `$1${em}em`)
}

// A name's longest word (the brand's, or a renamed colour's), where it is wider than the box the page sets it in: the type steps down
// until the word fits, and at the smallest size the word may break, so it never leaves its box.
const SMALLEST = 12
const BOXED = /<(div|span)\b([^>]*?\sstyle="([^"]*)"[^>]*)>((?:(?!<\1\b)[\s\S])*?)<\/\1>/g
export function fitNames(html, theme, names) {
  if (!names?.length) return html
  return html.replace(BOXED, (all, tag, attrs, style, inner) => {
    const width = Number(/(?:^|;)width:([\d.]+)px/.exec(style)?.[1]), size = Number(/(?:^|;)font-size:([\d.]+)px/.exec(style)?.[1])
    if (!width || !size) return all
    const text = inner.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'")
    const words = names.filter((n) => text.includes(n)).flatMap((n) => n.split(' '))
    if (!words.length) return all
    const role = /font-family:([^;]*)/.exec(style)?.[1] === theme.fonts.display ? 'display' : 'body'
    const face = faceFor(theme, role, Number(/(?:^|;)font-weight:(\d+)/.exec(style)?.[1]) || undefined)
    const track = Number(/(?:^|;)letter-spacing:(-?[\d.]+)em/.exec(style)?.[1]) || 0
    const widest = (z) => Math.max(...words.map((w) => measure(w, face, z, track)))
    if (widest(size) <= width) return all
    const fitted = Math.max(Math.min(SMALLEST, size), Math.floor((size * width) / widest(size)))
    const next = style.replace(/(^|;)font-size:[\d.]+px/, `$1font-size:${fitted}px`).replace(/(^|;)line-height:([\d.]+)px/, (_, a, l) => `${a}line-height:${Math.ceil((l * fitted) / size)}px`) + (widest(fitted) > width ? ';white-space:normal;overflow-wrap:anywhere' : '')
    return `<${tag}${attrs.replace(`style="${style}"`, () => `style="${next}"`)}>${inner}</${tag}>`
  })
}

const WIDE_SIZE = { w: WIDE.w, h: WIDE.h, key: WIDE.key }
// Every page of the theme, each falling back to the library's page for its id when the theme's own cannot draw this brand.
function guardPages(theme, themeId, free, edits, single) {
  const pages = {}
  const colourIds = colourSlotIds(themeId), names = theme.colours.map((c) => c.name)
  // a colour name is brand data (see v2Theme), so its slot is never written over here
  const text = edits?.text && Object.fromEntries(Object.entries(edits.text).filter(([id]) => !colourIds.has(id)))
  for (const id of pageList(theme).PRO) {
    const own = pageFn(theme, id)
    const plain = id.startsWith('open-') ? defaults.divider : defaults[id]
    const draw = (th, size, ctx) => {
      try { return own(th, size, ctx) } catch (err) {
        console.warn(`[export] v2 page ${id} drawn plain (${err?.name || 'Error'})`)
        try {
          if (!plain || plain === own) throw err
          return plain(th, size, ctx)
        } catch (again) {
          if (again?.code === 'font_missing') throw again
          return titlePage(th, size, ctx)
        }
      }
    }
    pages[id] = (th, size, ctx0) => {
      // One page on its own: only the asked-for page is drawn (the rest are empty strings), and its ctx says it stands alone, so
      // the kits leave the folio ("3 / 19") out.
      if (single && id !== single) return ''
      const ctx = single ? { ...ctx0, single: true } : ctx0
      let html = unmarkOtherSlots(withHeadingSpacing(draw(th, size, ctx), th.headingSpacingFamily, th.headingSpacing), colourIds, names)
      // the A4 page may number its name slots another way: each name takes the id the 16:9 page draws it under, so an id is one colour
      if (id === 'palette' && size.key === A4.key) html = matchSlots(html, draw(th, WIDE_SIZE, { ...ctx, size: WIDE_SIZE }), colourIds)
      html = fitNames(html, th, [th.brand.name, ...(th.renamed || [])])
      if (free) html = withCredit(html, th.brand?.name)
      // the person's words go in after the credit is drawn, so no edit can take it out
      return text ? applyTextEdits(html, text, { free }) : html
    }
  }
  return { ...theme, hooks: { ...theme.hooks, pages } }
}

// Pages only a tool's PNG draws: id -> title. No book lists them; one joins the theme's list (after the palette page) only when it
// is the page asked for.
const TOOL_ONLY_PAGES = { '45-uil4b': { 'status-colours': 'Status colours', 'tint-steps': 'The tints, from light to dark' } }
function addToolPage(theme, themeId, single) {
  const pages = TOOL_ONLY_PAGES[themeId]
  const title = pages && Object.hasOwn(pages, single || '') ? pages[single] : ''
  if (!title) return
  const list = theme.pagelist
  const after = (ids) => (ids.includes('palette') ? ids.flatMap((id) => (id === 'palette' ? [id, single] : [id])) : ids)
  theme.pagelist = { ...list, PRO: after(list.PRO), SECTIONS: list.SECTIONS.map((s) => ({ ...s, ids: after(s.ids) })), TITLES: { ...list.TITLES, [single]: title } }
}

/** The theme with this project's brand laid over it, ready for the library's builders. */
export async function v2Theme(themeId, brand, design, { free = false, edits = null, single } = {}) {
  if (!isV2Theme(themeId)) throw new Error(`not a v2 theme: ${themeId}`)
  const base = (await THEMES[themeId]()).default
  const b = v2BrandFrom(brand, design)
  // the brand name the person edited is set on the brand the kit reads, so it is the name everywhere the kit draws it
  const be = edits && hasEdits(edits) ? brandEdits(themeId, edits) : null
  // through the same allowlist as a project name, so the name is safe in every file it lands in (CSS comments, JSON, file text)
  if (be?.name) { const w = wordmarkOf(be.name); if (w !== 'Your brand') b.name = w }
  // a renamed colour is renamed on the brand, before any page is laid out
  let renamed = []
  if (be?.colours.length) {
    // which colour each edited slot draws for this project: read from the palette page as drawn without the edits
    const probe = await v2Theme(themeId, brand, design, { single: 'palette' })
    const drawn = slotWords(buildDoc(probe, { size: 'wide', edition: 'pro' }).html, be.colours.map(([id]) => id))
    const was = b.colours
    b.colours = renameColours(was, be.colours, drawn)
    renamed = b.colours.filter((c, i) => c.name !== was[i].name).map((c) => c.name)
  }
  // the shades behind the status colours the project set, for a page that draws them as scales
  const states = cleanPageStates(design?.states)
  if (ownStates(states)) { const sh = semanticShades(states); b.statusRamps = { success: sh.success, warning: sh.warning, danger: sh.error, info: sh.info } }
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
  if (renamed.length) theme.renamed = renamed
  theme.allColours = allColours(theme.colours, brand, design)
  // the status colours the project set replace the kit's own on every page that draws them
  const status = statusTones(states, theme.roles)
  if (status) { theme.roles = withStatusRoles(theme.roles, status); theme.status = status }
  // the person's own type steps, on the pages that list the steps
  if (ownTypeScale(design?.typeScale) && Array.isArray(brand.ui?.type) && Array.isArray(theme.uiType)) theme.uiType = typeSteps(theme.uiType, brand.ui.type, themeId)
  // the heading weight and letter spacing the person set: a kit that lists weights lists the ones the drawn face has, with their true numbers
  if (design?.fonts?.heading?.weight != null && Array.isArray(theme.weightNames) && Array.isArray(brand.fonts?.display?.weights)) {
    theme.weightNames = brand.fonts.display.weights.map((w) => [w, WEIGHT_NAMES[w] || 'Weight'])
  }
  const hs = design?.typeScale?.headingSpacing
  if (hs !== undefined && hs !== null && hs !== '' && Number.isFinite(Number(hs))) {
    theme.headingSpacing = Math.round(Math.max(-0.1, Math.min(0.3, Number(hs))) * 1000) / 1000
    theme.headingSpacingFamily = theme.fonts?.display
  }
  // what the download holds, for a kit's files page: read when that page is drawn
  if (hasKitSite(themeId)) { let fonts; theme.deliver = () => ({ free, fonts: (fonts ||= kitFontNames(theme, brand, design)) }) }
  // the pages the person turned off or moved (read by the book library's pages(); a book with no page edits is drawn as the kit has it)
  if (edits && (edits.pages.off.length || edits.pages.order.length)) theme.pageEdit = { order: edits.pages.order, off: edits.pages.off }
  // the website's own copy of the edits that are brand data (its line and its about text)
  if (be && (be.line || be.about)) {
    const siteEdit = {}
    if (be.line) siteEdit.line = be.line
    if (be.about) siteEdit.about = be.about
    theme.siteEdit = siteEdit
  }
  // the status page reads the person's own states and Base step
  theme.states = cleanPageStates(design?.states)
  // the tints page draws every step of the person's scale, and opens the row that is their own colour
  const tintSteps = cleanTintScale(design?.tints)
  if (tintSteps) theme.tintSteps = tintSteps
  const mark = typeof design?.tints?.mark === 'string' ? design.tints.mark.toUpperCase() : ''
  if (HEX6.test(mark)) theme.tintMark = mark
  addToolPage(theme, themeId, single)
  return guardPages(theme, themeId, free, edits && hasEdits(edits) ? edits : null, single)
}

const HEX6 = /^#[0-9A-F]{6}$/
const hexOf = (v) => (typeof v === 'string' && HEX6.test(v.trim().toUpperCase()) ? v.trim().toUpperCase() : null)

// Every colour of the project for the palette page, those past the twelve a book lists included. The person's own share 100 between
// them; a colour the kit added is marked `added` and holds no share. A spare colour has no job of its own, so its job is left empty.
// A page holds MOST_COLOURS of them.
const MOST_COLOURS = 60
function allColours(listed, brand, design) {
  const list = Array.isArray(design?.palette?.colors) ? design.palette.colors : []
  const chosen = new Set(list.slice(0, MOST_COLOURS).map(hexOf).filter(Boolean))
  if (!chosen.size) return listed
  // two jobs can hold one colour: it is drawn once, with the first one's job and that one's name
  const known = new Map([...listed].reverse().map((c) => [c.hex.toUpperCase(), c]))
  const byHex = new Map()
  for (const c of brand.colours) {
    const hex = String(c.hex).toUpperCase()
    if (c.role === 'label' || byHex.has(hex)) continue
    byHex.set(hex, { name: known.get(hex)?.name ?? c.name, hex, role: c.role === 'alternative' ? '' : jobOfRole(c.role), share: c.share, ...(chosen.has(hex) ? {} : { added: true }) })
  }
  // the brand lists twelve colours at most; a chosen colour past them is named and weighed as the spare ones are
  const spare = Math.min(...brand.colours.filter((c) => c.role !== 'label').map((c) => c.share))
  for (const hex of chosen) if (!byHex.has(hex)) byHex.set(hex, { name: colorName(hex) || 'Colour', hex, role: '', share: spare })
  const all = [...byHex.values()], own = all.filter((c) => !c.added)
  const total = own.reduce((a, c) => a + c.share, 0)
  const shares = wholePercents(own.map((c) => (total ? c.share / total : 1 / own.length)))
  return uniqueNames(all.map((c) => ({ ...c, share: c.added ? 0 : shares[own.indexOf(c)], part: c.added ? 0 : total ? c.share / total : 1 / own.length })))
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
export async function renderV2Export({ theme: themeId, format, brand, design, page, free = true, kitEdits, plan }) {
  const theme = await v2Theme(themeId, brand, design, { free, edits: normaliseEdits(themeId, kitEdits, plan) })
  const edition = 'pro'
  if (format === 'html') {
    // the four offered kits have their own one-page website; the others keep the library's site shell
    if (hasKitSite(themeId)) {
      // the logo pack and the book's PDF are made first so the page can list them; a PDF needs a Chromium, and the kit ships without one where there is none
      const extra = { ...(await logoPackFiles(theme)).files }
      // the book's file list names its own PDF only when this run prints one (opt-in, see bookPdf.js); the print is the only use of this document
      const doc = buildDoc(bookPdfOn() ? { ...theme, bookPdf: true } : theme, { size: 'wide', edition })
      const pdf = await bookPdf(noScript(free ? addCreditCss(doc.html) : doc.html))
      if (pdf) extra[`book/${theme.brand?.name ? fileWord(theme.brand.name) || 'brand' : 'brand'}-brand-book.pdf`] = pdf
      const site = buildKitSite({ themeId, theme, brand, design, free, extra })
      return { files: { 'index.html': site.html, ...site.files } }
    }
    const site = buildSite(theme, { edition })
    return { files: { 'index.html': free ? addCreditCss(site.html) : site.html, ...site.files } }
  }
  const doc = buildDoc(theme, { size: sizeOf(page), edition })
  return { html: noScript(free ? addCreditCss(doc.html) : doc.html), count: doc.count }
}

// The dialog's preview names its two guidelines pages as every theme does; a kit draws them as its cover and its brand colours.
const PREVIEW_IDS = { guideCover: 'cover', guidePalette: 'palette' }

/** One page for the live preview: the page id when the book has it, else the cover. */
export async function renderV2Page({ theme: themeId, brand, design, page, size, kitEdits, plan }) {
  const theme = await v2Theme(themeId, brand, design, { edits: normaliseEdits(themeId, kitEdits, plan) })
  const doc = buildDoc(theme, { size: sizeOf(size), edition: 'pro' })
  const { PRO } = pageList(theme)
  const want = PREVIEW_IDS[page] || page
  const id = PRO.includes(want) ? want : 'cover'
  const sections = doc.html.match(/<section\b[^>]*\bclass="(?:[^"]*\s)?pg(?:\s[^"]*)?"[\s\S]*?(?=<section\b[^>]*\bclass="(?:[^"]*\s)?pg|<script>)/g) || []
  const one = sections[PRO.indexOf(id)] || sections[0] || ''
  const start = doc.html.indexOf(sections[0])
  return { html: noScript(doc.html.slice(0, start) + one + doc.html.slice(doc.html.lastIndexOf('<script>'))) }
}

/**
 * One page of the kit on its own, drawn by the same page functions as the book, at 16:9 unless `page` is 'a4-portrait': the print document holds that one
 * section.pg and no folio. `free` puts the credit plate on it (V2_FREE_CREDIT, as every Free page carries it). The caller has
 * already checked that `pageId` is one the kit lists and that the plan may have the kit.
 */
export async function renderV2KitPage({ theme: themeId, brand, design, pageId, page, free = false, kitEdits, plan }) {
  const theme = await v2Theme(themeId, brand, design, { free, single: pageId, edits: normaliseEdits(themeId, kitEdits, plan) })
  if (!pageList(theme).PRO.includes(pageId)) throw new Error('unknown_page')
  const doc = buildDoc(theme, { size: sizeOf(page), edition: 'pro' })
  if ((doc.html.match(/<section\b[^>]*\bclass="(?:[^"]*\s)?pg(?:\s[^"]*)?"/g) || []).length !== 1) throw new Error('kit page did not draw one page')
  return { html: noScript(free ? addCreditCss(doc.html) : doc.html) }
}

/** The kit's website as one self-contained page (fonts inside it) for the dialog's Web view, or null for a kit with no such page. */
export async function renderV2SitePreview({ theme: themeId, brand, design, free = true, kitEdits, plan }) {
  if (!hasKitSite(themeId)) return null
  const theme = await v2Theme(themeId, brand, design, { free, edits: normaliseEdits(themeId, kitEdits, plan) })
  return buildKitSitePreview({ themeId, theme, brand, design, free })
}

/**
 * The whole book as one script-free document for the menu's wall: every page's section carries data-n (1, 2, ...) so the menu's layout
 * CSS can place it. { html, count, ids, size: { w, h } }. `free` adds the credit to each page, as the download does.
 */
export async function renderV2Book({ theme: themeId, brand, design, page, free = true, kitEdits, plan }) {
  const theme = await v2Theme(themeId, brand, design, { free, edits: normaliseEdits(themeId, kitEdits, plan) })
  const doc = buildDoc(theme, { size: sizeOf(page), edition: 'pro' })
  const ids = pageList(theme).PRO
  let n = 0
  const tagged = doc.html.replace(/<section\b([^>]*\bclass="pg")/g, (_, rest) => `<section data-n="${++n}"${rest}`)
  if (n !== ids.length) throw new Error('book page count does not match its page list')
  const html = noScript(free ? addCreditCss(tagged) : tagged)
  return { html, count: n, ids: [...ids], size: page === 'a4-portrait' ? { w: 794, h: 1123 } : { w: 1280, h: 720 } }
}
