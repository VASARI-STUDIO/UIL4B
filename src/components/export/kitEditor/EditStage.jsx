import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { wallLayout } from '../../../utils/exportWall'
import { KIT_SHAPES, samplePageUrl } from '../../../config/exportKitMenu'
import { EDITOR_FRAME_SANDBOX, editorDoc, markMessage, newNonce, postToFrame, readFrameMessage, unitMessage } from '../../../utils/kitEdits/frameBridge.js'
import { echoText, stageHeading } from '../../../utils/kitEdits/editorModel.js'
import { useBox } from '../KitStage'
import { fieldDomId } from './EditRail'

// The Edit mode's stage: one page of the person's book in a sandboxed frame, double-buffered. A new document is loaded out of sight and
// shown only after its `ready` message, and the last good page stays until then. Words typed show at once (echoText); the server's
// redraw replaces the page a moment after typing settles.

const reduced = () => typeof window !== 'undefined' && (document.documentElement.dataset.reducedMotion === 'true' || (document.documentElement.dataset.reducedMotion !== 'false' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches))

export default function EditStage({ kit, ed, live, liveOk, shape, locked, signedIn, offline, phone, onClose }) {
  const svRef = useRef(null)
  const { w, h } = useBox(svRef)
  const size = KIT_SHAPES[shape]
  const { reg, counts, current, edits } = ed
  const [lastGood, setLastGood] = useState(null)
  const [frames, setFrames] = useState({ shown: null, pending: null })
  const wins = useRef({})
  const seq = useRef(0)
  const latest = useRef({})
  useEffect(() => { latest.current = { ed, reg, edits } })

  // Keep the last good page while a new one loads; forget it when the kit or the shape changes.
  useEffect(() => { setLastGood(null); setFrames({ shown: null, pending: null }) }, [kit.id, shape])
  useEffect(() => { if (liveOk && live.html) setLastGood({ html: live.html, count: live.count, ids: live.ids }) }, [liveOk, live.html, live.count, live.ids])

  const n = lastGood ? Math.max(1, (lastGood.ids || []).indexOf(current) + 1) : 1
  const fw = Math.max(120, Math.floor(Math.min(w - 48, (h - 24) * (size.w / size.h))))
  const fh = Math.round(fw * (size.h / size.w))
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
    const { ed: e, edits: d } = latest.current
    postToFrame(win, unitMessage(1))
    for (const [id, text] of Object.entries(d.text)) echoText(win, id, text)
    postToFrame(win, markMessage(e.focus?.id || '', e.focus ? `${e.focus.label} · ${e.focus.reach}` : ''))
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

  // The mark follows the focused field; typing is echoed to the shown frame at once.
  const shownKey = frames.shown?.key
  const focusKey = ed.focus ? `${ed.focus.id}|${ed.focus.label}|${ed.focus.reach}` : ''
  useEffect(() => {
    const win = shownKey ? wins.current[shownKey] : null
    if (win) postToFrame(win, markMessage(ed.focus?.id || '', ed.focus ? `${ed.focus.label} · ${ed.focus.reach}` : ''))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, shownKey])
  const typed = JSON.stringify(edits.text)
  useEffect(() => {
    const win = shownKey ? wins.current[shownKey] : null
    if (win) for (const [id, text] of Object.entries(latest.current.edits.text)) echoText(win, id, text)
  }, [typed, shownKey])

  const bind = (key) => (el) => { if (el) wins.current[key] = el.contentWindow; else delete wins.current[key] }
  const list = [frames.shown, frames.pending].filter(Boolean)
  const sampleN = reg ? Math.max(1, reg.pages.indexOf(current) + 1) : 1
  const showSample = !frames.shown
  const pageLabel = ed.nameOfPage
  const note = (() => {
    if (offline) return 'You’re offline. Your words show on the page when you’re back.'
    if (locked) return 'Your words show in the preview and the files with Pro.'
    if (!signedIn) return 'Log in to see your words on the page. They’re kept here meanwhile.'
    if (!liveOk && live.status === 'unavailable') return 'This page didn’t redraw.'
    if (!lastGood && (live.status === 'loading' || live.status === 'idle')) return 'Drawing your page…'
    return ''
  })()

  return (
    <section className="xk-st xk-es" aria-label="Preview">
      <div className="xk-ebar">
        <p className="xk-ecap"><b>{stageHeading(counts, current, pageLabel, ed.edited)}</b>
          <span>{ed.focus ? ` · Editing: ${ed.focus.label}` : ' · Click a word to edit it'}</span></p>
        {ed.edited && <button type="button" className="xk-quiet xk-rp" onClick={ed.resetPageWords}>Reset page</button>}
      </div>
      {note && <p className="xk-snote">{note}</p>}
      <div className="xk-sv xk-ev" ref={svRef}>
        <div className="xk-frame xk-ef-box" style={{ width: fw, height: fh }} role="img" aria-label={`Page ${counts.pager(current) || ''}, ${pageLabel}`}>
          {showSample && <img className="xk-pgimg" alt="" decoding="async" src={samplePageUrl(kit, shape, sampleN)} style={{ left: 0, top: 0, width: fw, height: fh }} />}
          {list.map((f) => (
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
      </div>
      {!phone && <div className="xk-rt"><button type="button" className="xk-ib" aria-label="Close" onClick={onClose}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg></button></div>}
    </section>
  )
}
