// The browser half of the themed exports: ask POST /api/ai?export=document for one row in one theme (the server half is
// api/_lib/exportThemeRoute.js) and hand the answer back. Nothing here can build a theme; the engine is server-only.
//
// requestThemeExport never throws. It resolves one of:
//   { status: 'ok', zip: Blob, name }     a zip row, with the file name the server chose
//   { status: 'ok', file: Blob, name }    a Markdown file (text/markdown), with the file name the server chose
//   { status: 'ok', html }                a print row: a script-free document for the print window
//   { status: 'error', code, line }       a refusal; `line` is fixed copy (ERROR_LINES), never the server's words
//                                         code: signed-out | unknown | invalid-project | pro-required | too-large | rate-limited
//                                         | low-contrast | font-missing | build-failed | network | timed-out
//                                         | cancelled (the caller's `signal` was aborted; `line` is '')
//                                         a rate-limited refusal also carries `retryAfter`: the whole seconds (1..600) the server
//                                         asked us to wait, when it said so; the dialog counts them down on its button
// `loadAuth` and `fetchImpl` are injected so a test runs this without Firebase or a network. An answer that has not arrived in full
// after `timeoutMs` is given up on, so no export waits for ever.

import { EXPORT_DOCUMENT_URL, documentDesign } from './exportDocument.js'

// Longer than the slowest kit takes on a cold server; a wait past it is a request that is not coming back.
export const EXPORT_TIMEOUT_MS = 120_000

export const ERROR_LINES = Object.freeze({
  'signed-out': 'You’re signed out. Log in again, then export.',
  unknown: 'That theme or file isn’t available. Pick another and try again.',
  'invalid-project': 'This project can’t be exported yet. Check its colours and fonts, then try again.',
  'pro-required': 'We couldn’t find a Pro plan on this account, so this file wasn’t made.',
  'too-large': 'This design is too large to export. Try a smaller logo.',
  'rate-limited': 'Too many exports just now. Try again in a minute.',
  // 422s: trying again gives the same answer, so these lines say what to change instead.
  'low-contrast': 'Some text in this theme would be too hard to read in these colours. Change a colour or pick another theme.',
  'font-missing': 'This theme couldn’t load one of the project’s fonts. Pick another font or theme.',
  'build-failed': 'That file didn’t build.',
  'timed-out': 'This was taking too long, so we stopped it. Try again.',
  network: 'The file couldn’t be made. Check your connection and try again.',
})

const CODE_STATUS = Object.freeze({
  unknown_theme: 'unknown', unknown_row: 'unknown', unknown_format: 'unknown', unknown_page: 'unknown', invalid_project: 'invalid-project',
  pro_required: 'pro-required', design_too_large: 'too-large', rate_limited: 'rate-limited', build_failed: 'build-failed',
  auth_required: 'signed-out', contrast: 'low-contrast', font_missing: 'font-missing',
})

// Retry-After in whole seconds only: digits and nothing else (not 1e1, 0x10, a sign, a fraction or an HTTP date), else NaN.
const retryAfterSeconds = (header) => (/^\d+$/.test(String(header ?? '')) ? Number(header) : NaN)

const fail = (code, retryAfter) => {
  let line = ERROR_LINES[code]
  // A valid wait (whole seconds, 1..600) rides on the result and is counted down on the dialog's button, so the line does not repeat it.
  // Without one the fixed line says "in a minute".
  const wait = code === 'rate-limited' && Number.isInteger(retryAfter) && retryAfter > 0 && retryAfter <= 600 ? retryAfter : 0
  if (wait) line = 'Too many exports just now.'
  return wait ? { status: 'error', code, line, retryAfter: wait } : { status: 'error', code, line }
}

// Runs `ask(signal)` until it answers, the caller aborts or the time is up, whichever is first. Never rejects.
async function limited(ask, { signal, timeoutMs = EXPORT_TIMEOUT_MS }) {
  const cancelled = { status: 'error', code: 'cancelled', line: '' }
  if (signal?.aborted) return cancelled
  const ctl = new AbortController()
  let end
  const ended = new Promise((resolve) => { end = (answer) => { resolve(answer); ctl.abort() } })
  const onAbort = () => end(cancelled)
  signal?.addEventListener('abort', onAbort, { once: true })
  const timer = setTimeout(() => end(fail('timed-out')), timeoutMs)
  try { return await Promise.race([ended, ask(ctl.signal)]) } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

// The file name from Content-Disposition, only when it is a plain name of the kind the route writes, with the expected extension.
export function fileNameFrom(header, ext) {
  const m = /filename="([a-z0-9][a-z0-9-]{0,120})\.([a-z]{1,4})"/.exec(String(header || ''))
  return m && m[2] === ext ? `${m[1]}.${m[2]}` : ''
}
export const zipNameFrom = (header) => fileNameFrom(header, 'zip')

/** The edits part of a request body: the kit's edits when it has any, nothing otherwise. */
export const withKitEdits = (kitEdits) => (kitEdits && typeof kitEdits === 'object' ? { kitEdits } : {})

export const requestThemeExport = (request, { loadAuth, fetchImpl, signal, timeoutMs } = {}) => (
  limited((s) => askThemeExport(request, { loadAuth, fetchImpl, signal: s }), { signal, timeoutMs })
)

async function askThemeExport({ theme, row, format, design, projectName, page, kitEdits }, { loadAuth, fetchImpl, signal }) {
  try {
    const sdk = await loadAuth?.()
    const user = sdk?.auth?.currentUser
    const token = user ? await user.getIdToken() : null
    if (!token) return fail('signed-out')
    const doFetch = fetchImpl || globalThis.fetch
    const payload = JSON.stringify({ theme, row, format, projectName, ...(page === undefined ? {} : { page }), design: documentDesign(design), ...withKitEdits(kitEdits) })
    const ask = (idToken) => doFetch(EXPORT_DOCUMENT_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` }, body: payload, signal,
    })
    let res = await ask(token)
    if (res.status === 401) {
      const fresh = await user.getIdToken(true)
      if (!fresh) return fail('signed-out')
      res = await ask(fresh)
      if (res.status === 401) return fail('signed-out')
    }
    if (res.status === 413) return fail('too-large')
    if (res.status === 429) return fail('rate-limited', retryAfterSeconds(res.headers?.get?.('Retry-After')))
    if (!res.ok) {
      const body = await res.json().catch(() => null)
      const code = CODE_STATUS[body?.code]
      if (code) return fail(code)
      return fail(res.status === 403 ? 'pro-required' : res.status === 400 ? 'unknown' : 'build-failed')
    }
    const type = String(res.headers?.get?.('Content-Type') || '')
    if (type.startsWith('application/zip')) {
      const name = zipNameFrom(res.headers.get('Content-Disposition'))
      const blob = await res.blob()
      return name && blob.size ? { status: 'ok', zip: blob, name } : fail('build-failed')
    }
    if (type.startsWith('text/markdown')) {
      // A Markdown file (the style guide): saved as it came, under the name the server chose.
      const name = fileNameFrom(res.headers.get('Content-Disposition'), 'md')
      const blob = await res.blob()
      return name && blob.size ? { status: 'ok', file: new Blob([blob], { type: 'text/markdown;charset=utf-8' }), name } : fail('build-failed')
    }
    const body = await res.json().catch(() => null)
    // A 200 must be for this request and carry a document; the document must be the script-free one the server writes.
    if (body?.ok === true && body.theme === theme && body.row === row && body.format === format && isPrintSafe(body.html)) {
      return { status: 'ok', html: body.html }
    }
    return fail('build-failed')
  } catch {
    return fail('network')
  }
}

/**
 * One page of a guideline kit (a tool's PNG): the same route with a `pageId`, so the server draws just that page, with no folio. Signed out
 * is allowed (no Authorization header): the server answers the free kit with its credit, or a preview of any kit, and a 401 for the rest.
 * `preview: true` is the sheet's thumbnails and big preview (a watermarked page unless Pro); the file request never sends it.
 * `page` is a preview's size key when it isn't 16:9.
 * Never throws. Resolves { status: 'ok', html, credit } or { status: 'error', code, line, retryAfter? } like requestThemeExport.
 */
export const requestKitPage = (request, { loadAuth, fetchImpl, signal, timeoutMs } = {}) => (
  limited((s) => askKitPage(request, { loadAuth, fetchImpl, signal: s }), { signal, timeoutMs })
)

async function askKitPage({ theme, pageId, page, design, projectName, preview = false, kitEdits }, { loadAuth, fetchImpl, signal }) {
  try {
    let user = null
    try { user = (await loadAuth?.())?.auth?.currentUser || null } catch { user = null }
    const token = user ? await user.getIdToken() : null
    const doFetch = fetchImpl || globalThis.fetch
    const payload = JSON.stringify({ theme, pageId, projectName, ...(preview ? { preview: true, ...(page ? { page } : {}) } : {}), design: documentDesign(design), ...withKitEdits(kitEdits) })
    const ask = (idToken) => doFetch(EXPORT_DOCUMENT_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}) }, body: payload, signal,
    })
    let res = await ask(token)
    if (res.status === 401 && user) {
      const fresh = await user.getIdToken(true)
      if (!fresh) return fail('signed-out')
      res = await ask(fresh)
    }
    if (res.status === 401) return fail('signed-out')
    if (res.status === 413) return fail('too-large')
    if (res.status === 429) return fail('rate-limited', retryAfterSeconds(res.headers?.get?.('Retry-After')))
    if (!res.ok) {
      const body = await res.json().catch(() => null)
      const code = CODE_STATUS[body?.code]
      if (code) return fail(code)
      return fail(res.status === 403 ? 'pro-required' : res.status === 400 ? 'unknown' : 'build-failed')
    }
    const body = await res.json().catch(() => null)
    if (body?.ok === true && body.theme === theme && body.pageId === pageId && isPrintSafe(body.html)) {
      return { status: 'ok', html: body.html, credit: body.credit === true }
    }
    return fail('build-failed')
  } catch {
    return fail('network')
  }
}

// What a print document must look like before it is written into a window: the CSP meta first in the head, no script element, no
// form element, no inline handler. The server guarantees this; the check keeps a stray or tampered 200 from ever reaching a window.
export function isPrintSafe(html) {
  if (typeof html !== 'string' || !html) return false
  const head = html.indexOf('<head>')
  if (head < 0 || head > 200) return false
  if (!html.startsWith('<meta http-equiv="Content-Security-Policy"', head + '<head>'.length)) return false
  return !/<script[\s>/]/i.test(html) && !/<form[\s>/]/i.test(html) && !/\son[a-z]+\s*=/i.test(html)
}

// ── The print window ───────────────────────────────────────────────────────
// The window is reserved inside the click (exportDocument.js reservePrintWindow). It gets a small shell page of our own, script-free,
// holding one full-viewport iframe whose srcdoc is the print document. The iframe is sandboxed with allow-same-origin (so this page
// can reach it to wait for its fonts and print it) and allow-modals (so print() may open the dialog), and never allow-scripts: the
// document cannot run script even if its CSP were stripped, and it cannot reach the opener. Nothing is loaded from a URL, so there is
// no same-origin blob to execute. print() is called from this page, on the iframe's window, after its fonts have loaded.

export const PRINT_FRAME_SANDBOX = 'allow-same-origin allow-modals'
const PRINT_SHELL = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title></title>'
  + '<style>html,body{margin:0;padding:0;overflow:hidden;background:#fff}iframe{display:block;margin:0;padding:0;border:0;width:100vw;height:100vh;background:#fff}</style>'
  + '</head><body></body></html>'

/** Writes a print document into a sandboxed iframe in a reserved window and prints it. Returns false when there is no usable window. */
export function printInWindow(win, html, { title = '' } = {}) {
  try {
    if (!win || win.closed || !isPrintSafe(html)) return false
    const doc = win.document
    doc.open()
    doc.write(PRINT_SHELL)
    doc.close()
    // The outer document's title is the one the print dialog offers as the file name.
    if (title && /^[a-z0-9-]+$/.test(title)) doc.title = title
    const frame = doc.createElement('iframe')
    frame.setAttribute('sandbox', PRINT_FRAME_SANDBOX)
    frame.setAttribute('title', 'Print preview')
    let printed = false
    frame.addEventListener('load', () => {
      const inner = frame.contentWindow
      const go = () => {
        if (printed) return
        printed = true
        try { inner.focus(); inner.print() } catch { /* the window was closed */ }
      }
      const ready = inner?.document?.fonts?.ready
      if (ready && typeof ready.then === 'function') ready.then(() => setTimeout(go, 200), () => setTimeout(go, 200))
      else setTimeout(go, 400)
    })
    frame.srcdoc = html
    doc.body.appendChild(frame)
    return true
  } catch {
    return false
  }
}
