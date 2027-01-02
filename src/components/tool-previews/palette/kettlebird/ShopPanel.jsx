// Kettlebird's cart and phone menu: one panel that slides over the page, inside the preview only.
import { useEffect, useRef, useState } from 'react'
import { money } from './useShop.js'
import { stageView } from './usePinnedHeader.js'
import CanPack from './CanPack.jsx'

const Cross = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>

export default function ShopPanel({ shop, phone, fills, flavours, links, go, weeks, root, opener }) {
  const { open, setOpen, shown: { kind }, lines, change, packs, goods, shipping, total, toFree } = shop
  const panel = useRef(null)
  const [view, setView] = useState(null)      // the visible part of the stage, in scene px
  const [ended, setEnded] = useState(false)
  const [last, setLast] = useState(null)      // the line just changed, for a screen reader
  const list = useRef(null)
  const [below, setBelow] = useState(false)   // more of the cart is waiting under the total
  const [long, setLong] = useState(false)     // the cart is longer than its list
  const look = () => {
    const el = list.current
    if (!el) return
    setBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 6)
    setLong(el.scrollHeight - el.clientHeight > 6)
  }
  // On a phone held sideways: on by a screenful of lines, and from the last back to the first.
  const turn = () => {
    const el = list.current
    const calm = document.documentElement.dataset.reducedMotion === 'true' || matchMedia('(prefers-reduced-motion:reduce)').matches
    el.scrollTo({ top: below ? el.scrollTop + el.clientHeight : 0, behavior: calm ? 'instant' : 'smooth' })
  }
  useEffect(look, [lines, view, ended])
  const close = () => setOpen(null)

  // It covers the part of the page you can see, and the page behind stays where it is.
  useEffect(() => {
    const { box } = stageView(root.current) || {}
    if (!box || !open) return undefined
    const measure = () => { const now = stageView(root.current); if (now) setView({ top: now.top, height: now.height }) }
    measure()
    const was = box.style.overflowY
    box.style.overflowY = 'hidden'
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    box.addEventListener('scroll', measure, { passive: true })   // a focus can still move a locked page
    // The frame hides "More below" while nothing can scroll; the event tells it to look again.
    return () => { watch.disconnect(); box.removeEventListener('scroll', measure); box.style.overflowY = was; box.dispatchEvent(new Event('scroll')) }
  }, [open, phone, root])

  // Focus goes into the panel, and back to what opened it (unless a menu link has moved it on).
  useEffect(() => {
    if (!open) return undefined
    const page = root.current
    const back = opener.current
    const here = panel.current
    return () => requestAnimationFrame(() => {
      const lost = !document.activeElement || document.activeElement === document.body || here?.contains(document.activeElement)
      if (lost && page?.isConnected && page.contains(back)) back.focus({ preventScroll: true })
    })
  }, [open, root, opener])

  // Once it is placed, it takes the focus.
  const placed = Boolean(view)
  useEffect(() => { if (placed) panel.current?.focus({ preventScroll: true }) }, [placed])

  // Escape closes this panel, not the whole preview, and Tab goes round inside it.
  useEffect(() => {
    if (!open) return undefined
    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); setOpen(null) }
      if (e.key !== 'Tab' || !panel.current) return
      const all = [...panel.current.querySelectorAll('button:not(:disabled)')]
      const at = document.activeElement
      const wrap = e.shiftKey ? (at === all[0] || at === panel.current) && all.at(-1) : at === all.at(-1) && all[0]
      if (!wrap) return
      e.preventDefault()
      e.stopImmediatePropagation()
      wrap.focus()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [open, setOpen])

  // Taking the last pack of a line away takes its buttons too, so the panel keeps the focus.
  const fewer = (id) => { if (lines[id] === 1) panel.current?.focus({ preventScroll: true }); change(id, -1); setLast(id) }
  const named = (id) => { const f = flavours.find((x) => x.key === id); return f ? `${f.a} ${f.b}` : 'Mixed 12' }
  return (
    <div className="kb-over" style={view || { visibility: 'hidden' }} data-leaving={!open || undefined} inert={!open}>
      <div className="kb-scrim" onClick={close} />
      <div ref={panel} className="kb-panel" data-kind={kind} role="dialog" aria-modal="true" aria-label={kind === 'cart' ? 'Your cart' : 'Menu'} tabIndex={-1}>
        <div className="kb-phead"><h2 className="kb-h">{kind === 'cart' ? 'Your cart' : 'Menu'}</h2><button type="button" className="kb-close" onClick={close} aria-label="Close"><Cross /></button></div>
        {kind === 'menu' ? (
          <nav className="kb-menu" aria-label="Kettlebird menu">{links.map(([label, part]) => <button type="button" key={part} className="kb-h" onClick={go(part)}>{label}</button>)}</nav>
        ) : (
          <>
            <div ref={list} className="kb-list" onScroll={look}>
              <ul className="kb-lines">
                {Object.entries(lines).map(([id, n]) => (
                  <li key={id}>
                    <CanPack snug width={phone ? 88 : 104} cans={(id === 'sub' ? ['can-2', 'can-1', 'can-3'] : [id]).map((k) => ({ can: flavours.find((f) => f.key === k).can, fill: fills[k] }))} />
                    <div><b>{named(id)}</b><span>{id === 'sub' ? `Every ${weeks} weeks, 10% off` : '12 cans'}</span></div>
                    <div className="kb-qty"><button type="button" onClick={() => fewer(id)} aria-label={`One fewer ${named(id)}`}>−</button><span>{n}</span><button type="button" disabled={n >= 9} onClick={() => { change(id, 1); setLast(id) }} aria-label={`One more ${named(id)}`}>+</button></div>
                  </li>
                ))}
                {!packs && <li className="kb-none"><div><b>Nothing in here yet.</b><span>Three flavours are waiting.</span></div></li>}
              </ul>
              {packs > 0 && (
                <div className="kb-sum">
                  <p className="kb-free" data-done={!toFree || undefined}>{toFree ? `Add ${toFree} more 12-pack for free shipping.` : 'Shipping is free on this order.'}<i aria-hidden="true"><u style={{ transform: `scaleX(${toFree ? 0.5 : 1})` }} /></i></p>
                </div>
              )}
            </div>
            <p className="kb-say" aria-live="polite">{last ? `${named(last)}, ${lines[last] || 'removed'}. Total ${money(total)}.` : ''}</p>
            {/* What the total is made of, the total and the button stay at the foot, however long the cart is. */}
            <div className="kb-pay" data-below={(packs > 0 && below) || undefined}>
              {packs > 0 ? (
                <>
                  <dl className="kb-made"><dt>Subtotal</dt><dd>{money(goods)}</dd><dt>Shipping</dt><dd>{shipping ? money(shipping) : 'Free'}</dd></dl>
                  <dl><dt>Total</dt><dd>{money(total)}</dd></dl>
                  {phone && long && <button type="button" className="kb-turn" data-back={!below || undefined} onClick={turn} aria-label={below ? 'More in your cart' : 'Back to the top of your cart'}><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg></button>}
                  <button type="button" className="kb-btn" onClick={() => setEnded(true)}>Check out</button>
                  <p className="kb-end" role="status">{ended ? 'Kettlebird is a sample brand, so the shop stops here.' : ''}</p>
                </>
              ) : <button type="button" className="kb-btn" onClick={go('flavours')}>See the flavours</button>}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
