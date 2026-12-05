import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from './Icons.jsx'
import { copyText } from './exportActions.js'

export const COPIED_MS = 1500

/**
 * `copied` is true for 1.5 seconds after `copy(text)` reaches the clipboard.
 * `write(text)` is the clipboard write (resolves true when it landed).
 */
export function useCopied(write = copyText) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = useCallback(async (text) => {
    const ok = await write(text)
    if (ok) {
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), COPIED_MS)
    }
    return ok
  }, [write])
  return { copied, copy }
}

/**
 * A button's content that swaps to "Copied" without moving: both labels share one
 * grid cell, so the button keeps the width of the longer one.
 */
export function CopyLabel({ label, copied }) {
  return <span className={`gu-cp${copied ? ' gu-on' : ''}`}>
    <span className="gu-a gu-cp-in"><Icon name="copy" />{label}</span>
    <span className="gu-b gu-cp-in" aria-hidden="true"><Icon name="check" />Copied</span>
    <span className="gu-sr" role="status">{copied ? 'Copied' : ''}</span>
  </span>
}
