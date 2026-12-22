import { useId, useRef, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'

// The one way a file gets into any converter mode: click, Enter/Space, or a
// drop. `compact` is the slim "add more" strip shown once a mode already has
// files, so the visitor's own files — not the empty-state invitation — are the
// biggest thing on screen.
export default function DropZone({ accept, multiple, onFiles, hint, sub, lead, formats, compact = false }) {
  const inputRef = useRef(null)
  const [hover, setHover] = useState(false)
  // Every file this converter hands over goes through the export gate, so a
  // signed-out visitor is told beside the picker, before doing any work.
  const { user, loading } = useAuth()
  const accountId = useId()
  const account = !compact && !user && !loading
  return (
    <div
      className={`fc-drop${compact ? ' fc-drop--compact' : ''}${hover ? ' fc-drop--over' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={hint}
      aria-describedby={account ? accountId : undefined}
      onClick={() => inputRef.current?.click()}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click() } }}
      onDragOver={e => { e.preventDefault(); setHover(true) }}
      onDragLeave={() => setHover(false)}
      onDrop={e => {
        e.preventDefault()
        setHover(false)
        if (e.dataTransfer.files?.length) onFiles(e.dataTransfer.files)
      }}
    >
      <span className="fc-drop-ico" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" />
        </svg>
      </span>
      <span className="fc-drop-text">
        <span className="fc-drop-hint">{hint}</span>
        {compact || !formats ? (sub && <span className="fc-drop-sub">{sub}</span>) : (lead && <span className="fc-drop-sub">{lead}</span>)}
      </span>
      {!compact && formats && (
        <>
          {/* A look-alike, not a second control: the whole zone is the one button. */}
          <span className="fc-btn fc-btn--primary fc-drop-cta" aria-hidden="true">Choose {multiple ? 'files' : 'a file'}</span>
          {account && <span className="fc-drop-account" id={accountId}>Downloading needs a free account.</span>}
          <span className="fc-drop-chips" aria-hidden="true">
            {formats.map(f => <span key={f} className="fc-chip">{f}</span>)}
          </span>
          <span className="fc-drop-priv">Files stay on your device</span>
        </>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={e => { if (e.target.files?.length) onFiles(e.target.files); e.target.value = '' }}
      />
    </div>
  )
}
