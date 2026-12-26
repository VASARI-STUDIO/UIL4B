// The page's dialog for the free limit. A native dialog, so focus is held and
// returned by the browser; Back closes it on a phone.

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import Cover from './Cover'
import { coverView } from './coverArt'
import { Icon } from './icons'
import { ago } from './when'
import useMediaQuery from './useMedia'

function Sheet({ onClose, focus, children, ...attrs }) {
  const ref = useRef(null)
  const phone = useMediaQuery('(max-width: 767px)')
  useCloseOnBack(phone, onClose)
  useEffect(() => {
    const d = ref.current
    const opener = document.activeElement
    if (!d.open) d.showModal()
    return () => {
      if (d.open) d.close()
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => { ref.current.querySelector(focus)?.focus() }, [focus])
  return (
    <dialog ref={ref} className="ws-dialog" aria-labelledby="ws-dialog-t" onCancel={(e) => { e.preventDefault(); onClose() }} {...attrs}>
      {children}
      <button type="button" className="ws-x" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
    </dialog>
  )
}

export function LimitDialog({ projects, limit, onDelete, onClose }) {
  const [pick, setPick] = useState(false)
  // How many have to go before a new one fits.
  const over = projects.length - limit + 1
  return (
    <Sheet onClose={onClose} focus={pick ? '.ws-gone button' : '.ws-does a'} data-testid="project-create-refusal">
      {pick ? (
        <>
          <h2 id="ws-dialog-t">Delete a project</h2>
          <p>Choose one to make room for a new project.</p>
          <ul className="ws-gone">
            {projects.map((p) => (
              <li className="ws-row" key={p.id}>
                <button type="button" aria-label={`Delete ${p.name}`} onClick={() => onDelete(p)}>
                  <Cover className="ws-thumb" view={coverView(p)} />
                  <span className="ws-tx"><span className="ws-nm">{p.name}</span><small>{p.archived ? 'Archived' : `Edited ${ago(p.updatedAt)}`}</small></span>
                </button>
              </li>
            ))}
          </ul>
          <div className="ws-does"><button type="button" className="ws-btn pnav-ring" onClick={() => setPick(false)}>Back</button></div>
        </>
      ) : (
        <>
          <h2 id="ws-dialog-t">{`Your ${projects.length} projects are saved`}</h2>
          <p>{`Pro gives you as many as you like. To stay on Free, delete ${over > 1 ? over : 'one'} to make room.`}</p>
          <div className="ws-does">
            <button type="button" className="ws-btn pnav-ring" onClick={() => setPick(true)}>Delete a project</button>
            <Link className="ws-btn ws-solid" to="/plans">Get Pro</Link>
          </div>
        </>
      )}
    </Sheet>
  )
}
