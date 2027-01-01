// The page's two dialogs: the free limit and Change cover. Native dialogs, so focus is held and
// returned by the browser; Back closes them on a phone.

import { useEffect, useRef, useState } from 'react'
import ProPrice from '../ProPrice'
import { Link } from 'react-router-dom'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import Cover from './Cover'
import { LAYOUTS, coverView, kindOf } from './coverArt'
import { Icon } from './icons'
import { ago } from './when'
import useMediaQuery from './useMedia'

function Sheet({ className = '', onClose, focus, children, ...attrs }) {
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
    <dialog ref={ref} className={`ws-dialog ${className}`.trim()} aria-labelledby="ws-dialog-t" onCancel={(e) => { e.preventDefault(); onClose() }} {...attrs}>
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
          <p>{`Free holds ${limit}. Pro gives you as many as you like. To stay on Free, delete ${over > 1 ? over : 'one'} to make room.`}</p>
          <ProPrice className="ws-price" />
          <div className="ws-does">
            <button type="button" className="ws-btn pnav-ring" onClick={() => setPick(true)}>Delete a project</button>
            <Link className="ws-btn ws-solid" to="/plans">Get Pro</Link>
          </div>
        </>
      )}
    </Sheet>
  )
}

export function CoverDialog({ project, onPick, onClose }) {
  const view = coverView(project)
  const now = kindOf(view)
  return (
    <Sheet className="ws-kindly" onClose={onClose} focus="[aria-pressed=true]">
      <h2 id="ws-dialog-t">Change cover</h2>
      <p>Drawn from this project’s own name, colours and fonts.</p>
      <ul className="ws-kinds">
        {Object.entries(LAYOUTS).map(([kind, label]) => (
          <li key={kind}>
            <button type="button" aria-pressed={kind === now} onClick={() => onPick(kind)}>
              <span className="ws-kind-pic"><Cover view={view} kind={kind} /></span>
              <span className="ws-kind-n">{label}<Icon name="check" /></span>
            </button>
          </li>
        ))}
      </ul>
      <div className="ws-does"><button type="button" className="ws-btn ws-solid" onClick={onClose}>Done</button></div>
    </Sheet>
  )
}
