// The themed exports, served from POST /api/ai?export=document with a body { theme, row, format, design, projectName, page? }.
// `page` is optional: a key of EXPORT_PAGES (src/data/exportThemes.js) the theme lists, which sets the size of every page drawn.
// api/_lib/exportDocument.js verifies the session and reads the plan, then hands a request that names a theme or a row to
// serveThemeExport. Nothing here trusts the request beyond its allowlisted names and the two inputs projectToBrand takes.
//
//   theme, row or format not in the table                 400 { code: 'unknown_theme' | 'unknown_row' | 'unknown_format' }
//   page that is not a size, or one the theme does not list  400 { code: 'unknown_page' }
//   not Pro and not a free UI kit                         403 { code: 'pro_required', row, theme }
//   over the per-account limit                            429 { code: 'rate_limited' } + Retry-After
//   body over MAX_THEME_BODY_CHARS (Content-Length first)  413 { code: 'design_too_large' }
//   project the engine refuses                            400 { code: 'invalid_project', inputCode, path? }
//   a text pair that cannot reach its contrast, or a font file the deploy lacks   422 { code: 'contrast' | 'font_missing' }, logged here only
//   anything else that throws                             500 { code: 'build_failed' }, logged here only
//   zip rows                                              200, application/zip, name from the brand slug and theme id (and the page key, when one was asked for)
//   print rows                                            200 { ok: true, theme, row, format, html }
//
// A print row's html is a stand-alone document for the browser's print window: no script, no inline handler, no link to a file
// that is not in it, fonts as data URLs, and a Content-Security-Policy meta that allows nothing else (PRINT_CSP).
//
// Every file name comes from brand.slug (limited to [a-z0-9-] by the engine) and the theme id, never from the project name.

import { EXPORT_THEMES, THEME_ROW_FORMATS, isThemeRowFormat, themeHasRow, themeHasPage, isV2ExportTheme } from '../../src/data/exportThemes.js'
import { assertThemeAccess } from './themeAccess.js'
import { editsTooLarge } from './exportThemes/v2/kitEdits.js'

export const MAX_THEME_BODY_CHARS = 256 * 1024
// First in the head of every print document. Inline styles and data: fonts and images are all a print document holds. base-uri and
// form-action are not covered by default-src, so they are named: no <base> can redirect a relative URL, and nothing can submit.
export const PRINT_CSP = "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
// One account's themed exports in a window. A render takes tens of milliseconds, so this bounds abuse and not honest use.
export const THEME_EXPORT_LIMIT = Object.freeze({ bucket: 'export-theme', limit: 30, windowMs: 10 * 60 * 1000 })

// Literal paths, so Vercel's file tracing carries every theme with the function.
const v2Kits = () => import('./exportThemes/v2/index.js')

export async function loadEngine() {
  const [brandMod, files, loaders, validate] = await Promise.all([
    import('./exportThemes/brandFromProject.js'),
    import('./exportThemes/engine/files.js'),
    import('./exportThemes/node-loaders.js'),
    import('./exportThemes/engine/validate.js'),
  ])
  return { ...brandMod, ...files, loaders: loaders.default, BrandInputError: validate.BrandInputError }
}

// Puts the CSP meta at the top of the head. The document is the engine's own, so its first `<head>` is the real one and sits near
// the start; anything else is a fault. A print document holds no script and no form, so one that does is refused here, before it
// can reach a window (the CSP would stop them running; this keeps them from being written at all).
export function withCsp(html) {
  const at = typeof html === 'string' ? html.indexOf('<head>') : -1
  if (at < 0 || at > 200) throw new Error('print document has no head')
  if (/<script[\s>/]/i.test(html) || /<form[\s>/]/i.test(html)) throw new Error('print document holds a script or a form')
  const end = at + '<head>'.length
  return `${html.slice(0, end)}<meta http-equiv="Content-Security-Policy" content="${PRINT_CSP}">${html.slice(end)}`
}

export const FREE_CREDIT = 'Made with UI L4B'
const CREDIT_CSS = '<style>.uil4b-credit{position:absolute;right:16px;bottom:12px;z-index:2147483647;margin:0;padding:3px 8px;border-radius:4px;'
  + 'background:#f7f6f2;color:#16181d;font:500 12px/1.4 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:0;pointer-events:none}</style>'
const PAGE_FRAME = /<([a-z][a-z0-9]*)\b([^>]*\bclass="(?:[^"]*\s)?pg(?:\s[^"]*)?"[^>]*)>/g
// A style guide site also carries the phone edition (.sg-screen), shown instead of the page frames below the guide's screen break
// (SCREEN_BREAK in exportThemes/engine/guide-layout.js; a unit test holds the two together). It gets one credit line of its own,
// placed after the phone edition and shown only where the frames are hidden.
export const FREE_CREDIT_SCREEN_MAX = 841
const SCREEN_CREDIT_CSS = `<style>.uil4b-credit--screen{position:static;display:none;margin:0 20px 32px;width:max-content}`
  + `@media screen and (max-width:${FREE_CREDIT_SCREEN_MAX}px){.uil4b-credit--screen{display:block}}</style>`
const SG_PAGES = '<div class="sg-pages">'
export function withFreeCredit(html) {
  const screen = html.includes(SG_PAGES)
  let out = html.replace('</head>', `${CREDIT_CSS}${screen ? SCREEN_CREDIT_CSS : ''}</head>`)
  if (screen) out = out.replace(SG_PAGES, `<p class="uil4b-credit uil4b-credit--screen">${FREE_CREDIT}</p>\n${SG_PAGES}`)
  return out.replace(PAGE_FRAME, (tag) => `${tag}<p class="uil4b-credit">${FREE_CREDIT}</p>`)
}

// One document of every page, for printing (fonts embedded) or for a zip (fonts beside it).
const zipOf = (E, files, top) => E.zipFiles(files, top)

// A published site has no editor to fill a box in: a project that has not named the brand is shown under a plain name, the same in the
// titles, the stylesheet comments, the README and the logo. (The print documents keep the unwritten name as a box to fill.)
export const UNNAMED_BRAND = 'Your brand'
export const SITE_NAME = 'Your name'
export function siteBrand(brand) {
  if (brand.name !== UNNAMED_BRAND) return brand
  return { ...brand, name: SITE_NAME, logo: { ...brand.logo, showcase: { ...brand.logo.showcase, wordmark: SITE_NAME } } }
}

// A guideline kit's guidelines: the book as a print document, or its website (index.html and assets/) as a zip. `free` (the free kit
// for a plan that is not Pro) draws every page with the credit on each, so the engine's page cap and credit plate are not applied over it.
async function v2Export(E, { theme, format, design, page, brand, free, dir, kitEdits, plan }) {
  const { renderV2Export } = await v2Kits()
  if (format === 'pdf') return { html: withCsp((await renderV2Export({ theme, format, brand, design, page, free, kitEdits, plan })).html) }
  const { files } = await renderV2Export({ theme, format: 'html', brand: siteBrand(brand), design, page, free, kitEdits, plan })
  return { name: `${dir}.zip`, zip: await zipOf(E, files, dir) }
}

/** Builds one export. Returns { zip: Buffer, name } or { html } (a print document, with its CSP meta). */
export async function renderThemeExport({ theme, row, format, design, projectName, page, freeEdition = true, kitEdits, plan }, engine) {
  const problem = themeRequestProblem({ theme, row, format, page })
  if (problem) throw new Error(problem.code)
  const E = engine || await loadEngine()
  const brand = E.projectToBrand({ design, projectName, fit: true })
  const slug = brand.slug.replace(/^p-/, '') || 'brand'
  const tag = page === undefined ? '' : `-${page}`
  return v2Export(E, { theme, format, design, page, brand, free: freeEdition !== false, dir: `${slug}-brand-guidelines-${theme}${tag}`, kitEdits, plan })
}

/**
 * One page of a theme for the live preview, drawn the way renderThemeExport draws it for a print document (stand-alone, fonts
 * embedded, CSP meta first). `kind` is 'uikit' or 'guidelines' and `page` an engine page id; kind 'book' is the book's first
 * screen and takes no page. `size` is an optional page size key (the export's `page` field; named apart because `page` is an id here).
 * Returns { html }.
 */
export async function renderThemePage({ theme, page, size, design, projectName, kitEdits, plan }, engine) {
  if (!isV2ExportTheme(theme)) throw new Error('unknown_theme')
  const E = engine || await loadEngine()
  const brand = E.projectToBrand({ design, projectName, fit: true })
  const { renderV2Page } = await v2Kits()
  return { html: withCsp((await renderV2Page({ theme, brand, design, page, size, kitEdits, plan })).html) }
}

/**
 * One page of a guideline kit on its own (a tool's PNG), as a print document: stand-alone, fonts embedded, CSP meta first, no folio.
 * `free` puts the credit plate on it. The caller (api/_lib/exportKitPage.js) has checked the page id and the plan.
 */
export async function renderThemeKitPage({ theme, pageId, design, projectName, free = false, kitEdits, plan }, engine) {
  if (!isV2ExportTheme(theme)) throw new Error('unknown_theme')
  const E = engine || await loadEngine()
  const brand = E.projectToBrand({ design, projectName, fit: true })
  const { renderV2KitPage } = await v2Kits()
  return { html: withCsp((await renderV2KitPage({ theme, brand, design, pageId, free, kitEdits, plan })).html) }
}

/**
 * A guideline kit drawn whole for the menu's own frames: 'book' is every page as one script-free document with its page count, ids and
 * size; 'site' is the kit's website as one self-contained page (it has its own script and CSP). The caller has already checked the plan.
 */
export async function renderKitWhole({ theme, what, design, projectName, size, free = true, kitEdits, plan }, engine) {
  const E = engine || await loadEngine()
  const brand = E.projectToBrand({ design, projectName, fit: isV2ExportTheme(theme) })
  const { renderV2Book, renderV2SitePreview } = await v2Kits()
  if (what === 'book') {
    const b = await renderV2Book({ theme, brand, design, page: size, free, kitEdits, plan })
    return { html: withCsp(b.html), count: b.count, ids: b.ids, size: b.size }
  }
  const site = await renderV2SitePreview({ theme, brand: siteBrand(brand), design, free, kitEdits, plan })
  if (!site) throw new Error('no website for this kit')
  return { html: site.html }
}

const safePath = (p) => (typeof p === 'string' && /^[A-Za-z0-9_.[\]-]{1,120}$/.test(p) ? p : undefined)

/**
 * The 400 body for a theme, row or format outside the table, or null. It reads nothing but the request, so a caller can check it
 * before it reads the account's plan.
 */
export function themeRequestProblem({ theme, row, format, page }) {
  if (typeof theme !== 'string' || !EXPORT_THEMES.some((t) => t.id === theme)) return { error: 'Unknown export theme', code: 'unknown_theme' }
  if (typeof row !== 'string' || !Object.hasOwn(THEME_ROW_FORMATS, row)) return { error: 'Unknown export row', code: 'unknown_row' }
  if (!themeHasRow(theme, row)) return { error: 'Unknown export row', code: 'unknown_row' }
  if (!isThemeRowFormat(row, format)) return { error: 'Unknown export format', code: 'unknown_format' }
  if (page !== undefined && !themeHasPage(theme, page)) return { error: 'Unknown page size', code: 'unknown_page' }
  return null
}

// The declared body length, when the request states one. Bytes, so at or above the character count the cap is written in.
function declaredLength(req) {
  const n = Number(req.headers?.['content-length'])
  return Number.isFinite(n) && n >= 0 ? n : 0
}

// The first stack frame inside api/_lib, as a path relative to it with line and column, e.g. "exportThemes/engine/brand.js:95:11".
// Code positions only, so it is safe to log. The stack opens with "Name: message", and the message can run over several lines, so that
// head is cut off first and only frame lines ("    at ") are read: a message that quotes a path cannot pass itself off as the throw site.
function thrownAt(e) {
  let stack = String(e?.stack ?? '')
  let head
  try { head = `${e?.name ?? 'Error'}: ${e?.message ?? ''}` } catch { return '' }
  if (stack.startsWith(head)) stack = stack.slice(head.length)
  else if (e?.message) return ''
  for (const line of stack.split('\n')) {
    if (!line.startsWith('    at ')) continue
    const m = /api[\\/]_lib[\\/]([\w./\\-]+:\d+:\d+)/.exec(line)
    if (m) return m[1].replace(/\\/g, '/')
  }
  return ''
}

/**
 * @param ctx { body, decoded, plan, consume?, engine?, freeKit? }  the session and plan are already checked by the caller; freeKit is
 *            the one guideline kit a plan that is not Pro may download (FREE_KIT by default, a test passes its own)
 */
export async function serveThemeExport(req, res, { body, decoded, plan, consume, engine, freeKit }) {
  const { theme, row, format } = body
  const problem = themeRequestProblem(body)
  if (problem) return res.status(400).json(problem)
  const access = assertThemeAccess(plan, { theme, row, format }, { freeEdition: true, ...(freeKit === undefined ? {} : { freeKit }) })
  if (!access.ok) {
    return res.status(access.status).json(access.code === 'pro_required'
      ? { error: 'Pro plan required', code: 'pro_required', row, theme }
      : { error: 'Export not available', code: access.code })
  }

  // The stated length first: an oversize request costs no limiter write and no stringify.
  if (declaredLength(req) > MAX_THEME_BODY_CHARS) {
    return res.status(413).json({ error: 'That design is too large to export', code: 'design_too_large' })
  }

  try {
    if (typeof consume !== 'function') throw new Error('no rate limiter')
    // failOpen: false, so a counter that cannot be read or written refuses (429) and does not let the export through uncounted.
    // A verdict that says `degraded` is a limiter that did not count, so it is refused here too.
    const verdict = await consume({ ...THEME_EXPORT_LIMIT, key: decoded.uid, failOpen: false })
    if (!verdict.allowed || verdict.degraded) {
      res.setHeader('Retry-After', String(verdict.retryAfter || 1))
      return res.status(429).json({ error: 'Too many exports. Try again shortly.', code: 'rate_limited' })
    }
  } catch (e) {
    console.error('export theme: limiter failed', { name: e?.name })
    return res.status(500).json({ error: 'The document could not be created', code: 'build_failed' })
  }

  let size
  try { size = JSON.stringify(body).length } catch { size = Infinity }
  if (size > MAX_THEME_BODY_CHARS) {
    return res.status(413).json({ error: 'That design is too large to export', code: 'design_too_large' })
  }
  if (editsTooLarge(body.kitEdits)) return res.status(413).json({ error: 'Those edits are too large to export', code: 'edits_too_large' })

  let E
  try {
    E = engine || await loadEngine()
    // Free (any plan but Pro) gets a theme's skeleton edition. It is decided here from the plan the caller read from the account, never from the request.
    // The free edition (a Pro theme's guidelines or style guide for a plan that is not Pro) comes from the access verdict, never the request.
    const out = await renderThemeExport({ theme, row, format, design: body.design, projectName: body.projectName, page: body.page, skeleton: plan?.id !== 'pro', freeEdition: plan?.id !== 'pro', kitEdits: body.kitEdits, plan }, E)
    if (out.zip) {
      res.setHeader('Content-Type', 'application/zip')
      res.setHeader('Content-Disposition', `attachment; filename="${out.name}"`)
      return res.status(200).send(out.zip)
    }
    if (typeof out.md === 'string' && out.md) {
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="${out.name}"`)
      return res.status(200).send(out.md)
    }
    if (typeof out.html !== 'string' || !out.html) throw new Error('empty document')
    return res.status(200).json({ ok: true, theme, row, format, html: out.html })
  } catch (e) {
    if (e && e.name === 'BrandInputError' && e.code === 'brand_input') {
      const path = safePath(e.path)
      return res.status(400).json({ error: 'That project could not be exported', code: 'invalid_project', inputCode: 'brand_input', ...(path ? { path } : {}) })
    }
    // A palette the engine cannot read text on, or a font file the deploy lacks: a code the client can act on, with nothing else in the body.
    // Its message (a hex pair and a ratio, or a font file stem) is logged cut to 200 characters and never sent.
    if (e && (e.code === 'contrast' || e.code === 'font_missing')) {
      console.warn('export theme: build refused', { theme, row, format, code: e.code, message: String(e.message ?? '').slice(0, 200) })
      return res.status(422).json({ code: e.code })
    }
    // Any other throw: the error name and the code line that threw. Not its message, which can quote the brand's own copy. Never the uid,
    // the email, the project name or the design.
    console.error('export theme: build failed', { theme, row, format, name: e?.name, at: thrownAt(e) })
    return res.status(500).json({ error: 'The document could not be created', code: 'build_failed' })
  }
}
