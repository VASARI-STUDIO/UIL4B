import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useSubscription } from '../../contexts/SubscriptionContext'
import { useProModal } from '../../contexts/ProModalContext'
import { usePrices } from '../../hooks/usePrices'
import useKitPageExport, { KIT_PAGE_PNG } from '../../hooks/useKitPageExport'
import useAfter from '../../hooks/useAfter'
import useToolSheet from '../../hooks/useToolSheet'
import useModalDialog from '../../hooks/useModalDialog'
import useMediaQuery from '../../hooks/useMediaQuery'
import useLargeText from '../../hooks/useLargeText'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import DrawnFrame from './DrawnFrame'
import { loadAuthSdk } from '../../utils/firebaseAccess'
import { requestKitPage } from '../../utils/exportThemeRequest'
import { documentDesign } from '../../utils/exportDocument'
import { detectCurrency } from '../../utils/currency'
import { PLAN_LADDER, formatMoney, livePlans, resolvePlanLadder } from '../../config/planLadder'
import { BOOK_FRAME_SANDBOX, KIT_MENU, samplePageUrl } from '../../config/exportKitMenu'
import { kitPageFor, kitPageIsStandIn } from '../../config/kitToolPages'
import { FREE_KIT } from '../../data/exportThemes'
import { PALETTE_CARD, drawPaletteCard } from '../../utils/paletteCard'
import { fileName } from '../../utils/exportFileName'
import { saveBlobAs } from '../../utils/saveBlobAs'
import { FAILED_LINE, KIT_PAGE_CONTRAST_LINE, LIMIT_LINE, SLOW_AFTER_MS, SLOW_LINE } from '../../utils/exportRefusal'
import '../../styles/pages/kit-page-sheet.css'

// A tool's PNG: the page of the kit the person picks, in their own colours or type. The page itself is the large part of the screen (the same
// HTML as the file, scaled, in a frame with no permissions), beside the looks as live pictures and one button that names what it gives. A Pro
// look without Pro shows its sample page, what Pro adds under it, and the price beside one trial button with the free look next to it. Palette
// has one more free look, the palette card (utils/paletteCard.js). Imported statically by each tool, so a click never waits on a lazy chunk.
//
//   {open && <KitPageSheet tool="palette" design={design} projectName={name} onClose={() => setOpen(false)} />}
//
// tool          a key of KIT_TOOL_PAGES ('palette', 'tints', 'semantic', ...)
// design        the project design the tool is showing (palette, fonts, type scale), as the book export takes it
// projectName   the brand name for the page and the file name, or ''
// swatches      a few of the tool's own colours, shown beside "In your colours"; the palette or the tints when left out

const PAGE = Object.freeze({ width: 1280, height: 720 })
const LOOKS = KIT_MENU.map((k) => ({ id: k.id, name: k.name, kit: k }))
const TOOL_TITLE = Object.freeze({ palette: 'colour page', tints: 'tints page', semantic: 'colour roles page', 'type-scale': 'type scale page', 'font-pair': 'type page' })
// A page that is not the tool's usual one is named for what it draws.
const PAGE_TITLE = Object.freeze({ 'status-colours': 'status colours page', 'tint-steps': 'tints page' })
const CARD = 'palette-card'
const CARD_NAME = 'Palette card'
const PNG_SIZE = `PNG, ${KIT_PAGE_PNG.width} × ${KIT_PAGE_PNG.height}`
const CARD_SIZE = `PNG, ${PALETTE_CARD.width} × ${PALETTE_CARD.height}`
const WHAT_IS_OPEN = Object.freeze({ palette: 'the palette', tints: 'the tints', semantic: 'the colours' })
// Too short for the fixed layout: the whole sheet scrolls as one column instead.
const SHORT = '(max-height: 539px), (min-width: 1024px) and (max-height: 599px)'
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
        <DrawnFrame title={title} sandbox={BOOK_FRAME_SANDBOX} doc={srcDoc} style={{ width: w, height: h, transform: `scale(${scale})` }} />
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

/** The palette card, drawn once per palette. `url` is a sharp copy for the screen; the file is drawn at its own size when it is asked for. */
function usePaletteCard({ colours, credit, on }) {
  const [card, setCard] = useState({ url: '', failed: false })
  const [attempt, setAttempt] = useState(0)
  const key = colours.join()
  useEffect(() => {
    if (!on || !key) return undefined
    let live = true
    let url = ''
    drawPaletteCard(key.split(','), { credit, scale: 2 }).catch(() => null).then((blob) => {
      if (!live) return
      if (blob) url = URL.createObjectURL(blob)
      setCard({ url, failed: !blob })
    })
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [key, credit, on, attempt])
  return { ...card, retry: () => { setCard({ url: '', failed: false }); setAttempt((n) => n + 1) } }
}

const Icon = ({ d, size = 16 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
const CLOSE = 'M6 6l12 12M18 6L6 18'
const EXPAND = 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7'
const Lock = () => <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 10V8a5 5 0 0 1 10 0v2h1v10H6V10zm2 0h6V8a3 3 0 0 0-6 0z" /></svg>

/** The page as tall as a phone's screen, moved sideways to read it. Escape, Back and Close leave only this view. */
function BiggerPage({ name, onClose, children }) {
  const ref = useModalDialog(onClose)
  return (
    <div ref={ref} className="kps-big" role="dialog" aria-modal="true" aria-label={`${name}, bigger`} tabIndex={-1}>
      <div className="kps-bar">
        <h3 className="kps-name">{name}</h3>
        <p className="kps-cap">Swipe to see it all</p>
        <button type="button" className="kps-see" onClick={onClose}>Close</button>
      </div>
      <div className="kps-big-scroll" tabIndex={0} role="group" aria-label={`${name} page`}><div className="kps-big-page">{children}</div></div>
    </div>
  )
}

export default function KitPageSheet({ tool, design, projectName = '', swatches, onClose }) {
  const titleId = useId()
  const sheetRef = useRef(null)
  const probeRef = useRef(null)
  const { user } = useAuth() || {}
  const { isPro } = useSubscription() || {}
  const { openProModal } = useProModal()
  const { prices } = usePrices()
  const exporter = useKitPageExport()
  const [look, setLook] = useState(FREE_KIT)
  const [bigger, setBigger] = useState(false)
  const { pages, failed, retry } = useLookPages({ tool, design, projectName, isPro })
  const large = useLargeText(probeRef)
  const short = useMediaQuery(SHORT)

  useToolSheet(true, onClose, { ref: sheetRef })
  useCloseOnBack(true, onClose)
  // The page's messages wait behind the sheet (kit-page-sheet.css); their clock waits too.
  useEffect(() => {
    const cover = (on) => window.dispatchEvent(new CustomEvent('uil4b:toast-cover', { detail: { on } }))
    cover(true)
    return () => cover(false)
  }, [])

  const colours = design?.palette?.colors || []
  const hasCard = tool === 'palette' && colours.length > 0
  const card = usePaletteCard({ colours, credit: !isPro, on: hasCard })
  const [cardError, setCardError] = useState('')
  const [cardBusy, setCardBusy] = useState(false)
  const isCard = look === CARD

  // The card belongs to no kit; its page facts are never read.
  const kit = LOOKS.find((k) => k.id === look) || LOOKS.find((k) => k.id === FREE_KIT)
  const name = isCard ? CARD_NAME : kit.name
  const pageId = kitPageFor(tool, kit.id)
  const allowed = isCard || look === FREE_KIT || !!isPro
  const standIn = !isCard && kitPageIsStandIn(tool, look)
  const pageName = kit.kit.own.names[pageId] || ''
  const pageTitle = PAGE_TITLE[pageId] || TOOL_TITLE[tool] || 'page'
  const sample = allowed ? null : samplePageOf(kit.kit, tool)
  const shown = isCard ? card.url : pages[look] || ''
  const shownFailed = isCard ? card.failed : !pages[look] && failed[look]
  const loading = allowed && !shown && !shownFailed

  // A different look is a different request: a download or its refusal for the previous look no longer applies.
  const { reset } = exporter
  const pick = (id) => { if (id !== look) { reset(); setCardError(''); setLook(id) } }

  // The offer, from the live prices. Without one, the days alone are promised.
  const offer = useMemo(() => {
    const plan = livePlans(resolvePlanLadder({ prices, currency: detectCurrency() })).find((p) => p.trialDays > 0)
    const days = (plan || PLAN_LADDER.find((p) => p.trialDays > 0))?.trialDays || 0
    if (!plan) return { days }
    const money = (n) => formatMoney(n, plan.currency, { qualify: true })
    const first = new Date()
    first.setDate(first.getDate() + plan.trialDays)
    return {
      days,
      month: money(plan.perMonth),
      billed: plan.months === 12 ? ', billed yearly' : '',
      terms: `${money(0)} today, then ${money(plan.total)} ${plan.months === 12 ? 'a year' : plan.months === 1 ? 'a month' : `every ${plan.months} months`} from ${first.toLocaleDateString('en-AU', { day: 'numeric', month: 'long' })}.`,
    }
  }, [prices])

  const openPro = useCallback(() => {
    openProModal({ ...KIT_PAGE_PRO, gate: KIT_PAGE_PRO.gate })
  }, [openProModal])

  const saveCard = async () => {
    if (cardBusy) return
    setCardBusy(true)
    setCardError('')
    const blob = await drawPaletteCard(colours, { credit: !isPro }).catch(() => null)
    setCardBusy(false)
    if (!blob) { setCardError(FAILED_LINE); return }
    const file = fileName(projectName, 'palette', 'png')
    saveBlobAs(blob, file, { tool: 'palette' })
    toast(`Saved ${file}`)
    onClose()
  }
  const download = async () => {
    if (isCard) { saveCard(); return }
    if (waiting) return
    const out = await exporter.run({ theme: look, pageId, design, projectName })
    if (out.status === 'done') {
      toast(`Saved ${out.file}`)
      onClose()
    } else if (out.status === 'pro-required') openPro()
  }

  const busy = isCard ? cardBusy : exporter.busy
  // The server's wait is for its pages; the card is drawn here, so it never waits.
  const retryIn = isCard ? 0 : exporter.retryIn
  // Said by the button, not `disabled`: a disabled button drops keyboard focus to the page behind the sheet.
  const waiting = busy || retryIn > 0
  const slow = useAfter(busy, SLOW_AFTER_MS)
  const error = isCard ? cardError : exporter.error || (retryIn > 0 ? LIMIT_LINE : '')
  const told = error && !(shownFailed === 'contrast' && error === KIT_PAGE_CONTRAST_LINE)

  // "Try again" goes away once the page arrives. Focus moves to the picked look, not to the page behind, and the download's
  // failure line goes with the failure it belonged to.
  const retried = useRef(false)
  const { clearError } = exporter
  const retryPreview = () => { retried.current = true; if (isCard) card.retry(); else retry() }
  useEffect(() => {
    if (!retried.current || !shown) return
    retried.current = false
    clearError()
    const sheet = sheetRef.current
    if (!sheet?.contains(document.activeElement) || document.activeElement === sheet) sheet?.querySelector('input[type="radio"]:checked')?.focus({ preventScroll: true })
  }, [shown, clearError])

  const page = isCard
    ? <div className="kps-page" data-loading={loading || undefined}>{loading && <span className="kps-drawing">Drawing the card…</span>}{card.url && <img src={card.url} alt={`Palette card: ${colours.join(', ')}`} />}</div>
    : <ScaledPage loading={loading} label html={allowed ? shown : ''} sample={sample ? sample.url : ''} title={`${kit.name} page${allowed ? ', your brand' : ', sample'}`} />
  const looks = [LOOKS.find((k) => k.id === FREE_KIT), ...(hasCard ? [{ id: CARD, name: CARD_NAME }] : []), ...LOOKS.filter((k) => k.id !== FREE_KIT)]
  const lead = swatches || (tool === 'tints' && Array.isArray(design?.tints?.scale) ? [2, 5, 9].map((i) => design.tints.scale[i]) : colours)
  const dots = lead.filter((c) => typeof c === 'string').slice(0, 4)

  return createPortal(
    <div className="kps-layer">
      <div className="kps-scrim tl-sheet-scrim" aria-hidden="true" />
      <div ref={sheetRef} className="kps-sheet" data-flow={large || short ? '' : undefined} data-large={large || undefined} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <span className="kps-probe" ref={probeRef} aria-hidden="true">Aa</span>
        <header className="kps-head">
          <h2 id={titleId} className="kps-title">{standIn && pageName ? <>Download “{pageName}” page</> : <>Download {pageTitle}</>}</h2>
          <button type="button" className="kps-close" aria-label="Close" onClick={onClose}><Icon d={CLOSE} /></button>
        </header>

        <section className="kps-stage" aria-label="Preview">
          <div className="kps-bar">
            <h3 className="kps-name">{name}</h3>
            {!allowed && <span className="kps-pro">Pro</span>}
            <p className="kps-cap">{isCard ? CARD_SIZE : allowed ? PNG_SIZE : sample.exact ? 'Sample, in our brand' : `Sample page from ${kit.name}`}</p>
            {!shownFailed && !loading && <button type="button" className="kps-see kps-phone" onClick={() => setBigger(true)}><Icon d={EXPAND} size={14} />Bigger</button>}
          </div>
          <div className={`kps-mid${allowed ? '' : ' has-gives'}`}>
            <figure key={look} className={`kps-preview${isCard ? ' is-card' : ''}`} aria-busy={loading ? 'true' : undefined}>
              {page}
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
            </figure>
            {!allowed && (
              <ul className="kps-gives">
                <li>
                  <strong>{dots.length > 0 && <span className="kps-dots" aria-hidden="true">{dots.map((c, i) => <i key={i} style={{ background: c }} />)}</span>}<span className="kps-desk">In your colours and type</span><span className="kps-phone">Pro draws it in your colours and type</span></strong>
                  <p>From {WHAT_IS_OPEN[tool] || 'the design'} you have open.</p>
                </li>
                <li><strong>No “Made with UI L4B” line</strong><p>Yours to send to a client.</p></li>
                <li><strong>All three Pro looks</strong><p>Foundry, Fieldwork and Daybook.</p></li>
              </ul>
            )}
          </div>
        </section>

        <fieldset className="kps-looks">
          <legend className="sr-only">Look</legend>
          <div className="kps-grid">
            {looks.map(({ id, name: label, kit: kit0 }) => {
              const own = id === CARD || id === FREE_KIT || isPro
              const free = id === CARD || id === FREE_KIT
              return (
                <label key={id} className={`kps-look${id === LOOKS.find((k) => k.id !== FREE_KIT).id && !isPro ? ' starts-pro' : ''}`}>
                  <input type="radio" name={`${titleId}-look`} value={id} checked={look === id} onChange={() => pick(id)} aria-label={isPro ? label : `${label}, ${free ? 'free' : 'Pro'}`} />
                  <span className="kps-ring"><span className="kps-thumb">
                    {id === CARD
                      ? <span className="kps-page kps-stripes">{colours.map((c, i) => <i key={i} style={{ background: c }} />)}</span>
                      : <ScaledPage loading={own && !pages[id] && !failed[id]} html={own ? pages[id] || '' : ''} sample={own ? '' : samplePageOf(kit0, tool).url} title={`${label} thumbnail`} />}
                  </span></span>
                  <span className="kps-look-text">
                    <span className="kps-look-name">{id === CARD ? <><span className="kps-desk">{label}</span><span className="kps-phone">Card</span></> : label}</span>
                    <span className="kps-look-note">{id === CARD ? 'Colours and codes' : own ? 'In your colours' : 'Sample, in our brand'}</span>
                  </span>
                  {!isPro && <span className={`kps-tag ${free ? 'is-free' : 'is-pro'}`}>{free ? 'Free' : <><Lock /><span>Pro</span></>}</span>}
                </label>
              )
            })}
          </div>
        </fieldset>

        <footer className="kps-foot">
          {standIn && <p className="kps-note">{kit.name} has no {TOOL_TITLE[tool]?.replace(/ page$/, '')} page, so this is its “{pageName}” page.</p>}
          {/* Beside the button that failed, so a short screen never scrolls it out of sight. */}
          {told && <p className="kps-error" role="alert">{error === FAILED_LINE ? `${error} Try again.` : error}</p>}
          {slow && <p className="kps-note" role="status">{SLOW_LINE}</p>}
          {allowed ? (
            <>
              {!isPro && !told && !slow && <p className="kps-note">{`Free${user ? '' : ', no account needed'}. Has a small UI\u00a0L4B credit.`}</p>}
              <button type="button" className="kps-btn kps-btn--primary" onClick={download} aria-disabled={waiting || undefined} aria-busy={busy || undefined}>
                {busy ? 'Making the PNG…' : retryIn > 0 ? `Try again in ${retryIn}s` : 'Download PNG'}
              </button>
            </>
          ) : (
            <>
              <p className="kps-price"><strong>{offer.month || 'Pro'}</strong>{offer.month && <span>a month{offer.billed}</span>}<Link to="/plans">All plans</Link></p>
              <p className="kps-terms" role="status"><span>{offer.terms || `${offer.days} days free, then a paid plan.`}</span> <span>Cancel any time.</span></p>
              <div className="kps-two">
                <button type="button" className="kps-btn kps-btn--primary" onClick={openPro}>Start {offer.days}-day free trial</button>
                <button type="button" className="kps-btn kps-btn--quiet" onClick={() => pick(FREE_KIT)}>Use Toolbook, free</button>
              </div>
            </>
          )}
        </footer>
        {bigger && <BiggerPage name={name} onClose={() => setBigger(false)}>{page}</BiggerPage>}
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
