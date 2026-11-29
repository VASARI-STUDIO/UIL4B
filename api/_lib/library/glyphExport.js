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
//       The customised icon as markup, drawn as a PNG of `px` pixels. The server
//       reduces the markup to the allow-listed subset (src/utils/svgSanitise.js), sets
//       its size and rasterises it itself (./glyphPng.js); the browser saves the PNG
//       bytes that come back and never draws Pro art, so the PNG option has no path
//       that skips this check.
//   { kind: 'emoji', prefix, name, format: 'svg' | 'png', px? }
//       One emoji as drawn by one of the open-licence art sets. The server fetches the
//       artwork itself (the browser never sends markup for this kind), writes the set's
//       credit into the file, and answers with the finished SVG, or for 'png' with the
//       PNG the server drew. The visitor's own system emoji font is never offered:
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
//   markup cannot be drawn  400   { code: 'bad_request' } (icon-png) / 502 { code: 'upstream' } (emoji)
//   renderer cannot load    500   { code: 'render_unavailable' }
//   Pro, svg                200   { ok: true, kind, format, svg, file }
//   Pro, png                200   { ok: true, kind, format?, png (base64), px, width, height, file? }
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
import { renderPng } from './glyphPng.js'

/** The most markup an icon request may carry. A real customised icon is a few KB. */
export const MAX_SVG_CHARS = 200 * 1024
export const EMOJI_PNG_DEFAULT_PX = 512
const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
const MAX_NAME_LENGTH = 96
const UPSTREAM_TIMEOUT_MS = 8000
const EMOJI_SANITISE_LIMITS = { maxBytes: 192 * 1024, maxElements: 3000 }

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
  return sized ? { svg: sized, px: body.px } : null
}

/** The PNG fields of an answer for `svg` at `px`, or null when it cannot be drawn. Rejects if the renderer cannot load. */
async function drawn(svg, px, render) {
  const png = await render(svg, px)
  return png ? { png: png.base64, px, width: png.width, height: png.height } : null
}

async function emojiArt(body, fetchImpl, render) {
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
  const raw = svgFromBatch(data, name)
  if (!raw) return { status: 404 }
  // The art is a third party's markup, so it goes through the same allow-list as an icon
  // before it is served or drawn. The sanitiser drops comments, so the credit is written
  // back in afterwards. Emoji art is richer than an icon, so the caps are wider.
  let art
  try { art = sanitiseSvgInline(raw, EMOJI_SANITISE_LIMITS)?.svg || '' } catch { art = '' }
  if (!art) return { status: 502 }
  const credited = attributedSvg(art, packCredit(prefix))
  const file = styleFileName(name.replace(/-/g, ' '), prefix).replace(/\.svg$/, format === 'png' ? '.png' : '.svg')
  if (format === 'svg') return { status: 200, body: { ok: true, kind: 'emoji', format, svg: credited, file } }
  const sized = sizeRoot(credited, px)
  const png = sized ? await drawn(sized, px, render) : null
  return png ? { status: 200, body: { ok: true, kind: 'emoji', format, ...png, file } } : { status: 502 }
}

/**
 * @param req   needs method, headers.authorization and body
 * @param res   a Vercel/Express-style response
 * @param deps  { verifyIdToken(token, checkRevoked), readUser(uid), fetchImpl?, renderPng? }
 */
export async function serveGlyphExport(req, res, deps) {
  if (!(await requireProUser(req, res, deps))) return
  if (req.method !== 'POST') return res.status(405).json({ code: 'bad_request' })
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null
  if (!body) return bad(res)

  const render = deps.renderPng || renderPng
  try {
    return await answer(body, res, deps, render)
  } catch {
    // Only the renderer failing to load gets here: fail closed, no partial file.
    return res.status(500).json({ code: 'render_unavailable' })
  }
}

async function answer(body, res, deps, render) {
  if (body.kind === 'icon-png') {
    const sized = iconPng(body)
    const png = sized ? await drawn(sized.svg, sized.px, render) : null
    return png ? res.status(200).json({ ok: true, kind: 'icon-png', ...png }) : bad(res)
  }
  if (body.kind === 'emoji') {
    const out = await emojiArt(body, deps.fetchImpl || globalThis.fetch, render)
    if (out.status === 200) return res.status(200).json(out.body)
    if (out.status === 404) return res.status(404).json({ code: 'no_artwork' })
    if (out.status === 502) return res.status(502).json({ code: 'upstream' })
    return bad(res)
  }
  return bad(res)
}
