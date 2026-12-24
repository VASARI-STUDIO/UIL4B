import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import useModalDialog from '../../../hooks/useModalDialog'
import { useCloseOnBack, useInertBehind } from '../../../hooks/useCloseOnBack'
import { samplePageUrl } from '../../../config/exportKitMenu'

// EVERY PAGE OF ONE KIT, full width, one under the other. Closes with its button, Escape or the
// phone's own Back. The count follows the page at the middle of the screen. A tap makes a page large
// enough to read, about the point tapped, to be moved sideways; another tap puts it back.

const LARGE = 2.8

function KitPage({ kit, n, total, onSize }) {
  const [state, setState] = useState('')
  const [tries, setTries] = useState(0)
  const [large, setLarge] = useState(false)
  const frame = useRef(null)
  const tapped = useRef(null)
  useLayoutEffect(() => {
    if (!tapped.current) return
    const { x, y } = tapped.current
    tapped.current = null
    const by = large ? LARGE - 1 : 1 / LARGE - 1
    frame.current.scrollLeft = large ? x * by : 0
    const pages = frame.current.parentElement
    pages.scrollTop += y * by
    onSize(pages)
  }, [large, onSize])
  const onTap = (e) => {
    const box = frame.current.getBoundingClientRect()
    // A key press has no point: the page's own top left corner stays put.
    tapped.current = e.detail ? { x: e.clientX - box.left, y: e.clientY - box.top } : { x: 0, y: 0 }
    setLarge(!large)
  }
  const name = kit.sample.names[n - 1]
  if (state === 'failed') {
    return (
      <div className="phv-page phv-page--msg">
        <p>Page {n} didn’t load.</p>
        <button type="button" className="pho-btn ui-pill-out" onClick={() => { setTries(tries + 1); setState('') }}>Try again</button>
      </div>
    )
  }
  const src = samplePageUrl(kit, '16x9', n)
  return (
    <div className="phv-frame" ref={frame} data-large={large || undefined}>
      <button type="button" aria-pressed={large} style={large ? { width: `${LARGE * 100}%` } : undefined} onClick={onTap}>
        <span className="sr-only">Make larger: </span>
        <img
          className="phv-page"
          src={tries ? `${src}?try=${tries}` : src}
          alt={`${kit.name}, page ${n} of ${total}: ${name}`}
          width="1280"
          height="720"
          loading={n < 4 ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setState('failed')}
        />
      </button>
    </div>
  )
}

export default function PhoneKitViewer({ kit, tier, onClose }) {
  const titleId = useId()
  const dialog = useModalDialog(onClose)
  useCloseOnBack(true, onClose)
  useInertBehind(true)
  const [at, setAt] = useState(1)
  // Whether a large page is on screen, which is what the line under the pages is about.
  const [close, setClose] = useState(false)
  const look = useCallback((box) => {
    const { top, bottom } = box.getBoundingClientRect()
    setClose([...box.querySelectorAll('[data-large]')].some((el) => { const r = el.getBoundingClientRect(); return r.bottom > top + 8 && r.top < bottom - 8 }))
  }, [])
  const total = kit.sample.names.length
  const onScroll = (e) => {
    const box = e.currentTarget
    const end = box.scrollTop + box.clientHeight >= box.scrollHeight - 2
    const middle = box.scrollTop + box.clientHeight / 2
    const here = [...box.children].filter((el) => el.offsetTop - box.offsetTop <= middle).length
    setAt(end ? total : box.scrollTop < 8 ? 1 : here)
    look(box)
  }
  return createPortal(
    <div className="phv" ref={dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
      <header>
        <h2 id={titleId}>{kit.name} <span>{tier}</span></h2>
        <p>{at} of {total}</p>
        <button type="button" aria-label="Close" onClick={onClose}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </header>
      <div className="phv-pages" role="group" aria-label={`${kit.name} pages`} tabIndex={0} onScroll={onScroll}>
        {kit.sample.names.map((name, i) => <KitPage key={name} kit={kit} n={i + 1} total={total} onSize={look} />)}
      </div>
      <footer><p>{close ? 'Tap again to see the whole page.' : 'Tap a page to read it up close.'}</p><Link className="pho-btn pho-btn--fill" to="/projects">Open the toolkit</Link></footer>
    </div>,
    document.body,
  )
}
