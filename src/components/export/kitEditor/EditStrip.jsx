import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { samplePageUrl } from '../../../config/exportKitMenu'
import { pageEdited, pageName } from '../../../utils/kitEdits/editorModel.js'
import { centreLeft } from '../../../utils/kitEdits/pagesModel.js'

// The filmstrip under the page: every page of the book (stock sample pictures; one live frame each would be too heavy), with Edited and
// Off marked on the thumbnail. The current page scrolls to the centre; arrows and an edge fade show where there is more. Click to go.
const reduced = () => typeof window !== 'undefined' && (document.documentElement.dataset.reducedMotion === 'true' || (document.documentElement.dataset.reducedMotion !== 'false' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches))
const Chev = ({ d }) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>

export default function EditStrip({ kit, ed, shape }) {
  const box = useRef(null)
  const first = useRef(true)
  const [more, setMore] = useState({ l: false, r: false })
  const { counts, reg, edits, current } = ed
  const read = useCallback(() => {
    const el = box.current
    if (el) setMore((m) => { const l = el.scrollLeft > 1, r = el.scrollLeft < el.scrollWidth - el.clientWidth - 1; return m.l === l && m.r === r ? m : { l, r } })
  }, [])
  useLayoutEffect(() => {
    const el = box.current
    const cur = el?.querySelector('[aria-current="true"]')
    if (!el || !cur) return
    const left = centreLeft(cur.offsetLeft, cur.offsetWidth, el.clientWidth, el.scrollWidth)
    el.scrollTo({ left, behavior: first.current || reduced() ? 'auto' : 'smooth' })
    first.current = false
    read()
  }, [current, counts.all.length, read])
  useEffect(() => {
    window.addEventListener('resize', read)
    return () => window.removeEventListener('resize', read)
  }, [read])
  const by = (dir) => { const el = box.current; if (el) el.scrollBy({ left: dir * Math.max(120, el.clientWidth - 120), behavior: reduced() ? 'auto' : 'smooth' }) }
  return (
    <div className="xk-strip" data-more-l={more.l ? '' : undefined} data-more-r={more.r ? '' : undefined}>
      <button type="button" className="xk-sa l" aria-label="Earlier pages" disabled={!more.l} onClick={() => by(-1)}><Chev d="m15 6-6 6 6 6" /></button>
      <ul className="xk-sl" ref={box} onScroll={read} aria-label="Pages">
        {counts.all.map((id) => {
          const off = !counts.ids.includes(id)
          const n = counts.number(id)
          const edited = !off && pageEdited(reg, edits, id)
          const name = pageName(kit, id)
          return (
            <li key={id}>
              <button type="button" className="xk-th" aria-current={current === id ? 'true' : undefined} onClick={() => ed.goPage(id)} aria-label={`${n ? `${n} ` : ''}${name}${off ? ', off' : edited ? ', edited' : ''}`}>
                <span className="xk-thi" data-off={off ? '' : undefined}>
                  <img alt="" loading="lazy" decoding="async" src={samplePageUrl(kit, shape, Math.max(1, reg.pages.indexOf(id) + 1))} />
                  {off && <span className="xk-tm off">Off</span>}
                  {edited && <span className="xk-tm">Edited</span>}
                </span>
                <span className="xk-tc" aria-hidden="true">{n ? `${n} ` : ''}{name}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" className="xk-sa r" aria-label="Later pages" disabled={!more.r} onClick={() => by(1)}><Chev d="m9 6 6 6-6 6" /></button>
    </div>
  )
}
