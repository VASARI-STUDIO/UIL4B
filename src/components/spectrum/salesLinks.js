// Links from one page to a SECTION of another, such as /privacy#ai.
//
// Hash landing after route changes is handled centrally in App.jsx.

/**
 * Click handler wrapper for a router <Link> to `/page#section`. Lenis listens
 * for anchor clicks on window, and by the time the click bubbles there the
 * router has already pushed the new URL — so Lenis sees a same-page anchor,
 * looks for the section on the page that is still being left, and logs
 * "Target not found". The landing is landOnHash()'s job; Lenis is kept out.
 */
export function crossRouteHashClick(href, onClick) {
  if (!href.includes('#') || href.startsWith('#')) return onClick
  return (e) => { e.stopPropagation(); onClick?.(e) }
}
