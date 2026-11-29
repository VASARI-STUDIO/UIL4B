// POST /api/ai?export=glyph — the Pro raster and emoji-art exports of the icon and emoji libraries.
//
// Hosted inside api/ai.js beside ?library= and ?animatedIcons= (no thirteenth function:
// tests/unit/account-deletion.test.js pins 12). The bearer token and the plan are
// checked by requireProUser (./serve.js), before the body is looked at, so a refused
// caller learns nothing about what a good request looks like.
//
// Two kinds of request, both Pro only:
//
//   { kind: 'icon-png', svg, px }
//       The customised icon as markup, to be drawn as a PNG of `px` pixels. The server
//       reduces the markup to the allow-listed subset (src/utils/svgSanitise.js) and
//       sets its size; the browser draws only what comes back, so the PNG option has
//       no path that skips this check.
//   { kind: 'emoji', prefix, name, format: 'svg' | 'png', px? }
//       One emoji as drawn by one of the open-licence art sets. The server fetches the
//       artwork itself (the browser never sends markup for this kind), writes the set's
//       credit into the file, and answers with the finished SVG (for 'png', sized for
//       the browser to draw). The visitor's own system emoji font is never offered:
//       that artwork is not ours to hand out.
//
// Contract, in the order the checks run:
//   no/invalid token        401   (requireProUser)
//   signed in, not Pro      403   (requireProUser; Pro is read from users/{uid}, never from the request)
//   plan lookup failed      500   (requireProUser: fails closed)
//   not a POST              405
//   unknown kind or field   400   { code: 'bad_request' }
//   emoji art not found     404   { code: 'no_artwork' }
//   upstream failed         502   { code: 'upstream' }
//   Pro                     200   { ok: true, kind, svg, px?, file }
//   always                  Cache-Control: private, no-store; Vary: Authorization
//
// `deps` is injected so the unit test can fake the token, the user document and the upstream.

import { requireProUser } from './serve.js'
import { ICONIFY_API } from '../icons/animated.js'
import { sanitiseSvgInline } from '../../../src/utils/svgSanitise.js'
import { svgFromBatch, attributedSvg, styleFileName } from '../../../src/utils/emojiStyleImage.js'
import { EMOJI_STYLE_SETS } from '../../../src/utils/emojiStyleNames.js'
import { packCredit } from '../../../src/data/iconPackCredits.js'
import { PNG_MAX_PX } from '../../../src/utils/iconDownload.js'

/** The most markup an icon request may carry. A real customised icon is a few KB. */
export const MAX_SVG_CHARS = 200 * 1024
export const EMOJI_PNG_DEFAULT_PX = 512
const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
const MAX_NAME_LENGTH = 96
const UPSTREAM_TIMEOUT_MS = 8000

const EMOJI_PREFIXES = EMOJI_STYLE_SETS.map((s) => s.prefix)

const bad = (res) => res.status(400).json({ code: 'bad_request' })
const wholePx = (v) => Number.isInteger(v) && v >= 1 && v <= PNG_MAX_PX

/** The root tag with its width and height replaced, so the browser draws it at `px`. */
export function sizeRoot(svg, px) {
  const open = /^<svg\b[^>]*>/.exec(svg)
  if (!open) return null
  const tag = open[0]
  const box = /\sviewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/.exec(tag)
  const vw = box ? Number(box[1]) : 0
  const vh = box ? Number(box[2]) : 0
  const h = vw > 0 && vh > 0 ? Math.max(1, Math.round((px * vh) / vw)) : px
  const bare = tag.replace(/\s(?:width|height)="[^"]*"/g, '').replace(/\/?>$/, '')
  return `${bare} width="${px}" height="${h}">${svg.slice(tag.length)}`
}

function iconPng(body) {
  if (typeof body.svg !== 'string' || !body.svg || body.svg.length > MAX_SVG_CHARS || !wholePx(body.px)) return null
  let clean
  try { clean = sanitiseSvgInline(body.svg)?.svg || null } catch { clean = null }
  const sized = clean ? sizeRoot(clean, body.px) : null
  return sized ? { ok: true, kind: 'icon-png', svg: sized, px: body.px } : null
}

async function emojiArt(body, fetchImpl) {
  const { prefix, name, format } = body
  if (!EMOJI_PREFIXES.includes(prefix)) return { status: 400 }
  if (typeof name !== 'string' || name.length > MAX_NAME_LENGTH || !NAME_PATTERN.test(name)) return { status: 400 }
  if (format !== 'svg' && format !== 'png') return { status: 400 }
  const px = body.px === undefined ? EMOJI_PNG_DEFAULT_PX : body.px
  if (format === 'png' && !wholePx(px)) return { status: 400 }

  let data
  try {
    // Host and path come from the allowlisted prefix and the validated name only.
    const upstream = await fetchImpl(`${ICONIFY_API}/${prefix}.json?icons=${name}`, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) })
    if (!upstream.ok) return { status: 502 }
    data = await upstream.json()
  } catch {
    return { status: 502 }
  }
  const art = svgFromBatch(data, name)
  if (!art) return { status: 404 }
  const credited = attributedSvg(art, packCredit(prefix))
  const file = styleFileName(name.replace(/-/g, ' '), prefix).replace(/\.svg$/, format === 'png' ? '.png' : '.svg')
  if (format === 'svg') return { status: 200, body: { ok: true, kind: 'emoji', format, svg: credited, file } }
  const sized = sizeRoot(credited, px)
  return sized ? { status: 200, body: { ok: true, kind: 'emoji', format, svg: sized, px, file } } : { status: 502 }
}

/**
 * @param req   needs method, headers.authorization and body
 * @param res   a Vercel/Express-style response
 * @param deps  { verifyIdToken(token, checkRevoked), readUser(uid), fetchImpl? }
 */
export async function serveGlyphExport(req, res, deps) {
  if (!(await requireProUser(req, res, deps))) return
  if (req.method !== 'POST') return res.status(405).json({ code: 'bad_request' })
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null
  if (!body) return bad(res)

  if (body.kind === 'icon-png') {
    const out = iconPng(body)
    return out ? res.status(200).json(out) : bad(res)
  }
  if (body.kind === 'emoji') {
    const out = await emojiArt(body, deps.fetchImpl || globalThis.fetch)
    if (out.status === 200) return res.status(200).json(out.body)
    if (out.status === 404) return res.status(404).json({ code: 'no_artwork' })
    if (out.status === 502) return res.status(502).json({ code: 'upstream' })
    return bad(res)
  }
  return bad(res)
}
