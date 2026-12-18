// The one function that decides whether a plan may have an export, and a test can walk the whole table through it. The live page
// preview (api/_lib/exportPreview.js) calls it. The themed file route (api/_lib/exportThemeRoute.js, serveThemeExport) does not: it
// checks `plan.id !== 'pro' && isThemeExportPro(row, theme)` itself, against the same table in src/data/exportThemes.js, so the two
// agree about what is Pro because they read one table. A document export (api/_lib/exportDocument.js) serves only formats flagged `pro`
// in src/config/exportFormats.js and reads the plan itself.
//
//   assertThemeAccess(plan, { theme, row, format }) -> { ok: true } | { ok: false, status, code }
//
// A request that names a theme or a row is a themed export. `format` is then the file format of its row ('pdf', 'html', 'zip') and the
// verdict comes from src/data/exportThemes.js (isThemeExportPro). A request that names neither is a document, and `format` is an id in
// src/config/exportFormats.js, whose `pro` flag decides it.
//
// FAIL CLOSED. A theme, row or format outside the tables is 400 (never ok), a missing or odd plan counts as Free, and Pro is only
// ever `plan.id === 'pro'` as planForUser answered it from the account. Nothing the request carries can say it is Pro: the caller
// passes the plan it read from the user document, and this reads nothing else.
//
//   unknown_theme | unknown_row | unknown_format   400
//   pro_required                                   403
//
// THE FREE EDITION. A download (and only a download: the caller passes { freeEdition: true }) of the guidelines or the style guide of a
// Pro theme by a plan that is not Pro is allowed as a shorter document: the verdict is then { ok: true, edition: 'free' }, and the route
// draws at most FREE_EDITION_PAGES pages with the free credit on each. A guideline kit (a v2 theme, api/_lib/exportThemes/v2) has no
// shorter edition: the free kit (FREE_KIT, or the `freeKit` option) answers { ok: true, edition: 'free' } and is drawn whole, with the
// credit on every page, and every other guideline kit is pro_required for a plan that is not Pro.
// A preview ({ preview: true }) is one page and never a download: a guideline kit's guidelines answer { ok: true } for any plan, because the
// cover and palette it shows are all that page holds. Any other Pro theme keeps the plain verdict.
// The UI kit and the book of a Pro theme stay Pro. A theme or row that is free already answers { ok: true } and is drawn whole.

import { EXPORT_THEMES, FREE_KIT, hasFreeEdition, isThemeExportPro, isThemeRowFormat, isV2ExportTheme, themeHasRow } from '../../src/data/exportThemes.js'
import { EXPORT_FORMATS } from '../../src/config/exportFormats.js'

const deny = (status, code) => ({ ok: false, status, code })

/** The rows of a Pro theme a plan that is not Pro gets in the free edition. */
export const FREE_EDITION_ROWS = Object.freeze(['slides', 'guide'])
/** The most pages the free edition of a document draws. */
export const FREE_EDITION_PAGES = 7

/**
 * @param plan  the plan planForUser returned for the verified account (only `id === 'pro'` is Pro)
 * @param ask   { theme, row, format }, as the request named them
 * @param opts  { freeEdition }: true only from the download route, which can draw the free edition
 *              { preview }: true only from the live page preview
 *              { freeKit }: the one guideline kit a plan that is not Pro may download (FREE_KIT by default; tests pass a real kit id)
 */
export function assertThemeAccess(plan, { theme, row, format } = {}, { freeEdition = false, preview = false, freeKit = FREE_KIT } = {}) {
  const pro = plan !== null && typeof plan === 'object' && plan.id === 'pro'

  if (theme !== undefined || row !== undefined) {
    if (typeof theme !== 'string' || !EXPORT_THEMES.some((t) => t.id === theme)) return deny(400, 'unknown_theme')
    if (typeof row !== 'string' || !themeHasRow(theme, row)) return deny(400, 'unknown_row')
    if (!isThemeRowFormat(row, format)) return deny(400, 'unknown_format')
    if (isThemeExportPro(row, theme) && !pro) {
      if (isV2ExportTheme(theme)) {
        if (preview === true) return { ok: true }
        return freeEdition === true && hasFreeEdition(theme, row, freeKit) ? { ok: true, edition: 'free' } : deny(403, 'pro_required')
      }
      return freeEdition === true && FREE_EDITION_ROWS.includes(row) ? { ok: true, edition: 'free' } : deny(403, 'pro_required')
    }
    return { ok: true }
  }

  const known = typeof format === 'string' ? EXPORT_FORMATS.find((f) => f.id === format) : undefined
  if (!known || !known.live) return deny(400, 'unknown_format')
  if (known.pro && !pro) return deny(403, 'pro_required')
  return { ok: true }
}

/**
 * The gate for one page of a guideline kit (a tool's PNG: the document route with a `pageId`). The only place that decides it.
 *   plan null (signed out)   the free kit only, with the credit; any other kit is 401 auth_required
 *   plan not Pro             the free kit with the credit; any other kit is 403 pro_required, never a quiet fallback
 *   Pro                      every kit, no credit
 *   { preview: true }        the sheet's thumbnails and big preview. It gets no more than the file: a Pro kit without Pro is refused the same way (401 or 403),
 *                            because a preview is the full page in HTML. The sheet shows a premade sample page for those looks instead.
 * -> { ok: true, credit, watermark } | { ok: false, status, code }
 * Only a plan the server read from the account counts as Pro; nothing in the request can say it is.
 */
export function assertKitPageAccess(plan, { theme } = {}, { freeKit = FREE_KIT } = {}) {
  if (typeof theme !== 'string' || !isV2ExportTheme(theme)) return deny(400, 'unknown_theme')
  const pro = plan !== null && typeof plan === 'object' && plan.id === 'pro'
  if (pro) return { ok: true, credit: false, watermark: false }
  // A preview is never more than the file: no clean Pro-kit page is sent to a caller without Pro, marked or not.
  if (theme === freeKit) return { ok: true, credit: true, watermark: false }
  return plan === null || typeof plan !== 'object' ? deny(401, 'auth_required') : deny(403, 'pro_required')
}
