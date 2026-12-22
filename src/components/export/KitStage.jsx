import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { wallLayout } from '../../utils/exportWall'
import { BOOK_FRAME_SANDBOX, KIT_SHAPES, SITE_FRAME_SANDBOX, bookFor, samplePageUrl, sampleSiteUrl } from '../../config/exportKitMenu'
import { bookWithLayout, dealPages, spreadOf, wallColumns } from './kitWall'

// The Export menu's dark stage: the page wall (one frame holds the whole book; real buttons lie over its pages), one page at a time,
// or the kit's website. Every plan sees the sample brand as ready-made pictures; "Your brand" is drawn by the server (useLivePage).

const Icon = ({ d, size = 16, sw = 2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
export const ICON = { x: 'M18 6 6 18M6 6l12 12', l: 'm15 6-6 6 6 6', r: 'm9 6 6 6-6 6' }

/** The size of an element's content box, kept up to date. */
function useBox(ref) {
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const read = () => setBox((b) => (b.w === el.clientWidth && b.h === el.clientHeight ? b : { w: el.clientWidth, h: el.clientHeight }))
    read()
    if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', read); return () => window.removeEventListener('resize', read) }
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return box
}

const Seg = ({ label, items, value, onPick, className = '' }) => (
  <div className={`xk-seg ${className}`} role="group" aria-label={label}>
    {items.map(([id, text, extra]) => (
      <button key={id} type="button" aria-pressed={id === value} onClick={() => onPick(id)} className={extra}>{text}</button>
    ))}
  </div>
)

export default function KitStage({ kit, own, canLive, signedIn, live, site, wantLive, shape, web, one, setOne, device, setDevice, setOwn, phone, wide, view, setView, offline, onClose, full }) {
  const svRef = useRef(null)
  const { w: width, h: height } = useBox(svRef)
  const a4 = shape === 'a4-portrait'
  const size = KIT_SHAPES[shape]

  // The live answers (the menu asks; only when the person sees their own brand and the plan may). A customer's book is as long as
  // what they have filled in, so the picks and names follow the ids the server sent; until then the sample book stands in.
  const liveOk = wantLive && live.status === 'ok' && Boolean(live.count)
  const drawing = wantLive && !web && (live.status === 'loading' || live.status === 'idle')
  const book = useMemo(() => (liveOk ? bookFor(kit, live.ids) : kit.sample), [kit, liveOk, live.ids])
  const count = liveOk ? live.count : book.names.length
  const names = book.names
  const nameOf = (n) => names[n - 1] || `Page ${n}`

  // Typing in Edit content can shorten the book while one of its last pages is open: step back to the last one.
  useEffect(() => { if (one && liveOk && one > count) setOne(count) }, [one, liveOk, count, setOne])

  const columns = wallColumns({ width, phone, a4 })
  const pairs = a4 && wide && !phone
  const spread = one ? spreadOf(one, count, { pairs }) : null

  const order = useMemo(() => dealPages(book, count, phone ? 2 : columns + 1), [book, count, phone, columns])

  const layout = useMemo(() => {
    if (!width || web) return { css: '', height: 0, boxes: [] }
    if (spread) {
      const p = spread.length
      const gap = 2
      const fit = Math.min(width - 48, Math.max(120, (height - 64) * (size.w / size.h) * p) + (p - 1) * gap)
      const w = Math.max(120, Math.floor(fit))
      return { ...wallLayout({ count, size, columns, width: w, one: p > 1 ? spread : spread[0], gap, pad: 0, peek: 0 }), frameW: w }
    }
    const pad = phone ? 16 : 24
    return { ...wallLayout({ count, size, columns, width, order, lead: book.lead, gap: phone ? 8 : 12, pad, peek: phone ? 0 : 0.42 }), frameW: width }
  }, [width, height, web, spread && spread.join(), count, size, columns, order, book, phone])

  const srcDoc = useMemo(() => (liveOk && layout.css ? bookWithLayout(live.html, layout.css) : ''), [liveOk, live.html, layout.css])

  // Phone opening: the lead and two more; "See all" shows the rest.
  const shown = phone && !one && view !== 'all' ? layout.boxes.slice(0, 3) : layout.boxes
  const frameH = phone && !one && view !== 'all' ? Math.max(0, ...shown.map((b) => b.y + b.h)) + 4 : layout.height

  // The arrow keys move between the pages of the wall; one tab stop.
  const [rove, setRove] = useState(0)
  const btns = useRef([])
  const onWallKey = (e) => {
    if (!/^(Arrow|Home|End)/.test(e.key)) return
    const list = shown
    const i = list.findIndex((b) => b.n === rove) < 0 ? 0 : list.findIndex((b) => b.n === rove)
    let to = null
    if (e.key === 'ArrowRight') to = list[i + 1]
    else if (e.key === 'ArrowLeft') to = list[i - 1]
    else if (e.key === 'Home') to = list[0]
    else if (e.key === 'End') to = list[list.length - 1]
    else {
      const cur = list[i]
      const down = e.key === 'ArrowDown'
      let best = 1e9
      list.forEach((b) => {
        const dy = down ? b.y - (cur.y + cur.h) : cur.y - (b.y + b.h)
        if (dy < 0 || b === cur) return
        const d = dy * 4 + Math.abs(b.x - cur.x)
        if (d < best) { best = d; to = b }
      })
    }
    e.preventDefault()
    if (to) { setRove(to.n); requestAnimationFrame(() => btns.current[to.n]?.focus()) }
  }

  // One page: the left and right arrows turn the page (the pair, on a wide A4 stage).
  useEffect(() => {
    if (!one) return undefined
    const key = (e) => {
      if (!/^Arrow(Left|Right)$/.test(e.key) || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) return
      e.preventDefault()
      const sp = spreadOf(one, count, { pairs })
      if (e.key === 'ArrowRight') { if (sp[sp.length - 1] < count) setOne(sp[sp.length - 1] + 1) } else if (sp[0] > 1) setOne(sp[0] - 1)
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [one, count, pairs, setOne])

  useEffect(() => { if (svRef.current) svRef.current.scrollTop = 0 }, [kit.id, own, shape, web, !!one, view])

  const stageNote = (() => {
    if (offline) return <><b>You’re offline.</b> You can still look through the pages.</>
    if (own && !canLive) return null
    if (own && canLive && !signedIn) return 'These are the sample pages. Log in to see your own brand here.'
    if (wantLive && !web && live.status === 'upgrade') return 'Your own brand on this kit is part of Pro. These are the sample pages.'
    if (wantLive && live.status === 'unavailable') return 'Your pages didn’t draw just now. These are the sample pages.'
    if (drawing) return 'Drawing your pages…'
    return null
  })()

  const sampleFallback = !(liveOk || drawing) || !own || !canLive
  const label = `${kit.name}, ${count} pages`

  // ── what the stage shows
  let body
  if (web) {
    const own1 = own && canLive && signedIn
    const doc = own1 && site.status === 'ok' ? site.html : ''
    const waiting = own1 && !doc && (site.status === 'loading' || site.status === 'idle')
    body = <WebFrame kit={kit} doc={doc} waiting={waiting} device={phone ? 'desk' : device} phone={phone} box={{ w: width, h: height }} />
  } else if (one) {
    const names1 = spread.map(nameOf).join(' and ')
    body = (
      <div className="xk-one">
        <div className="xk-view" style={{ height: Math.max(0, height - 64) }}>
          <div className={`xk-frame ${liveOk ? 'is-live' : ''}`} style={{ width: layout.frameW, height: layout.height }} role="img" aria-label={`${kit.name}, ${names1}`}>
            {srcDoc && !sampleFallback && <iframe title={`${kit.name} pages, your brand`} sandbox={BOOK_FRAME_SANDBOX} srcDoc={srcDoc} tabIndex={-1} style={{ width: layout.frameW, height: layout.height }} />}
            {(sampleFallback || !srcDoc) && layout.boxes.map((b) => (
              <img key={b.n} className="xk-pgimg" alt="" decoding="async" src={samplePageUrl(kit, shape, b.n)} style={{ left: b.x, top: b.y, width: b.w, height: b.h }} />
            ))}
          </div>
        </div>
        <div className="xk-cap">
          <button type="button" className="xk-ib" aria-label="Previous page" aria-disabled={spread[0] <= 1 || undefined} onClick={() => spread[0] > 1 && setOne(spread[0] - 1)}><Icon d={ICON.l} /></button>
          <p id="xk-one-t" tabIndex={-1}><b>{names1}</b><span>, {spread.join(' and ')} of {count}</span></p>
          <button type="button" className="xk-ib" aria-label="Next page" aria-disabled={spread[spread.length - 1] >= count || undefined} onClick={() => spread[spread.length - 1] < count && setOne(spread[spread.length - 1] + 1)}><Icon d={ICON.r} /></button>
        </div>
      </div>
    )
  } else {
    body = (
      <>
        <div className={`xk-wall ${a4 ? 'a4' : ''} ${srcDoc && !sampleFallback ? 'is-live' : ''}`} style={{ width: layout.frameW, height: frameH }} role="group" aria-label={`${label}. Use the arrow keys to move between them.`} onKeyDown={onWallKey}>
          {srcDoc && !sampleFallback && <iframe title={`${kit.name} pages, your brand`} sandbox={BOOK_FRAME_SANDBOX} srcDoc={srcDoc} tabIndex={-1} aria-hidden="true" style={{ width: layout.frameW, height: layout.height }} />}
          {shown.map((b, i) => (
            <button
              key={b.n}
              type="button"
              className={`xk-pg ${drawing ? 'is-wait' : ''}`}
              data-n={b.n}
              style={{ left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: i === 0 ? 10 : undefined }}
              aria-label={`Open page ${b.n}, ${nameOf(b.n)}`}
              tabIndex={(rove ? rove === b.n : i === 0) ? 0 : -1}
              ref={(el) => { btns.current[b.n] = el }}
              onFocus={() => setRove(b.n)}
              onClick={() => setOne(b.n)}
            >
              {(sampleFallback || !srcDoc) && !drawing && <img alt="" decoding="async" loading={i < 4 ? 'eager' : 'lazy'} src={samplePageUrl(kit, shape, b.n)} />}
              <span className="xk-l" aria-hidden="true">{b.n}&ensp;{nameOf(b.n)}</span>
            </button>
          ))}
        </div>
        {phone && view !== 'all' && <button type="button" className="xk-seeall" onClick={() => setView('all')}>See all {count} pages</button>}
      </>
    )
  }

  return (
    <section className="xk-st" aria-label="Preview" data-full={full ? '' : undefined}>
      {!full && (
        <div className="xk-sbar">
          <div><Seg label="Whose brand" value={own && canLive && signedIn ? 'own' : 'sample'} onPick={(v) => setOwn(v === 'own')} items={[['own', 'Your brand'], ['sample', <><span className="x">Sample: </span>{kit.sampleBrand}</>]]} /></div>
          {!phone && (web
            ? <Seg label="Screen" value={device} onPick={setDevice} items={[['desk', 'Desktop'], ['mob', 'Phone']]} />
            : <Seg label="View" value={one ? 'one' : 'all'} onPick={(v) => (v === 'one' ? setOne(one || book.lead) : setOne(0))} items={[['all', 'All pages'], ['one', 'One page']]} />)}
        </div>
      )}
      {!full && stageNote && <p className="xk-snote">{stageNote}</p>}
      <div className="xk-sv" ref={svRef} data-mode={web ? 'web' : one ? 'one' : 'wall'}>{body}</div>
      {/* Last in the page, so Tab ends here and the dialog's trap wraps to the rail; laid over the bar's right end. */}
      {!phone && !full && <div className="xk-rt"><button type="button" className="xk-ib" aria-label="Close" onClick={onClose}><Icon d={ICON.x} /></button></div>}
    </section>
  )
}

// The kit's website: the sample's own page as a file, or the server's page for the person's brand. Its script runs in a frame with no
// access to the app (never allow-same-origin). Drawn 1280 wide and scaled to fit, so it shows its desktop layout; Phone is 390 wide.
function WebFrame({ kit, doc, waiting, device, phone, box }) {
  const scr = useRef(null)
  const [sz, setSz] = useState({ w: 0, h: 0 })
  const measure = useCallback(() => { const el = scr.current; if (el) setSz({ w: el.clientWidth, h: el.clientHeight }) }, [])
  useLayoutEffect(() => { measure() }, [measure, box.w, box.h, device])
  const fw = device === 'mob' ? 390 : 1280
  const z = phone || !sz.w ? 1 : sz.w / fw
  const style = phone || !sz.w ? undefined : { width: fw, height: sz.h / z, transform: `scale(${z})` }
  return (
    <div className={`xk-site ${device === 'mob' ? 'mob' : ''}`}>
      <div className="xk-scr" ref={scr}>
        {waiting
          ? <div className="xk-none"><b>{kit.name} website</b><span>Drawing your website…</span></div>
          : <iframe title={`${kit.name} website`} sandbox={SITE_FRAME_SANDBOX} {...(doc ? { srcDoc: doc } : { src: sampleSiteUrl(kit) })} style={style} />}
      </div>
    </div>
  )
}
