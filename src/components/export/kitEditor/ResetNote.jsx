import { useEffect, useState } from 'react'
import { focusAfter } from './focusAfter'

// What a reset did, over the foot for a few seconds, with the way back. It waits while a mouse or the focus is on it (a finger
// never leaves, so a touch doesn't hold it). The words are
// announced by the editor's own live region, so this is not one.
export default function ResetNote({ note, onUndo, onDone }) {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!note || held) return undefined
    const t = setTimeout(onDone, 8000)
    return () => clearTimeout(t)
  }, [note, held, onDone])
  if (!note) return null
  return (
    <div className="xk-undo" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeld(true) }} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <p>{note.msg}</p>
      <button type="button" className="xk-retry" onClick={(e) => {
        focusAfter(e.currentTarget.closest('.xk'), (root) => root.querySelector('.xk-tabs [aria-selected="true"]'))
        setHeld(false)
        onUndo()
      }}>Undo</button>
    </div>
  )
}
