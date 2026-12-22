// The page's two dialogs: the free limit and Change cover. Native dialogs, so focus is held and
// returned by the browser; Back closes them on a phone.

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import Cover from './Cover'
import { KIND, coverView, kindOf, kindsFor } from './coverArt'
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
                  <Cover className="ws-art" view={coverView(p)} fix={[64, 44]} />
                  <span className="ws-tx"><span className="ws-nm">{p.name}</span><small>{p.archived ? 'Archived' : `Edited ${ago(p.updatedAt)}`}</small></span>
                </button>
              </li>
            ))}
          </ul>
          <div className="ws-does"><button type="button" className="ws-btn" onClick={() => setPick(false)}>Back</button></div>
        </>
      ) : (
        <>
          <h2 id="ws-dialog-t">{`You’re using all ${limit} free projects`}</h2>
          <p>To start another, move to Pro or delete one you’ve finished with.</p>
          <div className="ws-does">
            <Link className="ws-btn ws-solid" to="/plans">See plans</Link>
            <button type="button" className="ws-btn" onClick={() => setPick(true)}>Delete a project</button>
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
      <p>{view.colours.length ? 'Each one is drawn from this project’s name, colours and fonts.' : 'Colours and fonts fill in when you add them.'}</p>
      <ul className="ws-kinds">
        {kindsFor(view).map((kind) => (
          <li key={kind}>
            <button type="button" aria-pressed={kind === now} onClick={() => onPick(kind)}>
              <Cover className="ws-art" view={view} kind={kind} />
              {KIND[kind] || 'Blank'}
            </button>
          </li>
        ))}
      </ul>
      <div className="ws-does"><button type="button" className="ws-btn ws-solid" onClick={onClose}>Done</button></div>
    </Sheet>
  )
}
