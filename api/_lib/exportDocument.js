// POST /api/ai?export=document { format, projectName, design, template } — the Pro
// documents (the design system book and the brand guidelines), and the two Pro files that
// used to be made in the page (the app bundle and the book's page layout), built here.
//
// WHY THE SERVER BUILDS THEM. The Pro check used to sit in the browser, beside
// generators that shipped in the page's own JavaScript. Anyone who read the bundle
// could call a generator directly and skip the check, and anyone who edited the
// panel's state in devtools could pass it. A check that sits next to the thing it
// guards is a hint. So the generators no longer ship to the browser at all: this
// function verifies the account, reads its plan from Firestore, and only then
// loads a generator and returns the finished HTML. No grant, no document.
//
// Hosted inside api/ai.js, not a route of its own: /api holds twelve handlers and
// Vercel's plan allows twelve (tests/unit/account-deletion.test.js pins the
// count). ai.js already holds the Firebase ID-token check and planForUser, and the
// Pro libraries (?library=) are hosted the same way.
//
// WHICH FORMATS. Every format marked `pro: true` in src/config/exportFormats.js,
// the one list the panel, /plans and the badges already share, must have an entry
// in BUILDERS below; tests/unit/export-document.test.js fails if one does not, so
// a new Pro format cannot be badged in the panel and left unbuilt (or built in the
// browser) here.
//
// THE TWO FILE FORMATS. `app-bundle` answers with the finished zip (base64), `book-png`
// with the page layout as draw operations, because the pictures themselves need a browser
// canvas and its fonts: the layout is the Pro part, the painter (src/utils/bookPainter.js)
// only draws what it is told. Their extra body fields are read by FILE_FORMATS below, after
// the plan check, and a bad one is 400.
//
// Contract (POST, JSON body { format, projectName, design, template }):
//   no/invalid token                     401  { code: 'auth_required' }
//   token check failed for a server      500 (credential) or 503 (anything else)
//     reason, not a verdict on the token      { code: 'auth_unavailable' }
//   not a Pro document format            400  { code: 'unknown_format' }
//   Pro format, account is not Pro       403  { code: 'pro_required' }
//   template not live for the format    400  { code: 'unknown_template' }
//     (any non-string; absent, null or '' means the format's default)
//   design too large                     413  { code: 'design_too_large' }
//   over 200 colours (palette colours    400  { code: 'too_many_colours' }
//   or gradient stops)
//   Pro format, Pro or admin             200  { ok: true, format, template, html }
//   app-bundle, Pro or admin             200  { ok: true, format, zip }  (zip: the file, base64)
//   book-png, Pro or admin               200  { ok: true, format, pages, fonts, paper, contents, page, scale }
//   book-png metrics, missingFonts,      400  { code: 'bad_metrics' } or { code: 'bad_options' }
//     date or name malformed
//   always                               Cache-Control: private, no-store
//
// A body that names a `theme` or a `row` is a themed export and is handed to
// api/_lib/exportThemeRoute.js after the session check, with the plan already read.
//
// Auth is checked before the format, so a stranger cannot use the 400 to learn
// which formats exist, and the plan is checked before the template is looked at
// and before the generator is even loaded. Pro is decided by planForUser from users/{uid}, never from the request.
// `deps` is injected so the unit test can fake the token, the user document and
// the generators.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { planForUser } from './plans.js'
import { assertThemeAccess } from './themeAccess.js'
import { EXPORT_FORMATS } from '../../src/config/exportFormats.js'
import { defaultTemplate, isTemplate } from '../../src/config/exportTemplates.js'
import { safeFamily, safeWeight } from '../../src/utils/styleGuideExport.js'
import { BASE_STEPS } from '../../src/data/semanticPresets.js'

// The chrome faces the documents embed, read from public/fonts (vercel.json's includeFiles
// carries them). Only a plain woff2 file name is read, each file once. A missing or
// unreadable file is null, and the document then uses the system face instead of failing.
const FONT_FILE = /^[a-z0-9-]+\.woff2$/
const fontCache = new Map()
export function chromeFont(file) {
  if (typeof file !== 'string' || !FONT_FILE.test(file)) return null
  if (!fontCache.has(file)) {
    let data
    try { data = readFileSync(join(process.cwd(), 'public', 'fonts', file)).toString('base64') } catch { data = null }
    fontCache.set(file, data)
  }
  return fontCache.get(file)
}

// The generators, loaded on demand and only after the plan check has passed, so a
// refused request never runs (or even parses) a Pro document builder. The paths
// are literal so Vercel's file tracing bundles them with this function.
export const BUILDERS = Object.freeze({
  book: async () => (await import('../../src/utils/designSystemBook.js')).buildDesignSystemBook,
  guidelines: async () => (await import('../../src/utils/brandGuidelines.js')).buildBrandGuidelines,
  'app-bundle': async () => (await import('../../src/utils/appBundle.js')).buildAppBundle,
  'book-png': async () => (await import('./bookPages.js')).bookPagesResponse,
  // The Pro code files answer with every file of their group; the semantic sheet with its draw operations.
  'tailwind-v3': async () => (await import('./codeDocuments.js')).frameworkFiles,
  'ios-swift': async () => (await import('./codeDocuments.js')).nativeFiles,
  'semantic-sheet': async () => (await import('./semanticSheetDocument.js')).semanticSheetResponse,
})

// The most design JSON the function will read. A real design with a logo
// (capped at 32 KB by the upload field) is a few tens of KB; this leaves room for
// every tool version's extras and still sits far under Vercel's body limit.
export const MAX_DESIGN_CHARS = 256 * 1024
const MAX_NAME_CHARS = 200

// The most colours either document will be asked to lay out, counted separately
// for the palette and for the gradient's stops. MAX_DESIGN_CHARS bounds the INPUT
// and not the OUTPUT: a colour is about 9 characters in, and the book prints a
// specimen, three notations and a row and column of the contrast matrix for it.
// The logic review measured 5,000 colours making a 17 MB document from a request
// well under the cap. A real palette is a handful of colours; 200 is far above
// any the tools produce.
export const MAX_COLOURS = 200

// The Firebase Admin error codes that are a verdict on the token itself (expired,
// revoked, malformed, or its account disabled or gone). Anything else thrown by
// verifyIdToken is the server's problem, not the caller's.
const TOKEN_REFUSALS = new Set([
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/argument-error',
  'auth/invalid-id-token',
  'auth/user-disabled',
  'auth/user-not-found',
  'auth/invalid-user-token',
  'auth/user-token-expired',
])

// firebase-admin reports a failed fetch of Google's public signing keys as
// `auth/argument-error`, the same code as a malformed token. The code alone cannot
// tell them apart, so the message does. A Google outage is not a verdict on the
// caller, so it must not reach the 401 branch (the browser answers a 401 by
// sending the caller to /plans).
const KEY_FETCH_FAILURE = /fetching public keys|Error while making request|timeout of \d+ms|ETIMEDOUT|ENOTFOUND|ECONNRESET|ECONNREFUSED|EAI_AGAIN/i

export function isTokenRefusal(err) {
  if (!TOKEN_REFUSALS.has(err?.code)) return false
  if (err.code === 'auth/argument-error' && KEY_FETCH_FAILURE.test(String(err.message || ''))) return false
  return true
}

// A font role reduced to the two values the documents print, each checked: a
// family from a safe character set and a weight from 100 to 900 in steps of 100.
// An invalid one becomes undefined, so the generator's own default applies.
function pickFont(f) {
  const o = f && typeof f === 'object' ? f : {}
  return {
    family: safeFamily(o.family) ?? undefined,
    weight: safeWeight(o.weight) ?? undefined,
  }
}

// Only the fields the documents read. The generators treat everything as
// untrusted already; this keeps the request from carrying (and the function from
// walking) anything they never look at. Fonts and weights are cleaned here too,
// because the panel opens the finished HTML as a same-origin blob.
function pickDesign(design, { extras = false } = {}) {
  const d = design && typeof design === 'object' ? design : {}
  const fonts = d.fonts && typeof d.fonts === 'object' ? d.fonts : {}
  const ts = d.typeScale && typeof d.typeScale === 'object' ? d.typeScale : undefined
  // Only the description of the identity: a string, whitespace folded, trimmed, at most 280
  // characters (the same rule as utils/kitIdentity.js, kept local so the function bundle stays small).
  const raw = d.identity && typeof d.identity === 'object' ? d.identity.description : ''
  const description = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim().slice(0, 280) : ''
  return {
    palette: d.palette,
    gradient: d.gradient,
    fonts: { heading: pickFont(fonts.heading), body: pickFont(fonts.body) },
    typeScale: ts && { ...ts, headingWeight: safeWeight(ts.headingWeight) ?? undefined },
    logo: d.logo,
    identity: description ? { description } : undefined,
    // The app bundle, the code files and the semantic sheet also read the tint ramps and the state colours.
    ...(extras ? { tints: pickTints(d.tints), states: pickStates(d.states) } : {}),
  }
}

const SMALL = 1e6
const smallNumber = (n) => (typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= SMALL ? n : undefined)

// design.tints reduced to its three settings, each checked; the generator fills in the defaults.
function pickTints(t) {
  const o = t && typeof t === 'object' ? t : {}
  return { lumBias: smallNumber(o.lumBias), satDecay: smallNumber(o.satDecay), oled: typeof o.oled === 'boolean' ? o.oled : undefined }
}

// design.states reduced to the four roles (a preset number, or { custom } with a finite number), the information hue and the Base step.
function pickStates(st) {
  const o = st && typeof st === 'object' ? st : {}
  const out = { infoHue: o.infoHue === 'purple' ? 'purple' : 'blue' }
  if (BASE_STEPS.includes(o.baseStep)) out.baseStep = o.baseStep
  for (const role of ['success', 'warning', 'error', 'info']) {
    const v = o[role]
    if (Number.isInteger(v) && v >= 0 && v < 100) out[role] = v
    else if (v && typeof v === 'object' && smallNumber(v.custom) !== undefined) out[role] = { custom: v.custom }
  }
  return out
}

// The file formats: what each reads from the body besides the design, and what it answers.
// `read` runs only after the plan check and returns { ok: true, opts } or { ok: false, code };
// `answer` turns what the builder returned into the response body. They hold no layout or
// bundle code of their own: that stays in the builders, loaded lazily through BUILDERS.
const DAY = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/
const readDay = (v) => (typeof v === 'string' && DAY.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) ? v : null)
const BAD_OPTIONS = { ok: false, code: 'bad_options' }

const CODE_SCOPES = new Set(['system', 'semantic'])
// The Pro code files: the optional `scope` is the token list's. The answer is every file of the group by id.
const codeGroupFormat = () => ({
  async read(body) {
    if (body.scope !== undefined && !CODE_SCOPES.has(body.scope)) return BAD_OPTIONS
    return { ok: true, opts: { scope: body.scope ?? 'system' } }
  },
  answer: (files) => {
    const entries = files && typeof files === 'object' ? Object.entries(files) : []
    if (!entries.length || entries.some(([, text]) => typeof text !== 'string' || !text)) throw new Error('empty file')
    return { files: Object.fromEntries(entries) }
  },
})

const FILE_FORMATS = Object.freeze({
  'tailwind-v3': codeGroupFormat(),
  'ios-swift': codeGroupFormat(),
  // The semantic sheet: nothing beyond the design. The answer is the sheet's draw operations.
  'semantic-sheet': {
    async read() { return { ok: true, opts: {} } },
    answer: (sheet) => {
      if (!sheet || !Array.isArray(sheet.ops) || !sheet.ops.length) throw new Error('empty sheet')
      return { ops: sheet.ops }
    },
  },
  'app-bundle': {
    async read(body) {
      if (body.date !== undefined && readDay(body.date) === null) return BAD_OPTIONS
      if (body.name !== undefined && typeof body.name !== 'string') return BAD_OPTIONS
      return { ok: true, opts: { date: body.date, name: (body.name || '').slice(0, MAX_NAME_CHARS), type: 'base64' } }
    },
    answer: (zip) => {
      if (typeof zip !== 'string' || !zip) throw new Error('empty bundle')
      return { zip }
    },
  },
  'book-png': {
    async read(body) {
      const { readBookMetrics } = await import('./bookPages.js')
      const metrics = readBookMetrics(body.metrics)
      if (!metrics.ok) return { ok: false, code: 'bad_metrics' }
      const fonts = body.missingFonts
      if (fonts !== undefined && (!Array.isArray(fonts) || fonts.length > 16 || fonts.some((n) => typeof n !== 'string' || n.length > 80))) return BAD_OPTIONS
      if (body.date !== undefined && readDay(body.date) === null) return BAD_OPTIONS
      return {
        ok: true,
        opts: {
          metrics: metrics.metrics,
          missingFonts: fonts,
          date: body.date === undefined ? undefined : new Date(`${body.date}T12:00:00Z`),
          // The server only builds this for Pro, so the page carries no watermark unless the caller asks.
          watermark: body.watermark === true,
        },
      }
    },
    answer: (book) => {
      if (!book || !Array.isArray(book.pages) || !book.pages.length) throw new Error('empty book')
      return book
    },
  },
})

/**
 * @param req   needs headers.authorization and body { format, projectName, design }
 * @param res   a Vercel/Express-style response
 * @param deps  { verifyIdToken(token, checkRevoked) -> decoded, readUser(uid) -> user doc data,
 *                credentialProblem?() -> a string while the service credential is broken,
 *                builders? -> a BUILDERS-shaped table (tests) }
 */
// The caller's plan, from their user document. Only a Firebase-verified email may claim an admin entitlement.
export async function planOf(decoded, readUser) {
  const user = (await readUser(decoded.uid)) || {}
  return planForUser({
    subscription: user.subscription || null,
    lifetimeEntitlement: user.lifetimeEntitlement || null,
    email: decoded.email_verified ? decoded.email : null,
  })
}

export async function serveExportDocument(req, res, { verifyIdToken, readUser, credentialProblem, builders = BUILDERS, consume, engine }) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Vary', 'Authorization')

  const header = req.headers?.authorization
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required', code: 'auth_required' })
  }

  let decoded
  try {
    // checkRevoked: a disabled or revoked account loses Pro exports at once.
    decoded = await verifyIdToken(header.slice(7), true)
  } catch (err) {
    // 401 means "this session is not valid", and the browser answers it by sending
    // the caller to /plans. So only a verdict on the TOKEN gets it. A broken
    // service credential or a failed revocation lookup says nothing about the
    // caller, and a paying user must not be sent to buy what they already have:
    // those are server faults (500 for the credential, 503 for anything else).
    if (isTokenRefusal(err)) {
      return res.status(401).json({ error: 'Invalid or expired session', code: 'auth_required' })
    }
    let credential
    try { credential = credentialProblem?.() } catch { credential = 'unreadable' }
    if (credential) return res.status(500).json({ error: 'Could not check your session', code: 'auth_unavailable' })
    return res.status(503).json({ error: 'Could not check your session', code: 'auth_unavailable' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {}

  // A request that names a theme or a row is a themed export: api/_lib/exportThemeRoute.js owns its allowlist, gate and
  // limits. The session is already verified. A theme, row or format outside its table is refused before the plan is read, so it
  // costs no account read; the plan gate itself runs after the plan read, as below.
  if (body.theme !== undefined || body.row !== undefined) {
    const { serveThemeExport, themeRequestProblem } = await import('./exportThemeRoute.js')
    const problem = themeRequestProblem(body)
    if (problem) return res.status(400).json(problem)
    let themePlan
    try { themePlan = await planOf(decoded, readUser) } catch {
      return res.status(500).json({ error: 'Could not check your plan' })
    }
    return serveThemeExport(req, res, { body, decoded, plan: themePlan, consume, engine })
  }

  const id = body.format
  const format = typeof id === 'string' ? EXPORT_FORMATS.find((f) => f.id === id) : null
  // Only a built Pro document is served from here. Everything else (a free
  // format, an unbuilt one, a made-up id) is the same answer, so this route
  // cannot be used to learn anything about the table.
  if (!format || !format.live || !format.pro || !Object.hasOwn(builders, format.id)) {
    return res.status(400).json({ error: 'Unknown export format', code: 'unknown_format' })
  }

  let plan
  try {
    plan = await planOf(decoded, readUser)
  } catch {
    return res.status(500).json({ error: 'Could not check your plan' })
  }
  const access = assertThemeAccess(plan, { format: format.id })
  if (!access.ok) {
    return res.status(access.status).json({ error: 'Pro plan required', code: 'pro_required', format: format.id })
  }

  // The plan has passed; only now is the request body read for its content,
  // starting with the template. Absent, null or '' is the format's default; any
  // other value must be a live template of this format. The value is a lookup key
  // only: the layout comes from the generator's own template table.
  // The file formats have no templates.
  const file = Object.hasOwn(FILE_FORMATS, format.id) ? FILE_FORMATS[format.id] : null
  const wanted = body.template
  const template = file ? null : wanted === undefined || wanted === null || wanted === '' ? defaultTemplate(format.id) : wanted
  if (!file && !isTemplate(format.id, template)) {
    return res.status(400).json({ error: 'Unknown export template', code: 'unknown_template' })
  }
  const design = pickDesign(body.design, { extras: format.id !== 'book-png' && file !== null })
  let size
  try { size = JSON.stringify(design).length } catch { size = Infinity }
  if (size > MAX_DESIGN_CHARS) {
    return res.status(413).json({ error: 'That design is too large to export', code: 'design_too_large' })
  }
  // The input cap above does not bound the output, so the count is checked too,
  // before any generator is loaded. It counts what the caller sent, valid colour
  // or not, so padding with junk cannot be used to dodge it.
  const colourCount = Math.max(
    Array.isArray(design.palette?.colors) ? design.palette.colors.length : 0,
    Array.isArray(design.gradient?.stops) ? design.gradient.stops.length : 0,
  )
  if (colourCount > MAX_COLOURS) {
    return res.status(400).json({ error: `Use ${MAX_COLOURS} colours or fewer`, code: 'too_many_colours' })
  }
  const projectName = typeof body.projectName === 'string' && body.projectName.trim()
    // eslint-disable-next-line no-control-regex -- strips control characters on purpose
    ? (body.projectName.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').trim().slice(0, MAX_NAME_CHARS) || 'Design System')
    : 'Design System'

  let fileOpts = null
  if (file) {
    let read
    try { read = await file.read(body) } catch { return res.status(500).json({ error: 'The file could not be created', code: 'build_failed' }) }
    if (!read.ok) return res.status(400).json({ error: 'That request could not be read', code: read.code })
    fileOpts = read.opts
  }

  try {
    const build = await builders[format.id]()
    if (file) {
      const made = await build(design, { projectName, ...fileOpts })
      return res.status(200).json({ ok: true, format: format.id, ...file.answer(made) })
    }
    const html = build(design, { projectName, template, fontData: chromeFont })
    if (typeof html !== 'string' || !html) throw new Error('empty document')
    return res.status(200).json({ ok: true, format: format.id, template, html })
  } catch {
    return res.status(500).json({ error: 'The document could not be created', code: 'build_failed' })
  }
}
