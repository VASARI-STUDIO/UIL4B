/* eslint-disable react-refresh/only-export-components -- Page callback contract is tested without a browser. */
import React, { useId, useRef, useState } from 'react'
import '../../styles/tool-previews/shared.css'

export function isActionReady(action) {
  return Boolean(action && action.ready === true && !action.busy && typeof action.callback === 'function')
}

export async function performAction(action) {
  if (!isActionReady(action)) return 'idle'
  const result = await action.callback()
  if (result?.cancelled === true) return 'idle'
  if (result === false || result?.ok === false) throw new Error('Export failed. Please try again.')
  return 'success'
}

export default function ExportFooter({ action, contextKey }) {
  const descriptionId = useId()
  const inFlight = useRef(false)
  const [feedback, setFeedback] = useState({ phase: 'idle', contextKey })
  const busy = feedback.phase === 'busy' || Boolean(action?.busy)
  const phase = feedback.contextKey === contextKey ? feedback.phase : 'idle'
  async function activate() {
    if (inFlight.current || !isActionReady(action)) return
    inFlight.current = true
    setFeedback({ phase: 'busy', contextKey })
    try {
      const next = await performAction(action)
      setFeedback({ phase: next, contextKey })
    } catch {
      setFeedback({ phase: 'failure', contextKey })
    } finally {
      inFlight.current = false
    }
  }
  return (
    <footer className="tp-footer" aria-busy={busy}>
      <p id={descriptionId} className="tp-description">{action?.description}</p>
      {action?.code != null && <pre className="tp-code"><code>{action.code}</code></pre>}
      <div className="tp-export-row">
        <button type="button" className="tl-btn tl-btn--accent tp-button tp-export"
          aria-describedby={descriptionId} disabled={busy || !isActionReady(action)} onClick={activate}>
          {busy ? 'Exporting...' : action?.label || 'Export'}
        </button>
        <span className="tp-status" role="status" aria-live="polite" aria-atomic="true">
          {busy ? 'Export in progress.' : phase === 'success' ? 'Export complete.' :
            phase === 'failure' ? 'Export failed. Please try again. Your edits are retained.' : ''}
        </span>
      </div>
    </footer>
  )
}
