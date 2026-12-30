import { useEffect, useLayoutEffect, useState } from 'react'
import PaletteLoading from './palette/board/PaletteLoading'

// The Suspense fallback for every lazy page: a skeleton of the page's top (a
// heading bar and two intro lines, where the prerendered shell puts them), and
// nothing else for the first few seconds. No centred spinner: the nav is
// already in place around it, and the bars hold the space the page will fill.
// The skeleton is static, so reduced motion needs no special case. The region
// is `aria-busy` and nothing in it takes focus.
//
// `onPending` lets App.jsx hold the footer back while the page is not in yet,
// so the footer does not sit under the skeleton and jump when the page lands.
//
// A chunk that never arrives (a stalled connection, a request that hangs
// without failing) would otherwise leave the spinner up forever, with no
// failure for the error boundary to catch. After SLOW_MS it says so, and
// offers a reload. The line is a status, so it is announced without moving
// focus. Under reduced motion the spinner is already static, so the line is
// the cue that the page is still working.
//
// `.page-loading` and `.fg-loader` stay: tests/user-sim/helpers.js waits for
// `.page-loading` to leave the document before it reads a page.
export const SLOW_LOAD_MS = 8000

export default function RouteLoading({ onPending }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), SLOW_LOAD_MS)
    return () => clearTimeout(id)
  }, [])

  // Layout effect, so the footer is gone before the first paint of the fallback.
  useLayoutEffect(() => {
    if (!onPending) return undefined
    onPending(true)
    return () => onPending(false)
  }, [onPending])

  return (
    <div className="page-loading" aria-busy="true">
      {window.location.pathname.replace(/\/+$/, '') === '/create/palette' ? <PaletteLoading /> : (
        <div className="page-loading-skel" aria-hidden="true">
          <i className="pls-h1" />
          <i className="pls-line" />
          <i className="pls-line pls-line-short" />
        </div>
      )}
      {/* Always in the document, so a screen reader is already listening when
          the text arrives. */}
      <div className="page-loading-slow" role="status">
        {slow && (
          <>
            <p>Still loading. Your connection may be slow.</p>
            <button type="button" className="btn" onClick={() => window.location.reload()}>Try again</button>
          </>
        )}
      </div>
    </div>
  )
}
