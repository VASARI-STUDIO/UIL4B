import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useProject } from '../../contexts/ProjectContext'
import { IDENTITY_LINE_MAX, IDENTITY_DESCRIPTION_MAX } from '../../utils/kitIdentity'
import BrandLogoField from '../BrandLogoField'

function NameLine({ lead, name, project, onRenameState, field = false }) {
  const { renameProject } = useProject()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const trigger = useRef(null)
  const stop = useCallback(() => {
    setEditing(false)
    requestAnimationFrame(() => trigger.current?.focus())
  }, [])
  useEffect(() => {
    if (!editing) return undefined
    onRenameState(stop)
    return () => onRenameState(null)
  }, [editing, stop, onRenameState])

  const save = (e) => {
    e.preventDefault()
    if (draft.trim() && project) renameProject(project.id, draft.trim())
    stop()
  }

  if (editing) {
    return (
      <form className="xd-rename" onSubmit={save}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label={`Rename ${name}`}
          autoComplete="off"
          spellCheck="false"
          autoFocus
        />
        <button type="submit" className="btn btn-accent xd-rename-b">Save</button>
        <button type="button" className="btn xd-rename-b" onClick={stop}>Cancel</button>
      </form>
    )
  }
  // `field`: the Export menu's Edit content, a label over the value and its Rename button.
  if (field) {
    return (
      <div className="xd-name xd-name--field">
        <span className="xd-name-l">{lead}</span>
        {!project ? <p className="xd-note"><strong>{name || 'Your brand'}</strong>. A saved project’s name goes here.</p> : <span className="xd-name-v">
          <strong>{name}</strong>
          <button type="button" className="xd-link" ref={trigger} onClick={() => { setDraft(name); setEditing(true) }}>Rename</button>
        </span>}
      </div>
    )
  }
  return (
    <p className="xd-name">
      <span>{lead}: <strong>{name}</strong></span>
      {project && (
        <button type="button" className="xd-link" ref={trigger} onClick={() => { setDraft(name); setEditing(true) }}>Rename</button>
      )}
    </p>
  )
}

// The files a category makes, one row each: the name as it will download, then what
// is in it. The row for the chosen file is marked. On the phone sheet a category with
// several files folds to one line ("4 files") that opens in place.

export function ContentFields({ name, project, onRenameState, note = '' }) {
  const { design: working, updateDesign } = useProject()
  const id = useId()
  const raw = working?.identity && typeof working.identity === 'object' ? working.identity : {}
  const value = (v) => (typeof v === 'string' ? v : '')
  const set = (key) => (e) => updateDesign({ identity: { [key]: e.target.value } })
  return (
    <>
      {note && <p className="xd-note">{note}</p>}
      <label className="xd-name xd-name--field xk-in" htmlFor={`${id}-line`}>
        <span className="xd-name-l">Brand line</span>
        <input id={`${id}-line`} type="text" value={value(raw.line)} onChange={set('line')} maxLength={IDENTITY_LINE_MAX} autoComplete="off" />
      </label>
      <label className="xd-name xd-name--field xk-in" htmlFor={`${id}-about`}>
        <span className="xd-name-l">About the brand</span>
        <textarea id={`${id}-about`} rows={3} onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest' })} value={value(raw.description)} onChange={set('description')} maxLength={IDENTITY_DESCRIPTION_MAX} />
      </label>
      <NameLine field lead="Name on every page" name={name} project={project} onRenameState={onRenameState} />
      <BrandLogoField />
    </>
  )
}
