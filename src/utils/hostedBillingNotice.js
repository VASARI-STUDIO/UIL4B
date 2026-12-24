import { useLayoutEffect, useSyncExternalStore } from 'react'

// A page that prints a billing notice in its own layout claims it here by the
// alert's key, and BillingBanner then leaves that one notice to the page. The
// claim lasts exactly as long as the page's copy is mounted, so a notice is
// never missing from both places.

let hostedKey = null
const listeners = new Set()

function set(key) {
  hostedKey = key
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Called by the element that prints the notice and its action. */
export function useHostBillingNotice(key) {
  // Before paint, so the banner and the page's copy are never both on screen.
  useLayoutEffect(() => {
    if (!key) return undefined
    set(key)
    return () => { if (hostedKey === key) set(null) }
  }, [key])
}

/** What to say when billing won't open: the server's own sentence where it names a next step, else ours. */
// A code alone is not enough: the sign-in library's own errors carry one too, with no HTTP status.
export const billingOpenError = (err) => (err?.status && err.code
  ? err.message
  : 'Billing could not be opened, so nothing about your plan has changed. Please try again in a moment.')

/** The key of the notice a page is showing itself, or null. */
export const useHostedBillingNotice = () => useSyncExternalStore(subscribe, () => hostedKey, () => null)
