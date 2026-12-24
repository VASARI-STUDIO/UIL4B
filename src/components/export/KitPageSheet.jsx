import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useSubscription } from '../../contexts/SubscriptionContext'
import { useProModal } from '../../contexts/ProModalContext'
import { usePrices } from '../../hooks/usePrices'
import useKitPageExport, { KIT_PAGE_PNG } from '../../hooks/useKitPageExport'
import useAfter from '../../hooks/useAfter'
import useToolSheet from '../../hooks/useToolSheet'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import { loadAuthSdk } from '../../utils/firebaseAccess'
import { requestKitPage } from '../../utils/exportThemeRequest'
import { documentDesign } from '../../utils/exportDocument'
import { detectCurrency } from '../../utils/currency'
import { formatMoney, livePlans, resolvePlanLadder } from '../../config/planLadder'
import { BOOK_FRAME_SANDBOX, KIT_MENU, samplePageUrl } from '../../config/exportKitMenu'
import { kitPageFor, kitPageIsStandIn } from '../../config/kitToolPages'
import { FREE_KIT } from '../../data/exportThemes'
import { FAILED_LINE, KIT_PAGE_CONTRAST_LINE, LIMIT_LINE, SLOW_AFTER_MS, SLOW_LINE } from '../../utils/exportRefusal'
import '../../styles/pages/kit-page-sheet.css'

// A tool's PNG: the page of the kit the person picks, in their own colours or type. The sheet, top to bottom: the page itself (the same
// HTML as the file, scaled, in a frame with no permissions), the four looks as live thumbnails, one line about Pro when a Pro look is
// picked, and a bar that names what the button gives. Imported statically by each tool, so a click never waits on a lazy chunk.
//
//   {open && <KitPageSheet tool="palette" design={design} projectName={name} onClose={() => setOpen(false)} />}
//
// tool          a key of KIT_TOOL_PAGES ('palette', 'tints', 'semantic', ...)
// design        the project design the tool is showing (palette, fonts, type scale), as the book export takes it
// projectName   the brand name for the page and the file name, or ''

const PAGE = Object.freeze({ width: 1280, height: 720 })
const LOOKS = KIT_MENU.map((k) => ({ id: k.id, name: k.name, kit: k }))
const TOOL_TITLE = Object.freeze({ palette: 'colour page', tints: 'tints page', semantic: 'colour roles page', 'type-scale': 'type scale page', 'font-pair': 'type page' })
// A page that is not the tool's usual one is named for what it draws.
const PAGE_TITLE = Object.freeze({ 'status-colours': 'status colours page', 'tint-steps': 'tints page' })
// What the Pro offer says when a Pro look is asked for as a PNG.
export const KIT_PAGE_PRO = Object.freeze({
  gate: 'kit-page-png',
  eyebrow: 'Pro looks',
  title: 'Download it in every look',
  subtitle: 'Foundry, Fieldwork and Daybook, in your own colours and type, without the UI L4B mark.',
})

// The preview carries its own ground, so the document margin and page shadow of the print layout are taken off.
const FIT_CSS = '<style>:root{forced-color-adjust:none}html,body{margin:0!important;padding:0!important;background:transparent!important;overflow:hidden!important}section.pg{margin:0!important;box-shadow:none!important}</style>'
const fitted = (html) => (html.includes('</head>') ? html.replace('</head>', `${FIT_CSS}</head>`) : FIT_CSS + html)

const toast = (message, type = 'success') => window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message, type } }))

/** The page, scaled to its box: a frame of the real size, shrunk by transform. No permissions, never allow-same-origin. */
export function ScaledPage({ html, sample, title, loading = false, label = false, size: { w, h } = { w: PAGE.width, h: PAGE.height } }) {
  const box = useRef(null)
  const [scale, setScale] = useState(0)
  useEffect(() => {
    const el = box.current
    if (!el) return undefined
    const measure = () => setScale(el.clientWidth / w)
    measure()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [w])
  const srcDoc = useMemo(() => (html ? fitted(html) : ''), [html])
  return (
    <div ref={box} className="kps-page" data-loading={loading || undefined}>
      {loading && label && <span className="kps-drawing">Drawing the page…</span>}
      {sample && <img src={sample} alt="" decoding="async" />}
      {!sample && srcDoc && scale > 0 && (
        <iframe
          title={title}
          sandbox={BOOK_FRAME_SANDBOX}
          srcDoc={srcDoc}
          tabIndex={-1}
          style={{ width: w, height: h, transform: `scale(${scale})` }}
        />
      )}
    </div>
  )
}

/** One draw of every look's page, drawn once per design. A look keeps its own previous page until its replacement arrives; no look ever shows another's. */
function useLookPages({ tool, design, projectName, isPro }) {
  const [pages, setPages] = useState({})
  const [failed, setFailed] = useState({})
  const [attempt, setAttempt] = useState(0)
  const key = useMemo(() => JSON.stringify(documentDesign(design)), [design])
  useEffect(() => {
    let live = true
    const ctl = new AbortController()
    LOOKS.forEach(({ id }) => {
      // A Pro look without Pro is never asked for: the server refuses it, and the sheet shows the premade sample page.
      if (id !== FREE_KIT && !isPro) return
      const pageId = kitPageFor(tool, id)
      requestKitPage({ theme: id, pageId, design: JSON.parse(key), projectName, preview: true }, { loadAuth: loadAuthSdk, signal: ctl.signal }).then((answer) => {
        if (!live) return
        if (answer.status === 'ok') { setPages((p) => ({ ...p, [id]: answer.html })); setFailed((f) => ({ ...f, [id]: false })) }
        else setFailed((f) => ({ ...f, [id]: answer.code === 'low-contrast' ? 'contrast' : true }))
      })
    })
    return () => { live = false; ctl.abort() }
  }, [tool, key, projectName, attempt, isPro])
  return { pages, failed, retry: () => setAttempt((n) => n + 1) }
}

export default function KitPageSheet({ tool, design, projectName = '', onClose }) {
  const titleId = useId()
  const sheetRef = useRef(null)
  const { user } = useAuth() || {}
  const { isPro } = useSubscription() || {}
  const { openProModal } = useProModal()
  const { prices } = usePrices()
  const exporter = useKitPageExport()
  const [look, setLook] = useState(FREE_KIT)
  const { pages, failed, retry } = useLookPages({ tool, design, projectName, isPro })
  const shown = pages[look] || ''

  useToolSheet(true, onClose, { ref: sheetRef })
  useCloseOnBack(true, onClose)
  // The page's messages wait behind the sheet (kit-page-sheet.css); their clock waits too.
  useEffect(() => {
    const cover = (on) => window.dispatchEvent(new CustomEvent('uil4b:toast-cover', { detail: { on } }))
    cover(true)
    return () => cover(false)
  }, [])

  const kit = LOOKS.find((k) => k.id === look)
  const pageId = kitPageFor(tool, look)
  const allowed = look === FREE_KIT || !!isPro
  const standIn = kitPageIsStandIn(tool, look)
  const pageName = kit.kit.own.names[pageId] || ''
  const pageTitle = PAGE_TITLE[pageId] || TOOL_TITLE[tool] || 'page'
  const sample = allowed ? null : samplePageOf(kit.kit, tool)

  // A different look is a different request: a download or its refusal for the previous look no longer applies.
  const { reset } = exporter
  const pick = (id) => { if (id !== look) { reset(); setLook(id) } }
  const credit = !isPro

  const trial = useMemo(() => {
    const plan = livePlans(resolvePlanLadder({ prices, currency: detectCurrency() })).find((p) => p.trialDays > 0)
    if (!plan) return null
    const every = plan.months === 12 ? 'a year' : plan.months === 1 ? 'a month' : `every ${plan.months} months`
    return `${plan.trialDays} days free, then ${formatMoney(plan.total, plan.currency, { qualify: true })} ${every}`
  }, [prices])

  const openPro = useCallback(() => {
    openProModal({ ...KIT_PAGE_PRO, gate: KIT_PAGE_PRO.gate })
  }, [openProModal])

  const download = async () => {
    if (waiting) return
    const out = await exporter.run({ theme: look, pageId, design, projectName })
    if (out.status === 'done') {
      toast(`Saved ${out.file}`)
      onClose()
    } else if (out.status === 'pro-required') openPro()
  }

  const { busy, retryIn } = exporter
  // Said by the button, not `disabled`: a disabled button drops keyboard focus to the page behind the sheet.
  const waiting = busy || retryIn > 0
  const slow = useAfter(busy, SLOW_AFTER_MS)
  const error = exporter.error || (retryIn > 0 ? LIMIT_LINE : '')
  const primary = !allowed
    ? <button type="button" className="kps-btn kps-btn--primary" onClick={openPro}>Start the 7-day free trial</button>
    : (
      <button type="button" className="kps-btn kps-btn--primary" onClick={download} aria-disabled={waiting || undefined} aria-busy={busy || undefined}>
        {busy ? 'Making the PNG…' : retryIn > 0 ? `Try again in ${retryIn}s` : 'Download PNG'}
      </button>
    )
  const shownFailed = !pages[look] && failed[look]

  // "Try again" goes away once the page arrives. Focus moves to the picked look, not to the page behind, and the download's
  // failure line goes with the failure it belonged to.
  const retried = useRef(false)
  const { clearError } = exporter
  const retryPreview = () => { retried.current = true; retry() }
  useEffect(() => {
    if (!retried.current || !shown) return
    retried.current = false
    clearError()
    const sheet = sheetRef.current
    if (!sheet?.contains(document.activeElement) || document.activeElement === sheet) sheet?.querySelector('input[type="radio"]:checked')?.focus({ preventScroll: true })
  }, [shown, clearError])

  return createPortal(
    <div className="kps-layer">
      <div className="kps-scrim tl-sheet-scrim" aria-hidden="true" />
      <div ref={sheetRef} className="kps-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <header className="kps-head">
          <h2 id={titleId} className="kps-title">{standIn && pageName ? <>Download “{pageName}” page</> : <>Download {pageTitle}</>}</h2>
          <button type="button" className="kps-close" aria-label="Close" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>

        <div className="kps-body">
          <figure className="kps-preview" aria-busy={allowed && !shown && !shownFailed ? 'true' : undefined}>
            <ScaledPage loading={allowed && !shown && !shownFailed} label html={allowed ? shown : ''} sample={sample ? sample.url : ''} title={`${kit.name} page${allowed ? ", your brand" : ", sample"}`} />
            {shownFailed && (
              <div className="kps-fail" role="status">
                {shownFailed === 'contrast' ? <p>{KIT_PAGE_CONTRAST_LINE}</p> : (
                  <>
                    <p>The preview didn’t load.</p>
                    <button type="button" className="kps-btn kps-btn--quiet" onClick={retryPreview}>Try again</button>
                  </>
                )}
              </div>
            )}
            <figcaption className="kps-cap">
              {allowed ? <>{kit.name} · PNG · {KIT_PAGE_PNG.width} × {KIT_PAGE_PNG.height}{credit ? ' · With the UI L4B mark' : ''}</> : sample.exact ? <>{kit.name} · Sample: UI L4B</> : <>Sample page from {kit.name}</>}
            </figcaption>
          </figure>

          <fieldset className="kps-looks">
            <legend className="kps-label">Look</legend>
            <div className="kps-grid">
              {LOOKS.map(({ id, name, kit: kit0 }) => (
                <label key={id} className="kps-look">
                  <input type="radio" name={`${titleId}-look`} value={id} checked={look === id} onChange={() => pick(id)} />
                  <span className="kps-thumb"><ScaledPage loading={(id === FREE_KIT || isPro) && !pages[id] && !failed[id]} html={id === FREE_KIT || isPro ? pages[id] || '' : ''} sample={id === FREE_KIT || isPro ? '' : samplePageOf(kit0, tool).url} title={`${name} thumbnail`} /></span>
                  <span className="kps-look-name">{name}</span>
                  {!isPro && <span className={`kps-tag ${id === FREE_KIT ? 'is-free' : 'is-pro'}`}>{id === FREE_KIT ? 'Free' : 'Pro'}</span>}
                </label>
              ))}
            </div>
          </fieldset>

          {standIn && <p className="kps-note">{kit.name} has no {TOOL_TITLE[tool]?.replace(/ page$/, '')} page, so this is its “{pageName}” page.</p>}

          <p className="kps-label kps-file">File: PNG</p>

          {!allowed && (
            <p className="kps-pro" role="status">
              This is a sample page. Pro draws {kit.name} in your own colours and type, without the UI L4B mark.{trial ? ` ${trial}.` : ' Start with a 7-day free trial.'}
            </p>
          )}
          {!user && allowed && <p className="kps-note">No account needed for the Toolbook PNG.</p>}
        </div>

        <footer className="kps-bar">
          {/* Beside the button that failed, so a short screen never scrolls it out of sight. */}
          {error && !(shownFailed === 'contrast' && error === KIT_PAGE_CONTRAST_LINE) && <p className="kps-error" role="alert">{error === FAILED_LINE ? `${error} Try again.` : error}</p>}
          {slow && <p className="kps-note kps-slow" role="status">{SLOW_LINE}</p>}
          {primary}
          {!allowed && <button type="button" className="kps-btn kps-btn--quiet" onClick={() => pick(FREE_KIT)}>Use Toolbook PNG</button>}
        </footer>
      </div>
    </div>,
    document.body,
  )
}

/** The kit's premade page for this tool's section (a sample brand), matched by the page's name in the kit's own sample book. */
function samplePageOf(kit, tool) {
  const n = kit.sample.names.indexOf(kit.own.names[kitPageFor(tool, kit.id)]) + 1
  // No page of that name in the sample book: the book's first page stands in, and `exact` is false so the caption says so.
  return { url: samplePageUrl(kit, '16x9', n > 0 ? n : 1), exact: n > 0 }
}
