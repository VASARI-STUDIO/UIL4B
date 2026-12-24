// One page of a guideline kit, for a tool's PNG: POST /api/ai?export=document with a body { theme, pageId, design, projectName, preview? }.
// api/_lib/exportDocument.js hands a request that carries a `pageId` here, signed in or not. The page is drawn by the same code as the
// kit's book (renderThemeKitPage), with no folio. `pageId` is the field for the page; `page` stays the size key of the book. The file is
// always 16:9: only a preview may ask for another size the kit has, and it passes the same gate and limit.
//
//   theme not a guideline kit                                  400 { code: 'unknown_theme' }
//   pageId that is not a page a tool's PNG is for this kit     400 { code: 'unknown_page' }   (src/config/kitToolPages.js)
//   signed out, a kit that is not the free kit                 401 { code: 'auth_required' }
//   free plan, a Pro kit                                       403 { code: 'pro_required', theme }
//   over the limit (per account, or per address signed out)    429 { code: 'rate_limited' } + Retry-After
//   body over MAX_THEME_BODY_CHARS                             413 { code: 'design_too_large' }
//   body.kitEdits over the bounds (kitEdits.js)                413 { code: 'edits_too_large' }
//   anything else that throws                                  500 { code: 'build_failed' }, logged by error name, code and code line
//   ok                                                         200 { ok: true, theme, pageId, credit, html }
//
// The gate is assertKitPageAccess (themeAccess.js). `preview: true` is the sheet's thumbnails and big preview: it is gated exactly like the file
// (a Pro kit needs Pro, signed out or Free is refused 401 or 403), and counted in its own bucket. The PNG file request never sends it.

import { assertKitPageAccess } from './themeAccess.js'
import { isV2ExportTheme, themeHasPage } from '../../src/data/exportThemes.js'
import { isKitToolPage } from '../../src/config/kitToolPages.js'
import { MAX_THEME_BODY_CHARS, renderThemeKitPage } from './exportThemeRoute.js'
import { clientIp } from './rateLimit.js'
import { failureFields } from './errorSite.js'
import { editsTooLarge } from './exportThemes/v2/kitEdits.js'

// A file, and the sheet's previews, each counted apart. The key is the account, or the address when signed out.
export const KIT_PAGE_LIMIT = Object.freeze({ bucket: 'export-kit-page', limit: 30, windowMs: 10 * 60 * 1000 })
export const KIT_PAGE_PREVIEW_LIMIT = Object.freeze({ bucket: 'export-kit-page-preview', limit: 120, windowMs: 10 * 60 * 1000 })

/** The 400 body for a theme or pageId outside the tables, or null. Reads nothing but the request. */
export function kitPageProblem({ theme, pageId, page, preview }) {
  if (typeof theme !== 'string' || !isV2ExportTheme(theme)) return { error: 'Unknown export theme', code: 'unknown_theme' }
  if (!isKitToolPage(theme, pageId)) return { error: 'Unknown page', code: 'unknown_page' }
  if (preview === true && page !== undefined && !themeHasPage(theme, page)) return { error: 'Unknown page size', code: 'unknown_page' }
  return null
}

/**
 * @param ctx { body, decoded, plan, consume, engine? }  decoded and plan are null when signed out (a verified token is the caller's job)
 */
export async function serveKitPage(req, res, { body, decoded, plan, consume, engine }) {
  const { theme, pageId } = body
  const preview = body.preview === true
  const problem = kitPageProblem(body)
  if (problem) return res.status(400).json(problem)

  const access = assertKitPageAccess(plan, { theme })
  if (!access.ok) {
    return res.status(access.status).json(access.code === 'pro_required'
      ? { error: 'Pro plan required', code: 'pro_required', theme }
      : { error: access.code === 'auth_required' ? 'Authentication required' : 'Export not available', code: access.code })
  }

  let declared = Number(req.headers?.['content-length'])
  if (!Number.isFinite(declared) || declared < 0) declared = 0
  if (declared > MAX_THEME_BODY_CHARS) return res.status(413).json({ error: 'That design is too large to export', code: 'design_too_large' })

  try {
    if (typeof consume !== 'function') throw new Error('no rate limiter')
    const key = decoded?.uid ? decoded.uid : (() => { const ip = clientIp(req); return ip ? `ip:${ip}` : '' })()
    // A signed-out request with no address cannot be counted, so it is refused. failOpen: false, so a counter that cannot be
    // read or written refuses too.
    if (!key) return res.status(429).json({ error: 'Too many exports. Try again shortly.', code: 'rate_limited' })
    const verdict = await consume({ ...(preview ? KIT_PAGE_PREVIEW_LIMIT : KIT_PAGE_LIMIT), key, failOpen: false })
    if (!verdict.allowed || verdict.degraded) {
      res.setHeader('Retry-After', String(verdict.retryAfter || 1))
      return res.status(429).json({ error: 'Too many exports. Try again shortly.', code: 'rate_limited' })
    }
  } catch (e) {
    console.error('export kit page: limiter failed', { name: e?.name })
    return res.status(500).json({ error: 'The page could not be created', code: 'build_failed' })
  }

  let size
  try { size = JSON.stringify(body).length } catch { size = Infinity }
  if (size > MAX_THEME_BODY_CHARS) return res.status(413).json({ error: 'That design is too large to export', code: 'design_too_large' })

  if (editsTooLarge(body.kitEdits)) return res.status(413).json({ error: 'Those edits are too large to export', code: 'edits_too_large' })

  try {
    // The person's edits ride along; the plan is the one the caller read from the account, never the request's. Edits for another kit are ignored.
    const out = await renderThemeKitPage({ theme, pageId, page: preview ? body.page : undefined, design: body.design, projectName: body.projectName, free: access.credit, kitEdits: body.kitEdits, plan }, engine)
    if (typeof out.html !== 'string' || !out.html) throw new Error('empty document')
    return res.status(200).json({ ok: true, theme, pageId, credit: access.credit, html: out.html })
  } catch (e) {
    // A role colour the project chose that cannot reach the contrast a page needs is a refusal the person can fix, not a broken project.
    if (e && e.name === 'BrandInputError' && /\bContrast #[0-9A-F]{6} on #[0-9A-F]{6} is [\d.]+:1, needs/i.test(String(e.message))) {
      console.warn('export kit page: build refused', { theme, pageId, code: 'contrast' })
      return res.status(422).json({ code: 'contrast' })
    }
    if (e && e.name === 'BrandInputError' && e.code === 'brand_input') {
      return res.status(400).json({ error: 'That project could not be exported', code: 'invalid_project', inputCode: 'brand_input' })
    }
    if (e && (e.code === 'contrast' || e.code === 'font_missing')) {
      console.warn('export kit page: build refused', { theme, pageId, code: e.code })
      return res.status(422).json({ code: e.code })
    }
    console.error('export kit page: build failed', { theme, pageId, ...failureFields(e) })
    return res.status(500).json({ error: 'The page could not be created', code: 'build_failed' })
  }
}
