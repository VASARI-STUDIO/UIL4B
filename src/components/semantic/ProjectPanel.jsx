// Save and Open: the colours go into a project, or a saved project comes back.
// A popover on desktop and tablet, a bottom sheet on a phone. Opening a project
// remounts the tool, because the page reads the project once as it opens.
import { useCallback, useState } from 'react'
import { createPortal } from 'react-dom'
import usePopover from '../../hooks/usePopover'
import useMediaQuery from '../../hooks/useMediaQuery'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import { useProject } from '../../contexts/ProjectContext'
import { useSaveOver } from '../../contexts/SaveOverContext'
// The free cap's refusal, rendered under the field that was refused, with the way
// forward as a link. Shared with the Palette Builder and /projects.
import SaveRefusal from '../SaveRefusal'
import SemIcon from './SemIcon'

const NAME_LABEL = 'Project name'
// The month in letters, so 9/1 is never read as the wrong day.
const savedOn = (at) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export default function ProjectPanel({ mode, right = 16, onClose, onSaveInstead, toast }) {
  const { saveProject, projects, loadProject, design, remountTool, sayProjectKept } = useProject()
  const phone = useMediaQuery('(max-width: 767px)')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  // The panel opens from a menu, so it has no trigger of its own for usePopover to hand focus back to.
  // Whatever held focus as it opened (the More button the menu returned focus to) gets it back on close,
  // so Escape never drops focus to <body>.
  const [opener] = useState(() => (typeof document === 'undefined' ? null : document.activeElement))
  const close = useCallback(() => {
    setError('')
    if (opener && opener !== document.body && opener.isConnected) opener.focus?.()
    onClose()
  }, [onClose, opener])
  const { popRef } = usePopover(true, close)
  useCloseOnBack(true, close)
  const saveOver = useSaveOver()
  // The project the design was opened from is offered before a new one.
  const current = mode === 'save' ? projects.find((p) => p.id === design?.source?.projectId) : null
  const recent = projects.filter((p) => p !== current).slice(-5)

  // One commit path for Enter in the field and the Save button, so a refusal is
  // handled the same way by both.
  const commit = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    try {
      saveProject(trimmed)
      sayProjectKept(toast, 'Project saved')
      close()
    } catch (err) {
      setError(err?.message || 'Couldn’t save')
    }
  }
  // An overwrite replaces a record that already exists, so the cap cannot refuse it.
  const overwrite = (p) => saveOver(p, { onDone: (result) => { if (result !== 'undone') close() } })
  const open = (p) => {
    // Unsaved work that was put aside has its own toast, with Undo, that names this project.
    const putAside = loadProject(p.id)
    if (putAside !== null) remountTool()
    close()
    if (putAside === null) toast?.(`Couldn't open ${p.name}. It may have been deleted on another device.`, 'error')
    else if (!putAside) toast?.(`Loaded: ${p.name}`)
  }

  const title = mode === 'save' ? 'Save to a project' : 'Open a project'
  const body = mode === 'save' ? (
    <>
      {current && (
        <>
          <button type="button" className="tl-btn tl-btn--accent stc-save-current" onClick={() => overwrite(current)}><span>Save to {current.name}</span></button>
          <div className="stc-save-sub">Or save as a new project</div>
        </>
      )}
      <label className="stc-save-label" htmlFor="stc-project-name">{NAME_LABEL}</label>
      <div className="stc-save-row">
        <input
          id="stc-project-name" type="text" className="stc-save-input" value={name}
          aria-invalid={!!error} aria-describedby={error ? 'sc-project-error' : undefined}
          onChange={(e) => { setName(e.target.value); if (error) setError('') }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit() } }}
        />
        <button type="button" className={`tl-btn${current ? '' : ' tl-btn--accent'} stc-save-go`} onClick={commit}>Save</button>
      </div>
      {error && <div id="sc-project-error"><SaveRefusal message={error} testId="semantic-save-refusal" /></div>}
      {recent.length > 0 && <div className="stc-save-sub">Or replace one of these</div>}
      {recent.map((p) => (
        <button key={p.id} type="button" className="stc-save-item" onClick={() => overwrite(p)}>
          {p.name} <span className="stc-save-item-date">{savedOn(p.updatedAt)}</span>
        </button>
      ))}
    </>
  ) : (
    recent.length > 0
      ? recent.map((p) => (
        <button key={p.id} type="button" className="stc-save-item" onClick={() => open(p)}>
          {p.name} <span className="stc-save-item-date">{savedOn(p.updatedAt)}</span>
        </button>
      ))
      : <><p className="stc-note">No saved projects yet.</p><button type="button" className="tl-btn tl-btn--accent stc-save-current" onClick={onSaveInstead}><span>Save these colours</span></button></>
  )

  if (phone) {
    return createPortal(
      <div className="tl-sheet-layer stc-sheet-layer">
        <div className="tl-sheet-scrim" aria-hidden="true" onClick={close} />
        <div ref={popRef} className="tl-sheet stc-save-sheet" role="dialog" aria-label={title} tabIndex={-1}>
          <div className="tl-sheet-head">
            <span className="tl-sheet-title">{title}</span>
            <button type="button" className="tl-sheet-x" onClick={close} aria-label="Close"><SemIcon name="x" size={16} /></button>
          </div>
          <div className="stc-save-body">{body}</div>
        </div>
      </div>,
      document.body,
    )
  }
  return (
    <div id="stc-save-panel" ref={popRef} className="stc-save-panel" style={{ '--sc-panel-right': `${right}px` }} role="dialog" aria-label={title} tabIndex={-1}>
      <div className="stc-save-title">{title}</div>
      <div className="stc-save-body">{body}</div>
    </div>
  )
}
