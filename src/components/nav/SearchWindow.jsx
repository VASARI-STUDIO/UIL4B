// The search window's code arrives after the page. Until it is here this file draws the
// window's own frame, so the press is answered at once; if it cannot be fetched, the page
// stays and the window says why.
import { useCallback, useEffect, useState } from 'react'
import useModalDialog from '../../hooks/useModalDialog'
import useOnline from '../../hooks/useOnline'
import { dropHold } from '../../utils/searchHold'
import { loadedSearch, openSearch } from './searchLoader'

const Glass = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
)

// The same way out the window itself has: the key on a computer, the word on a phone.
const Shut = ({ onClose }) => <button type="button" className="sw-shut" aria-label="Close" onClick={onClose}><kbd aria-hidden="true">esc</kbd><span aria-hidden="true">Close</span></button>

function Waiting({ onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="sw-overlay" onMouseDown={onClose}>
      <div className="sw-panel" role="dialog" aria-label="Search" aria-busy="true" onMouseDown={(e) => e.stopPropagation()}>
        <div className="sw-top"><Glass /><span role="status">Opening search…</span><Shut onClose={onClose} /></div>
        <div className="sw-rows" aria-hidden="true">{[0, 1, 2, 3, 4].map((n) => <i key={n} />)}</div>
      </div>
    </div>
  )
}

function Unavailable({ offline, onClose }) {
  const ref = useModalDialog(onClose)
  useEffect(dropHold, [])
  return (
    <div className="sw-overlay" onMouseDown={onClose}>
      <div className="sw-panel" ref={ref} role="dialog" aria-modal="true" aria-label="Search" tabIndex={-1} onMouseDown={(e) => e.stopPropagation()}>
        <div className="sw-top"><Glass /><span>Search</span><Shut onClose={onClose} /></div>
        <div className="sw-note" role="status">
          <b>{offline ? 'You’re offline' : 'Search didn’t load'}</b>
          <p>{offline ? 'Search needs a connection the first time. It opens here once you reconnect.' : 'Reload the page to try again.'}</p>
          {!offline && <button type="button" className="ui-pill ui-pill-out" onClick={() => window.location.reload()}>Reload</button>}
        </div>
      </div>
    </div>
  )
}

export default function SearchWindow({ onClose, ...rest }) {
  const online = useOnline()
  const [Palette, setPalette] = useState(loadedSearch)
  const [failed, setFailed] = useState(false)
  const close = useCallback(() => onClose(), [onClose])
  useEffect(() => {
    // Not tried while offline: a failed fetch leaves the window's styles marked as loaded.
    if (Palette || !online) return undefined
    let live = true
    openSearch().then((found) => { if (live) setPalette(() => found) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [Palette, online])
  if (Palette) return <Palette open onClose={onClose} {...rest} />
  if (!online || failed) return <Unavailable offline={!online} onClose={close} />
  return <Waiting onClose={close} />
}
