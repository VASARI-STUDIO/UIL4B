import { useEffect, useRef } from 'react'
import useModalDialog from './useModalDialog.js'

// A tool's bottom sheet (phone and tablet) as a real modal while it is open:
// a focus trap, focus moved in on open and handed back on close, the page scroll
// locked (all useModalDialog), and everything outside the sheet inert.
//
//   useToolSheet(open && phone, close, { ref: popRef })      // share an existing ref
//   <div ref={popRef} role="dialog" aria-modal="true" aria-label="…" tabIndex={-1}>
//
// The caller still renders role="dialog", aria-modal and the name (aria-labelledby
// or aria-label). A sheet that is an inline panel on desktop passes `open && phone`,
// so it is never a modal and nothing goes inert there.
//
// Options
//   ref            an existing ref object to use as the sheet ref (a popover's popRef).
//   escape         false when another owner already answers Escape for this sheet:
//                  a popover's handler, or the preview dialog's escape stack
//                  (components/palette/escapeLayer.js). Exactly one owner each, so a
//                  sheet never closes twice on one key. Default true: useModalDialog's
//                  own stack, whose newest dialog answers first, so a sheet opened
//                  inside the preview dialog closes before it.
//   keep           selector of siblings left live while the rest goes inert: the
//                  scrim, so a tap on it still closes the sheet, and the toast, so
//                  a message raised from inside the sheet is still read out.
//   returnFocusTo  a ref or element to focus on close when focus has fallen to <body>.
//   initialFocus   forwarded to useModalDialog.
//
// What goes inert: every sibling on the path from the sheet up to <body>. A sheet
// inside the preview dialog makes the rest of that dialog and the page beneath it
// inert; the dialog itself stays live around the sheet, and anything already inert
// is left as it was. The trigger and any dock are inert too; focus returns to the
// trigger when the sheet closes.
export default function useToolSheet(open, close, { ref: external, escape = true, keep = '.tl-sheet-scrim, .toast', returnFocusTo, initialFocus } = {}) {
  const inner = useModalDialog(close, { enabled: open, escape, initialFocus, ref: external })
  const returnRef = useRef(returnFocusTo)
  const closeRef = useRef(close)
  useEffect(() => { returnRef.current = returnFocusTo; closeRef.current = close })
  useEffect(() => {
    if (!open) return undefined
    const marked = []
    for (let n = inner.current; n && n.parentElement && n !== document.body; n = n.parentElement) {
      const parent = n.parentElement
      for (const sib of parent.children) {
        if (sib === n || sib.hasAttribute('inert') || /^(SCRIPT|STYLE|LINK)$/.test(sib.tagName)) continue
        if (keep && sib.matches(keep)) continue
        sib.setAttribute('inert', '')
        marked.push(sib)
      }
    }
    // A tap on the page behind closes the sheet, as a scrim would. An inert
    // element is never the target of a click, so a tap that lands outside the
    // sheet reaches one of the sheet's own ancestors (or <body>) and nothing else;
    // a colour picker's scrim or another layer above the sheet is not one of them.
    const sheet = inner.current
    const behind = (e) => !!sheet && e.target instanceof Node && e.target !== sheet && e.target.contains(sheet)
    const onClick = (e) => {
      if (!behind(e)) return
      e.preventDefault()
      e.stopPropagation()
      closeRef.current?.()
    }
    // The press itself would move focus to the ancestor it landed on (a focusable
    // <main>), and the sheet would then hand focus back to nothing. Holding focus
    // where it is lets the close return it to the trigger.
    const onPress = (e) => { if (behind(e)) e.preventDefault() }
    document.addEventListener('mousedown', onPress, true)
    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('mousedown', onPress, true)
      document.removeEventListener('click', onClick, true)
      for (const el of marked) el.removeAttribute('inert')
      requestAnimationFrame(() => {
        const active = document.activeElement
        if (active && active !== document.body && active.isConnected) return
        const target = returnRef.current?.current ?? returnRef.current
        if (target?.isConnected && typeof target.focus === 'function') target.focus({ preventScroll: true })
      })
    }
  }, [open, inner, keep])

  return inner
}
