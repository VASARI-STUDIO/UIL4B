import { useEffect, useId, useRef, useState } from 'react'
import { KIT_EDITS_SYNC_ENABLED } from '../../../data/kitEditSync.js'

// The line above the file summary in Edit mode: where the edits are kept, and what to do when another tab changed them.
// While the sync flag is off nothing here says "account" or "saved to": the edits are in this browser, and it says so.

export default function EditFoot({ kit, store, online, projectName }) {
  const uid = useId()
  const [open, setOpen] = useState(false)
  const btn = useRef(null)
  const [slow, setSlow] = useState(false)
  const status = store.statusOf(kit.id)
  const conflict = store.conflictFor(kit.id)

  // "Saving…" only after 300ms, so a fast save never flickers.
  useEffect(() => {
    if (status !== 'saving') return undefined
    const t = setTimeout(() => setSlow(true), 300)
    return () => { clearTimeout(t); setSlow(false) }
  }, [status])

  useEffect(() => {
    if (!open) return undefined
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); btn.current?.focus() } }
    document.addEventListener('keydown', key, true)
    return () => document.removeEventListener('keydown', key, true)
  }, [open])

  if (conflict) {
    return (
      <div className="xk-sv-line xk-conflict" role="group" aria-label="Another copy of these edits">
        <p>{KIT_EDITS_SYNC_ENABLED ? 'These pages were changed on another device a moment ago.' : 'This kit was changed in another tab.'}</p>
        <div>
          <button type="button" className="xk-quiet" onClick={() => store.resolve(kit.id, 'theirs')}>{KIT_EDITS_SYNC_ENABLED ? 'Load the newer version' : 'Load that version'}</button>
          <button type="button" className="xk-quiet" onClick={() => store.resolve(kit.id, 'mine')}>Keep mine</button>
        </div>
      </div>
    )
  }
  if (status === 'blocked') return <p className="xk-sv-line" role="status">This browser won’t keep your edits. They’ll last until you close this window.</p>
  if (KIT_EDITS_SYNC_ENABLED) {
    if (!online) return <p className="xk-sv-line" role="status">You’re offline. Your edits are kept on this device and save when you’re back.</p>
    if (status === 'failed') return <p className="xk-sv-line" role="status">Couldn’t save your last change.</p>
    if (status === 'saving' && slow) return <p className="xk-sv-line" role="status">Saving…</p>
    return <p className="xk-sv-line" role="status">Saved to {projectName || 'your project'}</p>
  }
  return (
    <div className="xk-sv-line">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>
      <span>Kept in this browser</span><span aria-hidden="true">·</span>
      <button ref={btn} type="button" className="xk-quiet" aria-haspopup="true" aria-expanded={open} aria-controls={uid} onClick={() => setOpen((v) => !v)}>How this works</button>
      {open && (
        <div id={uid} className="xk-pop" role="note">
          <p>Your edits are kept in this browser, on this device. Every file you export from here uses them.</p>
          <p>Clearing this browser’s data removes them. Another browser or device won’t have them.</p>
        </div>
      )}
    </div>
  )
}
