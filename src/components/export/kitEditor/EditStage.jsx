import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { wallLayout } from '../../../utils/exportWall'
import { KIT_SHAPES, samplePageUrl } from '../../../config/exportKitMenu'
import { EDITOR_FRAME_SANDBOX, editorDoc, markMessage, newNonce, postToFrame, readFrameMessage, recolourMessage, unitMessage } from '../../../utils/kitEdits/frameBridge.js'
import { echoText, stageHeading } from '../../../utils/kitEdits/editorModel.js'
import { kitJobs } from '../../../utils/kitEdits/kitJobs.js'
import { useBox } from '../KitStage'
import { zoomShift } from '../../../utils/kitEdits/pagesModel.js'
import EditStrip from './EditStrip'
import { coarse, fieldDomId, focusAfter } from './focusAfter'

// The Edit mode's stage: one page of the person's book in a sandboxed frame, double-buffered. A new document is loaded out of sight and
// shown only after its `ready` message, and the last good page stays until then. Words typed show at once (echoText); the server's
// redraw replaces the page a moment after typing settles.

const reduced = () => typeof window !== 'undefined' && (document.documentElement.dataset.reducedMotion === 'true' || (document.documentElement.dataset.reducedMotion !== 'false' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches))

export default function EditStage({ kit, ed, live, liveOk, shape, locked, signedIn, offline, phone, onClose, stale, design }) {
  const svRef = useRef(null)
  const { w, h } = useBox(svRef)
  const size = KIT_SHAPES[shape]
  const { reg, counts, current, edits } = ed
  const [lastGood, setLastGood] = useState(null)
  const [rect, setRect] = useState(null) // the focused word's box in the frame (the bridge's `rect`)
  const [whole, setWhole] = useState(false) // phone: a tap on the zoomed page shows all of it until another field is focused
  const [frames, setFrames] = useState({ shown: null, pending: null })
  const wins = useRef({})
  const seq = useRef(0)

  // Keep the last good page while a new one loads; forget it when the kit or the shape changes.
  useEffect(() => { setLastGood(null); setFrames({ shown: null, pending: null }) }, [kit.id, shape])
  useEffect(() => { if (liveOk && live.html) setLastGood({ html: live.html, count: live.count, ids: live.ids }) }, [liveOk, live.html, live.count, live.ids])

  const n = lastGood ? Math.max(1, (lastGood.ids || []).indexOf(current) + 1) : 1
  const padX = phone ? 32 : 48
  const padY = phone ? 12 : 24
  const fw = Math.max(64, Math.floor(Math.min(w - padX, (h - padY) * (size.w / size.h))))
  const fh = Math.round(fw * (size.h / size.w))
  // On a page this narrow the tag is nearly as wide as the page and can only sit far from its word; the line above names the field.
  const tagged = !phone && fw >= 320
  const latest = useRef({})
  useEffect(() => { latest.current = { ed, reg, edits, tagged } })
  const layout = useMemo(() => (lastGood && w ? wallLayout({ count: lastGood.count, size, columns: 1, width: fw, one: n, gap: 0, pad: 0, peek: 0 }) : { css: '' }), [lastGood, w, size, fw, n])

  useEffect(() => {
    if (!lastGood || !layout.css) return
    const doc = editorDoc(lastGood.html, layout.css, newNonce())
    if (!doc) return
    seq.current += 1
    setFrames((f) => ({ ...f, pending: { key: seq.current, doc } }))
  }, [lastGood, layout.css])

  const isSlot = useCallback((id) => Boolean(reg) && Object.hasOwn(reg.slots, id) && !reg.slots[id].fixed, [reg])

  // What a fresh frame needs: the scale, the mark, and any words typed since the page was drawn.
  const sync = useCallback((win) => {
    const { ed: e, edits: d, tagged: tag } = latest.current
    postToFrame(win, unitMessage(1))
    for (const [id, text] of Object.entries(d.text)) echoText(win, id, text)
    postToFrame(win, markMessage(e.focus?.id || '', e.focus && tag ? `${e.focus.label} · ${e.focus.reach}` : ''))
  }, [])

  useEffect(() => {
    const onMsg = (event) => {
      for (const key of Object.keys(wins.current)) {
        const win = wins.current[key]
        const m = win ? readFrameMessage(event, win, isSlot) : null
        if (!m) continue
        if (m.t === 'ready') {
          sync(win)
          setFrames((f) => (f.pending && String(f.pending.key) === key ? { shown: f.pending, pending: null } : f))
        } else if (m.t === 'swatches') {
          latest.current.ed.takeSwatches(m.list)
        } else if (m.t === 'defaults') {
          latest.current.ed.takeDefaults(m.list)
        } else if (m.t === 'rect') {
          setRect({ id: m.id, x: m.x, y: m.y, w: m.w, h: m.h })
        } else if (m.t === 'click') {
          const el = document.getElementById(fieldDomId(m.id))
          if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }) }
        }
        return
      }
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [isSlot, sync])

  // On a phone the field right under the page already has the name, and the zoomed page has no room for it.
  // The mark follows the focused field; typing is echoed to the shown frame at once.
  const shownKey = frames.shown?.key
  const focusKey = ed.focus ? `${ed.focus.id}|${ed.focus.label}|${ed.focus.reach}` : ''
  useEffect(() => {
    const win = shownKey ? wins.current[shownKey] : null
    if (win) postToFrame(win, markMessage(ed.focus?.id || '', ed.focus && tagged ? `${ed.focus.label} · ${ed.focus.reach}` : ''))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, shownKey, tagged])
  const typed = JSON.stringify(edits.text)
  useEffect(() => {
    const win = shownKey ? wins.current[shownKey] : null
    if (win) for (const [id, text] of Object.entries(latest.current.edits.text)) echoText(win, id, text)
  }, [typed, shownKey])

  // A changed colour shows on the page at once; the server's redraw replaces it. A hex another job still uses waits for the redraw:
  // on the page the two can't be told apart.
  const drawnJobs = useRef(null)
  useEffect(() => {
    const now = kitJobs(design), was = drawnJobs.current || now
    drawnJobs.current = now
    const win = shownKey ? wins.current[shownKey] : null
    const toOf = (j) => now.find((n) => n.key === j.key)?.hex || j.hex
    const list = was.filter((j) => toOf(j) !== j.hex && !was.some((o) => o.hex === j.hex && toOf(o) === o.hex)).map((j) => [j.hex, toOf(j)])
    if (win && list.length) postToFrame(win, recolourMessage(list))
  }, [design]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setWhole(false); if (!ed.focus) setRect(null) }, [ed.focus?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Phone: while a field is focused the page is drawn about 2x on the word. The marks are sent at half size so they stay true size.
  const zoomed = Boolean(phone && ed.focus && !whole && rect && rect.id === ed.focus.id)
  const shift = zoomed ? zoomShift(rect, fw, fh, 2) : null
  useEffect(() => {
    const win = shownKey ? wins.current[shownKey] : null
    if (win) postToFrame(win, unitMessage(zoomed ? 0.5 : 1))
  }, [zoomed, shownKey])

  const bind = (key) => (el) => { if (el) wins.current[key] = el.contentWindow; else delete wins.current[key] }
  const list = [frames.shown, frames.pending].filter(Boolean)
  const sampleN = reg ? Math.max(1, reg.pages.indexOf(current) + 1) : 1
  const inBook = ed.inBook && (!lastGood || (lastGood.ids || []).includes(current))
  const showSample = !frames.shown || !inBook
  const pageLabel = ed.nameOfPage
  const note = (() => {
    if (offline) return 'You’re offline. Your words show on the page when you’re back.'
    if (locked) return 'Your words show in the preview and the files with Pro.'
    if (!signedIn) return 'Log in to see your words on the page. They’re kept here meanwhile.'
    if (!inBook && lastGood) return ed.offNow ? 'This page is off. Turn it on in the Pages tab to put it in the book.' : `Fill this in to add the ${pageLabel} page.`
    if (!liveOk && live.status === 'unavailable') return lastGood ? 'This page didn’t redraw.' : 'This page didn’t load, so this is a sample.'
    if (!lastGood && (live.status === 'loading' || live.status === 'idle')) return 'Drawing your page. This is a sample until it’s ready.'
    return ''
  })()

  // Only a failed draw has a way to ask again: offline, signed out and plan notes don't. The button goes once pressed, so the
  // window's title takes the focus.
  const retry = note && !offline && !locked && signedIn && (inBook || !lastGood) && live.status === 'unavailable' ? live.retry : undefined
  const again = (e) => { e.currentTarget.closest('.xk')?.querySelector('.xk-title')?.focus({ preventScroll: true }); retry() }

  // A change the page hasn't drawn yet: say so from the moment it is made until the new page is in.
  const redrawing = !note && Boolean(lastGood) && inBook && (stale || live.status === 'loading' || Boolean(frames.pending))

  const heading = stageHeading(counts, current, pageLabel, ed.edited, ed.offNow)
  const at = counts.ids.indexOf(current)
  const step = (d) => { const to = counts.ids[at + d]; if (to) ed.goPage(to) }
  return (
    <section className="xk-st xk-es" aria-label="Preview">
      {!phone && (
        <div className="xk-ebar">
          <p className="xk-ecap"><b>{heading}</b>
            <span>{ed.focus ? ` · Editing: ${ed.focus.label}` : showSample ? '' : coarse() ? ' · Tap a word to edit it' : ' · Click a word to edit it'}</span></p>
          {ed.edited && <button type="button" className="xk-quiet xk-rp" onClick={(e) => {
            focusAfter(e.currentTarget.closest('.xk'), (root) => root.querySelector('.xk-th[aria-current="true"]') || root.querySelector('.xk-pn[aria-current="true"]'))
            ed.resetPageWords()
          }}>Reset page</button>}
        </div>
      )}
      {note && (
        <div className="xk-snote xk-enote">
          <p>{note}</p>
          {retry && <button type="button" className="xk-retry" onClick={again}>Try again</button>}
        </div>
      )}
      <div className="xk-sv xk-ev" ref={svRef}>
        {redrawing && <p className="xk-busy" role="status">Drawing your page…</p>}
        <div className="xk-frame xk-ef-box" style={{ width: fw, height: fh }}>
          {/* the picture is the image; "Show the whole page" sits beside it, where a screen reader can reach it */}
          <div className="xk-zoom" role="img" aria-label={`Page ${counts.pager(current) || ''}, ${pageLabel}`} style={{ width: fw, height: fh, transform: shift ? `translate(${shift.x}px, ${shift.y}px) scale(2)` : undefined }}>
            {showSample && <img className="xk-pgimg" alt="" decoding="async" src={samplePageUrl(kit, shape, sampleN)} style={{ left: 0, top: 0, width: fw, height: fh }} />}
            {inBook && list.map((f) => (
              <iframe
                key={f.key}
                ref={bind(f.key)}
                className={f === frames.pending ? 'is-pending' : ''}
                title={`${kit.name}, ${pageLabel}`}
                sandbox={EDITOR_FRAME_SANDBOX}
                srcDoc={f.doc}
                tabIndex={-1}
                style={{ width: fw, height: fh }}
              />
            ))}
          </div>
          {zoomed && <button type="button" className="xk-unzoom" aria-label="Show the whole page" onClick={() => setWhole(true)} />}
        </div>
      </div>
      {phone && (
        <div className="xk-pager">
          <button type="button" className="xk-ib" aria-label="Previous page" disabled={at < 1} onClick={() => step(-1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg></button>
          <p className="xk-ecap"><b>{heading}</b>
            <span>{counts.pager(current) ? ` ${counts.pager(current)}` : ''}{zoomed ? ' · Tap to zoom out' : ed.focus ? ` · Editing: ${ed.focus.label}` : showSample ? '' : ' · Tap a word to edit it'}</span></p>
          <button type="button" className="xk-ib" aria-label="Next page" disabled={at < 0 || at >= counts.ids.length - 1} onClick={() => step(1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg></button>
        </div>
      )}
      {!phone && <EditStrip kit={kit} ed={ed} shape={shape} />}
      {!phone && <div className="xk-rt"><button type="button" className="xk-ib" aria-label="Close" onClick={onClose}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg></button></div>}
    </section>
  )
}
