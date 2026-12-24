import { useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import useModalDialog from '../../../hooks/useModalDialog'
import { useCloseOnBack, useInertBehind } from '../../../hooks/useCloseOnBack'
import { samplePageUrl } from '../../../config/exportKitMenu'

// EVERY PAGE OF ONE KIT, full width, one under the other. Closes with its button, Escape or the
// phone's own Back. The count follows the page at the middle of the screen.

function KitPage({ kit, n, total }) {
  const [state, setState] = useState('')
  const [tries, setTries] = useState(0)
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
  )
}

export default function PhoneKitViewer({ kit, tier, onClose }) {
  const titleId = useId()
  const dialog = useModalDialog(onClose)
  useCloseOnBack(true, onClose)
  useInertBehind(true)
  const [at, setAt] = useState(1)
  const total = kit.sample.names.length
  const onScroll = (e) => {
    const box = e.currentTarget
    const end = box.scrollTop + box.clientHeight >= box.scrollHeight - 2
    const step = box.scrollHeight / total
    setAt(end ? total : box.scrollTop < 8 ? 1 : Math.min(total, Math.floor((box.scrollTop + box.clientHeight / 2) / step) + 1))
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
        {kit.sample.names.map((name, i) => <KitPage key={name} kit={kit} n={i + 1} total={total} />)}
      </div>
      <footer><Link className="pho-btn pho-btn--fill" to="/projects">Open the toolkit</Link></footer>
    </div>,
    document.body,
  )
}
