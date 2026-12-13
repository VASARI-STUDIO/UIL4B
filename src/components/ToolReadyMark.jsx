import { useEffect } from 'react'

// Measurement only. Routes with a prerendered boot shell (/create/*, /plans,
// /learn) paint a placeholder first, so LCP there can land on the placeholder
// and understate the wait for the real page. This renders as a sibling of the
// route inside the same Suspense boundary: React does not commit (or run the
// effects of) a boundary's children while a lazy page inside it is still
// suspended, so the mark fires when the page itself has mounted.
// Read it with performance.getEntriesByName('tool-ready').
const BOOT_SHELL_ROUTE = /^\/(create(\/|$)|plans(\/|$)|learn(\/|$))/

export default function ToolReadyMark({ pathname }) {
  const applies = BOOT_SHELL_ROUTE.test(pathname || '')
  useEffect(() => {
    if (!applies || typeof performance === 'undefined' || !performance.mark) return
    try { performance.mark('tool-ready', { detail: { path: pathname } }) } catch { /* measurement must never throw */ }
  }, [applies, pathname])
  return null
}
