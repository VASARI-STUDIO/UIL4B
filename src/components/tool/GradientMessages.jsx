import { useCallback, useEffect, useRef, useState } from 'react'
import ToolIcon from './ToolIcon'
import LegacyGradientsPrompt from '../LegacyGradientsPrompt'

/**
 * The page's messages show at the foot of its panel, or in a strip at the foot of a
 * phone's screen, not in the site's toast. Returns a `toast` with the same signature.
 */
export function useGradientMessages(siteToast, inPanel) {
  const [message, setMessage] = useState(null)
  const count = useRef(0)
  const toast = useCallback((text, kind = 'success', options = null) => {
    if (!inPanel) { siteToast?.(text, kind, options); return }
    count.current += 1
    setMessage({ text, kind, action: options?.action || null, passing: !!options?.passing, id: count.current })
  }, [siteToast, inPanel])
  const dismiss = useCallback(() => setMessage(null), [])
  // A `passing` message goes with the change it was about; whatever replaced it stays.
  const pass = useCallback(() => setMessage((now) => (now?.passing ? null : now)), [])
  // Errors and anything with a button stay until closed, unless it is `passing`: that one gets longer. The rest leave after 5 s.
  useEffect(() => {
    if (!message || message.kind === 'error' || (message.action && !message.passing)) return undefined
    // Not while the pointer or the keyboard is on it: Undo must not leave from under either.
    let timer
    const wait = () => {
      timer = setTimeout(() => (document.querySelector('.grd-msg:hover, .grd-msg:focus-within') ? wait() : dismiss()), message.passing ? 8000 : 5000)
    }
    wait()
    return () => clearTimeout(timer)
  }, [message, dismiss])
  return { message, toast, dismiss, pass }
}

export default function GradientMessages({ message, onDismiss, older }) {
  const error = message?.kind === 'error'
  return (
    <div className="grd-msgs">
      {/* The two regions are always mounted so a screen reader hears what arrives. */}
      <div role="status">{message && !error && <Message message={message} onDismiss={onDismiss} />}</div>
      <div role="alert">{error && <Message message={message} onDismiss={onDismiss} />}</div>
      {!message && older.waiting > 0 && (
        <div className="grd-keep">
          <LegacyGradientsPrompt count={older.waiting} busy={older.busy} onKeep={older.keep} onDismiss={older.notMine} />
        </div>
      )}
    </div>
  )
}

function Message({ message, onDismiss }) {
  const { kind, text, action } = message
  return (
    <div className={`grd-msg grd-msg--${kind}`}>
      {kind === 'error' && <ToolIcon name="warning-circle" size={16} />}
      {kind === 'success' && <ToolIcon name="check-circle" size={18} className="grd-msg-ok" />}
      <span className="grd-msg-text">{text}</span>
      {action && <button type="button" className="grd-msg-act" onClick={() => { onDismiss(); action.onAction() }}>{action.label}</button>}
      {(!action || kind === 'error' || message.passing) && (
        <button type="button" className="grd-msg-x" aria-label="Dismiss" onClick={onDismiss}><ToolIcon name="x" size={14} /></button>
      )}
    </div>
  )
}
