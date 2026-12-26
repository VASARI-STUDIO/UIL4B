import { useCallback } from 'react'

export function normalizeClipboardText(value) {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value)
  }
  return ''
}

// copy(text) writes the clipboard and says so. copy(text, { written: true }) is for a
// tool that has already written it (with its own fallback): it only says so, so one
// press never writes twice. { quiet: true } leaves out the success toast, for a
// button that says "Copied" itself; a failure still toasts. { quiet: 'all' } says nothing at
// all, for a row that shows both answers itself.
export function useClipboard(toast) {
  const copy = useCallback((text, { written = false, quiet = false } = {}) => {
    const value = normalizeClipboardText(text)
    const say = quiet === 'all' ? undefined : toast
    if (!value) {
      say?.('Nothing to copy', 'error')
      return Promise.resolve(false)
    }
    if (written) {
      say?.('Copied')
      return Promise.resolve(true)
    }
    if (typeof navigator === 'undefined' || typeof navigator.clipboard?.writeText !== 'function') {
      say?.('Clipboard is not available in this browser', 'error')
      return Promise.resolve(false)
    }
    try {
      return Promise.resolve(navigator.clipboard.writeText(value))
        .then(() => {
          if (!quiet) say?.('Copied')
          return true
        })
        .catch(() => {
          say?.('Failed to copy', 'error')
          return false
        })
    } catch {
      say?.('Failed to copy', 'error')
      return Promise.resolve(false)
    }
  }, [toast])

  return copy
}
