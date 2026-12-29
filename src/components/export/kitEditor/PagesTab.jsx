import { useEffect, useRef, useState } from 'react'
import useMediaQuery from '../../../hooks/useMediaQuery'
import { pageName, pageEdited } from '../../../utils/kitEdits/editorModel.js'
import { keyTarget, moveTarget, rowState } from '../../../utils/kitEdits/pagesModel.js'
import KitThumb from './KitThumb'
import { coarse, fieldDomId, focusAfter } from './focusAfter'

// The field that brings a left-out page back: a shared word printed on it, else the About words, which is what these pages wait for.
const fillId = ({ fields, reg }, id) => {
  const f = fields.rest.find((x) => x.ids?.some((slot) => reg.slots[slot].pages.some((i) => reg.pages[i] === id))) || fields.rest.find((x) => x.shared === 'about')
  return f ? fieldDomId(f.id) : ''
}

// The Pages tab: one row per page of the book, in the book's order. To move a page: drag the grip (pointer events), press the grip for
// "Move up" and "Move down", or press Alt+Up/Down on it; the switch puts it in or out of the book; the cover is always first and has no switch. A page the book leaves out until it has
// words says "Needs words" and has an "Add words" button. Every number is pageCounts'.

const Grip = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{[8, 16].map((x) => [5, 12, 19].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" />))}</svg>
)

export default function PagesTab({ kit, ed, shape }) {
  const { counts, reg, edits, needs, marked } = ed
  const [drag, setDrag] = useState(null) // { id, from, to, dy }
  const rows = useRef({})
  const start = useRef(null)
  const touch = useMediaQuery('(pointer: coarse)')
  const [menu, setMenu] = useState('') // the page whose "Move up" and "Move down" are showing
  // They open under the row, which can be the last one on screen.
  useEffect(() => { if (menu) rows.current[menu]?.scrollIntoView({ block: 'nearest' }) }, [menu])
  const dragged = useRef(false) // the press that just ended was a drag, so its click opens nothing
  useEffect(() => {
    if (!menu) return undefined
    const onEsc = (e) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      setMenu('')
      rows.current[menu]?.querySelector('.xk-grip')?.focus()
    }
    window.addEventListener('keydown', onEsc, true)
    return () => window.removeEventListener('keydown', onEsc, true)
  }, [menu])
  const all = counts.all
  const thumb = (id) => <KitThumb className="xk-pth" kit={kit} ed={ed} id={id} shape={shape} width={64} height={36} />

  const onDown = (e, id, from) => {
    if (e.button !== undefined && e.button !== 0) return
    const mids = all.map((x) => { const el = rows.current[x]; if (!el) return 0; const b = el.getBoundingClientRect(); return b.top + b.height / 2 })
    start.current = { y: e.clientY, mids, from, id }
    dragged.current = false
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setDrag({ id, from, to: from, dy: 0 })
  }
  const onMove = (e) => {
    const s = start.current
    if (!s) return
    if (Math.abs(e.clientY - s.y) > 4) { dragged.current = true; setMenu('') }
    setDrag({ id: s.id, from: s.from, to: moveTarget(s.mids, s.from, e.clientY), dy: e.clientY - s.y })
  }
  const finish = (commit) => {
    const s = start.current
    start.current = null
    const d = drag
    setDrag(null)
    if (commit && s && d && d.to !== s.from) ed.movePageTo(s.id, d.to)
  }
  const onKey = (e, id, from) => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
    e.preventDefault()
    const to = keyTarget(from, e.key === 'ArrowUp' ? -1 : 1, all.length)
    if (to !== from) ed.movePageTo(id, to)
  }
  // A move from the two buttons keeps the focus on the button pressed, on the page that moved.
  const step = (e, id, from, dir) => {
    const to = keyTarget(from, dir, all.length)
    if (to === from) return
    focusAfter(e.currentTarget.closest('.xk'), (root) => root.querySelector(`[data-move="${id} ${dir}"]`))
    ed.movePageTo(id, to)
  }

  const line = (id) => {
    const off = !counts.ids.includes(id)
    const n = counts.number(id)
    const moving = drag && drag.id === id ? `moving to ${drag.to + 1}` : ''
    const state = rowState({ off, edited: pageEdited(reg, edits, id), moving })
    return { off, n, state }
  }
  const dropAt = drag && drag.to !== drag.from ? all[drag.to] : ''
  const dropAfter = drag ? drag.to > drag.from : false

  return (
    <div className="xk-pt">
      <p className="xk-hp">{touch ? 'Drag a page by its dots, or tap them to move it.' : 'Drag a page, press its dots, or press Alt and an arrow key.'}<span className="xk-tip"> Pages that are off stay here so you can turn them back on.</span></p>
      {marked.length > 0 && (
        <p className="xk-hp xk-mk" role="status">Marked: the {marked.length} {marked.length === 1 ? 'page' : 'pages'} that show these words. <button type="button" className="xk-quiet" onClick={(e) => { e.currentTarget.closest('.xk-pt')?.querySelector('.xk-pr[data-marked] .xk-pn')?.focus(); ed.setMarked([]) }}>Clear</button></p>
      )}
      <ul className="xk-pl" aria-label="Pages in the book">
        {all.map((id, i) => {
          const { off, n, state } = line(id)
          const cover = id === 'cover'
          const name = pageName(kit, id)
          return (
            <li
              key={id}
              ref={(el) => { if (el) rows.current[id] = el; else delete rows.current[id] }}
              className="xk-pr"
              data-off={off ? '' : undefined}
              data-marked={marked.includes(id) ? '' : undefined}
              data-dragging={drag?.id === id ? '' : undefined}
              data-drop={dropAt === id ? (dropAfter ? 'after' : 'before') : undefined}
              style={drag?.id === id ? { transform: `translateY(${drag.dy}px)` } : undefined}
            >
              <button
                type="button"
                className="xk-grip"
                disabled={cover}
                aria-label={cover ? `${name}, always first` : touch ? `Move ${name}` : `Move ${name}. Press Alt and Up or Down.`}
                aria-expanded={cover ? undefined : menu === id}
                onClick={cover ? undefined : (e) => { if (!(e.detail && dragged.current)) setMenu(menu === id ? '' : id) }}
                onPointerDown={cover ? undefined : (e) => onDown(e, id, i)}
                onPointerMove={drag?.id === id ? onMove : undefined}
                onPointerUp={drag?.id === id ? () => finish(true) : undefined}
                onPointerCancel={drag?.id === id ? () => finish(false) : undefined}
                onKeyDown={cover ? undefined : (e) => onKey(e, id, i)}
              ><Grip /></button>
              {thumb(id)}
              <button type="button" className="xk-pn" onClick={() => ed.goPage(id)} aria-current={ed.current === id ? 'true' : undefined}>
                <span className="xk-pnm">{n ? `${n} ` : ''}{name}</span>
                {state && <span className="xk-ps">{state}</span>}
              </button>
              {cover
                ? <span className="xk-pa">Always first</span>
                : <button type="button" role="switch" className="xk-sw" aria-checked={!off} aria-label={`${name} in the book`} onClick={() => ed.togglePage(id)}><span aria-hidden="true" /></button>}
              {menu === id && !cover && (
                <div className="xk-mv" role="group" aria-label={`Move ${name}`}>
                  <button type="button" className="xk-retry" data-move={`${id} -1`} aria-disabled={i <= 1 || undefined} onClick={(e) => step(e, id, i, -1)}>Move up</button>
                  <button type="button" className="xk-retry" data-move={`${id} 1`} aria-disabled={i >= all.length - 1 || undefined} onClick={(e) => step(e, id, i, 1)}>Move down</button>
                </div>
              )}
            </li>
          )
        })}
        {needs.map((id) => {
          const name = pageName(kit, id)
          return (
            <li key={id} className="xk-pr" data-off="">
              <span className="xk-grip" aria-hidden="true" />
              {thumb(id)}
              <span className="xk-pn"><span className="xk-pnm">{name}</span><span className="xk-ps">Needs words</span></span>
              <button type="button" className="xk-add" onClick={(e) => {
                focusAfter(e.currentTarget.closest('.xk'), (root) => (coarse() ? null : root.querySelector('[data-onpage] .xk-fi') || document.getElementById(fillId(ed, id))) || root.querySelector('[data-onpage] h3'))
                ed.addWords(id)
              }}>Add words</button>
            </li>
          )
        })}
      </ul>
      <button type="button" className="xk-quiet xk-ra" onClick={ed.resetAllEdits}>Reset all edits to {kit.name}</button>
    </div>
  )
}
