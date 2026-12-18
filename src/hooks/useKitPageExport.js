import { useCallback, useEffect, useRef, useState } from 'react'
import { loadAuthSdk } from '../utils/firebaseAccess'
import { requestKitPage } from '../utils/exportThemeRequest'
import { refusalOf, FAILED_LINE, KIT_PAGE_CONTRAST_LINE } from '../utils/exportRefusal'

// A tool's PNG: one page of the chosen guideline kit, drawn by the server (the same code as the kit's book, one page, no folio) and turned
// into one 2x PNG here (1280 x 720 drawn at 2x is 2560 x 1440), as the PNG-pages zip does.
//
//   const { run, busy, error, done, retryIn, reset } = useKitPageExport()
//   const out = await run({ theme, pageId, design, projectName, label, kitName })
//     out: { status: 'done', file } | { status: 'pro-required' } | { status: 'signed-out' } | { status: 'failed' } | { status: 'busy' } | { status: 'aborted' }
//
// busy       a PNG is being made
// error      the failure line, fixed copy (exportThemeRequest.js ERROR_LINES), never the server's words
// done       null, or { file } after a download
// retryIn    whole seconds left of a 429's Retry-After, 0 when there is no wait
// reset()    aborts a request in flight and clears busy, error, done and retryIn (the sheet calls it when the look changes); closing the sheet aborts too.
//            An aborted request still counts against the server's limiter: the server counts a request when it arrives, before it draws.
// A 403 (a Pro look on a plan without Pro) is returned as 'pro-required' for the sheet to answer; it is never a quiet fallback to another kit.

export const KIT_PAGE_PNG = Object.freeze({ width: 2560, height: 1440 })
const NOT_DRAWN = 'The page couldn’t be drawn as an image. Try again, or use another browser.'

const slug = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)

/** `<brand-or-tool>-<page>-<kit>.png`, letters, digits and hyphens only. */
export function kitPageFileName({ projectName, label, pageId, theme }) {
  const kit = String(theme || '').replace(/^\d+-/, '')
  return `${[slug(projectName) || slug(label) || 'uil4b', slug(pageId), slug(kit)].filter(Boolean).join('-')}.png`
}

const save = (blob, filename) => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoked on the next tick: revoking at once races the download in Safari and saves an empty file.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return filename
}

export default function useKitPageExport() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)
  const [retryIn, setRetryIn] = useState(0)
  const mounted = useRef(true)
  const running = useRef(false)
  const control = useRef(null)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; control.current?.abort() } }, [])

  // The wait a 429 asked for, counted down once a second.
  useEffect(() => {
    if (retryIn <= 0) return undefined
    const id = setTimeout(() => setRetryIn((n) => Math.max(0, n - 1)), 1000)
    return () => clearTimeout(id)
  }, [retryIn])

  const reset = useCallback(() => {
    control.current?.abort()
    control.current = null
    running.current = false
    setBusy(false); setError(''); setDone(null); setRetryIn(0)
  }, [])

  const run = useCallback(async ({ theme, pageId, design, projectName, label }) => {
    if (running.current) return { status: 'busy' }
    running.current = true
    const ctl = new AbortController()
    control.current = ctl
    const gone = () => !mounted.current || ctl.signal.aborted
    setBusy(true); setError(''); setDone(null); setRetryIn(0)
    const stop = (line) => { if (mounted.current) setError(line) }
    try {
      const answer = await requestKitPage({ theme, pageId, design, projectName }, { loadAuth: loadAuthSdk, signal: ctl.signal })
      if (gone()) return { status: 'aborted' }
      if (answer.status !== 'ok') {
        const refusal = refusalOf(answer, theme)
        if (answer.retryAfter) setRetryIn(answer.retryAfter)
        stop(answer.code === 'low-contrast' ? KIT_PAGE_CONTRAST_LINE : refusal.line)
        return { status: refusal.proRequired ? 'pro-required' : answer.code === 'signed-out' ? 'signed-out' : 'failed' }
      }
      let png
      try {
        const { renderPagePngs } = await import('../utils/pagesRaster')
        const pngs = await renderPagePngs(answer.html, { scale: 2 })
        png = pngs[0]?.blob
      } catch (e) {
        if (gone()) return { status: 'aborted' }
        stop(e?.name === 'PagesRasterError' ? NOT_DRAWN : FAILED_LINE)
        return { status: 'failed' }
      }
      if (!png) { stop(FAILED_LINE); return { status: 'failed' } }
      if (gone()) return { status: 'aborted' }
      const file = save(png, kitPageFileName({ projectName, label, pageId, theme }))
      setDone({ file })
      return { status: 'done', file }
    } finally {
      // A reset (or a newer run) has already taken over: only the run that is still current clears the flags.
      if (control.current === ctl) {
        control.current = null
        running.current = false
        if (mounted.current) setBusy(false)
      }
    }
  }, [])

  return { run, busy, error, done, retryIn, reset }
}
