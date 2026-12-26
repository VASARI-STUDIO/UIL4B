import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import useAfter from '../../hooks/useAfter'
import { wallLayout } from '../../utils/exportWall'
import { SLOW_AFTER_MS } from '../../utils/exportRefusal'
import { ScaledPage } from './KitPageSheet'
import SamplePicture from './SamplePicture'
import DrawnFrame from './DrawnFrame'
import { BOOK_FRAME_SANDBOX, KIT_SHAPES, SITE_FRAME_SANDBOX, bookFor, samplePageUrl, sampleSiteUrl } from '../../config/exportKitMenu'
import { bookWithLayout, pageCorners, pageOrder, sideLayout, spreadOf, wallColumns } from './kitWall'

// The Export menu's stage, a light wall: the pages in book order (one frame holds the whole book; real buttons lie over its pages), one page at a time,
// or the kit's website. Every plan sees the sample brand as ready-made pictures; "Your brand" is drawn by the server (useLivePage).

const Icon = ({ d, size = 16, sw = 2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
export const ICON = { x: 'M18 6 6 18M6 6l12 12', l: 'm15 6-6 6 6 6', r: 'm9 6 6 6-6 6' }

/** The size of an element's content box, kept up to date. */
export function useBox(ref) {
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

// What went wrong, its icon held to the first line when the words wrap.
const wrong = (words) => <span className="xk-wrong"><Icon d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5v5.5M12 16.4v.1" size={16} /><span>{words}</span></span>

const Seg = ({ label, items, value, onPick, className = '' }) => (
  <div className={`xk-seg ${className}`} role="group" aria-label={label}>
    {items.map(([id, text, extra]) => (
      <button key={id} type="button" aria-pressed={id === value} onClick={() => onPick(id)} className={extra}>{text}</button>
    ))}
  </div>
)

// Says what the Sample switch beside it already says, so a short phone gives its line to the pages (export-kit-menu.css).
const PLAIN_SAMPLE = 'Sample pages, in our brand'

// What the pages on show are, said in one line: beside the switches from 768px, and in the foot on a phone.
export function pagesLine({ web, canLive, signedIn, mine, one, yoursShown }) {
  if (web) return !canLive ? 'Sample website. Pro makes it in your brand' : signedIn ? null : 'Sample website. Log in to see yours'
  if (!canLive) return 'Sample pages. Pro makes them in your brand'
  if (signedIn) return null
  if (!mine) return PLAIN_SAMPLE
  if (!one) return 'First page is yours. Log in for the rest'
  return yoursShown ? 'Log in to see every page in your brand' : 'Sample page. Log in to see yours'
}

export default function KitStage({ kit, own, canLive, signedIn, live, site, wantLive, shape, web, one, setOne, device, setOwn, phone, desk, view, setView, offline, onClose, full, mine, colourNo, colourHtml, bigPage, onRetry, asked, held, tries, onRetrySamples }) {
  const svRef = useRef(null)
  const { w: width, h: height } = useBox(svRef)
  const stRef = useRef(null)
  const { h: stage } = useBox(stRef)
  const a4 = shape === 'a4-portrait'
  const size = KIT_SHAPES[shape]

  // The live answers (the menu asks; only when the person sees their own brand and the plan may). A customer's book is as long as
  // what they have filled in, so the picks and names follow the ids the server sent; until then the sample book stands in.
  const liveOk = wantLive && live.status === 'ok' && Boolean(live.count)
  const drawing = wantLive && !web && (live.status === 'loading' || live.status === 'idle')
  const book = useMemo(() => (liveOk ? bookFor(kit, live.ids) : kit.sample), [kit, liveOk, live.ids])
  const count = liveOk ? live.count : book.names.length
  const names = book.names
  // ", opener" tells two pages of one name apart in a list; beside the page itself its first word is enough.
  const nameOf = (n) => (names[n - 1] || `Page ${n}`).replace(/, opener$/, '')

  // Typing in Edit content can shorten the book while one of its last pages is open: step back to the last one.
  useEffect(() => { if (one && liveOk && one > count) setOne(count) }, [one, liveOk, count, setOne])

  // Every page scrolls down: a computer's opening view, and the phone's "All pages". Below 1024px the opening view runs sideways.
  // A phone or tablet with room for a whole wide page and a good part of the next runs down too, so nothing is cut to a sliver.
  const roomy = !desk && (phone ? stage >= ((a4 ? (width - 32) * 0.66 : width - 32) * size.h) / size.w + (a4 ? 0 : 120) : height >= 360)
  const every = !web && !one && (desk || view === 'all' || roomy)
  const side = !web && !one && !every
  const columns = desk ? (a4 ? 5 : 3) : wallColumns({ width, phone, a4 })
  const pairs = a4 && desk
  const spread = one ? spreadOf(one, count, { pairs }) : null

  // The person's own page leads once it has arrived; until then the sample wall stands, in the same boxes.
  const yours = colourHtml ? colourNo : 0
  const order = useMemo(() => pageOrder(count, yours), [count, yours])

  const layout = useMemo(() => {
    if (!width || web) return { css: '', height: 0, boxes: [] }
    if (spread) {
      const p = spread.length
      const gap = 2
      // Seen bigger, a page takes the full height and slides sideways.
      const fit = bigPage ? height * (size.w / size.h) : Math.min(width - (desk ? 80 : 32), Math.max(120, (height - (desk || a4 ? 0 : 84)) * (size.w / size.h) * p) + (p - 1) * gap)
      const w = Math.max(120, Math.floor(fit))
      return { ...wallLayout({ count, size, columns, width: w, one: p > 1 ? spread : spread[0], gap, pad: 0, peek: 0 }), frameW: w }
    }
    if (side) {
      const run = sideLayout({ order, size, width, height, pad: phone ? 16 : 32 })
      return { ...run, frameW: run.width }
    }
    const pad = phone ? 16 : desk ? 24 : 32
    return { ...wallLayout({ count, size, columns, width, order, lead: order[0], gap: desk ? 12 : 8, pad, peek: 0 }), frameW: width }
  }, [width, height, web, side, spread && spread.join(), count, size, columns, order, phone, desk, a4, bigPage])

  const corner = one ? 12 : 10
  const srcDoc = useMemo(() => (liveOk && layout.css ? bookWithLayout(live.html, `${layout.css}\n${pageCorners(layout.boxes, size, corner)}`) : ''), [liveOk, live.html, layout.css, layout.boxes, size, corner])

  const shown = layout.boxes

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

  // One page: the left and right arrows turn the page (the pair, on a wide A4 stage). Home and End go to the first and last.
  useEffect(() => {
    if (!one || bigPage) return undefined
    const key = (e) => {
      if (!/^(Arrow(Left|Right)|Home|End)$/.test(e.key) || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) return
      e.preventDefault()
      const sp = spreadOf(one, count, { pairs })
      if (e.key === 'Home') setOne(1)
      else if (e.key === 'End') setOne(count)
      else if (e.key === 'ArrowRight') { if (sp[sp.length - 1] < count) setOne(sp[sp.length - 1] + 1) } else if (sp[0] > 1) setOne(sp[0] - 1)
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [one, count, pairs, setOne, bigPage])

  useEffect(() => { if (svRef.current) svRef.current.scrollTop = 0 }, [kit.id, own, shape, web, !!one, view])

  // Whether anything on show is the person's own: the switch says what is on screen, not what was asked for.
  const answer = web ? site : live
  const stoodIn = wantLive && (answer.status === 'unavailable' || answer.status === 'upgrade')
  const showsOwn = own && canLive && (signedIn ? !stoodIn : Boolean(mine) && !(one && yours && !spread.includes(yours)))

  // What the pages on show are, said in one line.
  const about = offline || phone ? null : pagesLine({ web, canLive, signedIn, mine, one, yoursShown: Boolean(one) && spread.includes(yours) })

  const myPage = (b) => (
    <div key="mine" className="xk-mine" style={{ left: b.x, top: b.y, width: b.w, height: b.h }}>
      <ScaledPage html={colourHtml} title="Your colours" size={size} />
    </div>
  )
  const myBox = yours ? shown.find((b) => b.n === yours) : null

  const slow = useAfter(drawing, SLOW_AFTER_MS)
  // The sample pictures of this kit and shape: whether one has arrived, and whether one could not be fetched.
  const sampleFallback = !(liveOk || drawing) || !own || !canLive
  const pictures = (sampleFallback || !srcDoc) && !drawing
  const setKey = `${kit.id}${shape}${tries}`
  const [got, setGot] = useState({ key: '', ok: false, bad: false })
  // Back online, each missing picture asks again by itself.
  const [wasOffline, setWasOffline] = useState(offline)
  if (wasOffline !== offline) { setWasOffline(offline); if (!offline) setGot((g) => ({ ...g, bad: false })) }
  const now = got.key === setKey ? got : { key: setKey, ok: false, bad: false }
  const mark = (what) => setGot((g) => { const c = g.key === setKey ? g : { key: setKey, ok: false, bad: false }; return c[what] ? c : { ...c, [what]: true } })
  const seen = { onLoad: () => mark('ok'), onMiss: () => mark('bad') }
  const fetching = pictures && !web && !offline && !now.ok && !now.bad
  const late = useAfter(fetching, 1000)
  // The button goes when it is pressed, so the keyboard moves to the pages it asked for.
  const retrySamples = () => { onRetrySamples(); stRef.current?.querySelector('.xk-pg[tabindex="0"], #xk-one-t')?.focus({ preventScroll: true }) }
  const stageNote = (() => {
    if (offline) return <><b>You’re offline.</b> {held ? `${held} pages show when you’re back.` : 'Missing pages load when you’re back.'}</>
    if (pictures && !web && now.bad) return <>{wrong(now.ok ? 'Some sample pages didn’t load.' : 'The sample pages didn’t load.')}<button type="button" className="xk-link" onClick={retrySamples}>Try again</button></>
    if (late || (fetching && tries > 0)) return 'Loading the sample pages…'
    if (own && !canLive) return null
    if (wantLive && !web && live.status === 'upgrade') return 'These are samples. Pro draws them in your brand.'
    if (stoodIn && answer.status === 'unavailable') return <>{wrong(web ? 'Your website didn’t draw. This is a sample.' : 'Your pages didn’t draw. These are samples.')}{answer.retry && <button type="button" className="xk-link" onClick={onRetry}>Try again</button>}</>
    if (drawing) return slow ? 'Still drawing your pages. This can take a minute.' : 'Drawing your pages…'
    return null
  })()

  const label = drawing ? `${kit.name} pages` : `${kit.name}, ${count} pages`

  const frame = srcDoc && !sampleFallback && (
    <DrawnFrame title={`${kit.name} pages, your brand`} sandbox={BOOK_FRAME_SANDBOX} doc={srcDoc} aria-hidden={one ? undefined : 'true'} style={{ width: layout.frameW, height: layout.height }} />
  )
  const turn = (d) => {
    const to = d < 0 ? spread[0] - 1 : spread[spread.length - 1] + 1
    const off = to < 1 || to > count
    return <button type="button" className="xk-ib" aria-label={d < 0 ? 'Previous page' : 'Next page'} aria-disabled={off || undefined} onClick={() => !off && setOne(to)}><Icon d={d < 0 ? ICON.l : ICON.r} /></button>
  }
  // On a touch screen a sideways swipe turns the page.
  const from = useRef(null)
  const swipe = one && !web && !bigPage ? {
    onTouchStart: (e) => { from.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null },
    onTouchEnd: (e) => {
      const a = from.current, z = e.changedTouches[0]
      from.current = null
      if (!a) return
      const x = z.clientX - a.x
      if (Math.abs(x) < 40 || Math.abs(x) < 2 * Math.abs(z.clientY - a.y)) return
      const to = x > 0 ? spread[0] - 1 : spread[spread.length - 1] + 1
      if (to >= 1 && to <= count) setOne(to)
    },
  } : null
  const grid = <Icon d="M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z" size={18} />

  const expand = <Icon d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" size={18} />

  // ── what the stage shows
  let body
  if (web) {
    const own1 = own && canLive && signedIn
    const doc = own1 && site.status === 'ok' ? site.html : ''
    const waiting = own1 && !doc && (site.status === 'loading' || site.status === 'idle')
    body = <WebFrame kit={kit} doc={doc} waiting={waiting} device={device} phone={phone} offline={offline} big={full} box={{ w: width, h: height }} />
  } else if (one) {
    const names1 = spread.map(nameOf).join(' and ')
    body = (
      <div className={`xk-frame ${liveOk ? 'is-live' : ''}`} style={{ width: layout.frameW, height: layout.height }} role="group" aria-label={`${kit.name}, ${names1}`}>
        {frame}
        {(sampleFallback || !srcDoc) && layout.boxes.map((b) => (
          <SamplePicture key={`${setKey}${b.n}`} {...seen} offline={offline} className="xk-pgimg" src={samplePageUrl(kit, shape, b.n)} style={{ left: b.x, top: b.y, width: b.w, height: b.h }} />
        ))}
        {myBox && myPage(myBox)}
        {!desk && !bigPage && <button type="button" className={`xk-grow ${a4 ? 'beside' : ''}`} aria-label={`See page ${one} bigger`} onClick={() => setView('page')}><span>{expand}</span></button>}
      </div>
    )
  } else {
    body = (
      <div className={`xk-wall ${a4 ? 'a4' : ''} ${frame ? 'is-live' : ''}`} style={{ width: layout.frameW, height: layout.height }} role="group" aria-label={`${label}. Use the arrow keys to move between them.`} onKeyDown={onWallKey}>
        {frame}
        {myBox && myPage(myBox)}
        {shown.map((b, i) => (
          <button
            key={b.n}
            type="button"
            className={`xk-pg ${drawing ? 'is-wait' : ''} ${b.n === yours ? 'is-mine' : ''}`}
            data-n={b.n}
            style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
            aria-label={`Open page ${b.n}, ${nameOf(b.n)}${b.n === yours ? ', in your colours' : ''}`}
            tabIndex={(rove ? rove === b.n : i === 0) ? 0 : -1}
            ref={(el) => { btns.current[b.n] = el }}
            onFocus={() => setRove(b.n)}
            onClick={() => setOne(b.n)}
          >
            {pictures && b.n !== yours && <SamplePicture key={setKey} {...seen} offline={offline} loading={i < 4 ? 'eager' : 'lazy'} src={samplePageUrl(kit, shape, b.n)} />}
            <span className="xk-l" aria-hidden="true">{b.n}&ensp;{b.n === yours ? 'Your colours' : nameOf(b.n)}</span>
          </button>
        ))}
      </div>
    )
  }

  const whose = (
    <Seg label="Whose brand" value={showsOwn ? 'own' : 'sample'} onPick={(v) => setOwn(v === 'own')} items={[['own', canLive ? 'Your brand' : <>Your brand<span className="x"> with Pro</span><Icon d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" size={14} /></>], ['sample', <><span className="x">{`Sample: ${kit.sampleBrand}`}</span><span aria-hidden="true">Sample</span></>]]} />
  )

  return (
    <section className="xk-st" ref={stRef} aria-label="Preview" data-full={full ? '' : undefined}>
      {desk && (
        <div className="xk-sbar">
          {whose}
          {!web && <Seg label="View" value={one ? 'one' : 'all'} onPick={(v) => (v === 'one' ? setOne(one || yours || 1) : setOne(0))} items={[['all', 'All pages'], ['one', 'One page']]} />}
          {about && <p className={`xk-about ${asked ? 'is-asked' : ''}`}>{about}</p>}
        </div>
      )}
      <p className="xk-sr" role="status">{asked && about ? about : ''}</p>
      <div role="status">{stageNote && <p className="xk-snote">{stageNote}</p>}</div>
      <div className="xk-sv" ref={svRef} {...swipe} {...(bigPage ? { tabIndex: 0, role: 'group', 'aria-label': 'Page, slides sideways' } : {})} data-mode={web ? 'web' : bigPage ? 'big' : one ? 'one' : side ? 'side' : 'wall'}>{body}</div>
      {desk && one > 0 && !web && (
        <div className="xk-cap">
          {turn(-1)}
          <p id="xk-one-t" tabIndex={-1}><b>{[...new Set(spread.map(nameOf))].join(' · ')}</b><span> {spread.length > 1 ? 'Pages' : 'Page'} {spread.join(' and ')}{!drawing && ` of ${count}`}{yours > 0 && spread.includes(yours) && (spread.length > 1 ? `. Yours is ${yours}` : ', in your colours')}</span></p>
          {turn(1)}
        </div>
      )}
      {!desk && !full && (
        <>
          {!one && about && <p className={`xk-about ${asked ? 'is-asked' : ''}`}>{about}</p>}
          {!phone && one > 0 && !web && !liveOk && !drawing && <p className="xk-about">{one === yours ? `Your colours. This is page ${one} of the book` : !own ? 'Sample page' : !canLive ? 'Sample page. Pro makes it in your brand' : signedIn ? 'Sample page' : 'Sample page. Log in to see yours'}</p>}
          <div className="xk-row">
            {whose}
            {!web && !one && <button type="button" className="xk-seeall" onClick={() => setView('all')}>{grid}All pages</button>}
            {web && <button type="button" className="xk-seeall" onClick={() => setView('all')}>{expand}See it bigger</button>}
            {one > 0 && !web && (
              <div className="xk-pager" role="group" aria-label="Page">
                {!phone && <button type="button" className="xk-seeall" onClick={() => setOne(0)}>{grid}All pages</button>}
                {turn(-1)}
                <p id="xk-one-t" tabIndex={-1} aria-live="polite">{spread.join(' and ')}{!drawing && ` of ${count}`}</p>
                {turn(1)}
              </div>
            )}
          </div>
        </>
      )}
      {/* Last in the page, so Tab ends here and the dialog's trap wraps to the rail; laid over the bar's right end. */}
      {desk && <div className="xk-rt"><button type="button" className="xk-ib" aria-label="Close" onClick={onClose}><Icon d={ICON.x} /></button></div>}
    </section>
  )
}

// The kit's website: the sample's own page as a file, or the server's page for the person's brand. Its script runs in a frame with no
// access to the app (never allow-same-origin). Its first screen is drawn at a fixed size (a desktop's, or a phone's) and scaled to fit,
// so each shows its own layout at any window size. Desktop carries the name of the file above it.
const SCREEN = { desk: { w: 1280, h: 800 }, mob: { w: 390, h: 664 } }

function WebFrame({ kit, doc, waiting, device, phone, offline, big, box }) {
  const site = useRef(null)
  const src = sampleSiteUrl(kit)
  // The sample's file that has arrived: offline, it stays, and one that hasn't can't be asked for.
  const [got, setGot] = useState('')
  const [room, setRoom] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = site.current
    if (!el) return
    const cs = getComputedStyle(el)
    setRoom({ w: el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h: el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) })
  }, [box.w, box.h])
  const mob = device === 'mob'
  const f = SCREEN[mob ? 'mob' : 'desk']
  const bar = mob ? 0 : phone ? 28 : 36
  const across = room.w / f.w
  const down = Math.max(0, room.h - bar) / f.h
  // Seen bigger, a desktop's page takes the full height of an upright screen and slides sideways, instead of staying the width it was.
  const pan = big && !mob && down > across
  // It starts no larger than shows the site's whole headline, about the first 740px of it, with a margin after it.
  const z = Math.max(0, pan ? Math.min(1, down, room.w / 755) : Math.min(across, down))
  return (
    <div ref={site} className={`xk-site ${mob ? 'mob' : ''} ${pan ? 'is-pan' : ''}`} {...(pan ? { tabIndex: 0, role: 'group', 'aria-label': 'Website, slides sideways' } : {})}>
      <div className="xk-scr" style={{ width: f.w * z, height: f.h * z + bar }}>
        {!mob && <p className="xk-url">index.html</p>}
        <div className="xk-view" style={{ height: f.h * z }}>
          {waiting
            ? <div className="xk-none"><b>{kit.name} website</b><span>Drawing your website…</span></div>
            : !doc && offline && got !== src
            ? <div className="xk-none"><b>{kit.name} website</b><span>This needs a connection.</span></div>
            : doc
            ? <DrawnFrame doc={doc} title={`${kit.name} website`} sandbox={SITE_FRAME_SANDBOX} style={{ width: f.w, height: f.h, transform: `scale(${z})` }} />
            : <iframe key={src /* a changed address inside one frame would be a step of its own for the browser's Back */} tabIndex={-1} onLoad={() => { if (!offline) setGot(src) }} title={`${kit.name} website`} sandbox={SITE_FRAME_SANDBOX} src={src} style={{ width: f.w, height: f.h, transform: `scale(${z})` }} />}
        </div>
      </div>
    </div>
  )
}
