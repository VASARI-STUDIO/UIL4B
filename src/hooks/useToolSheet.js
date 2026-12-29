import { useEffect, useLayoutEffect, useRef } from 'react'
import useModalDialog, { focusables } from './useModalDialog.js'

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
//   keep           selector of controls left live while the rest goes inert: the
//                  scrim, so a tap on it still closes the sheet, and the toast, so
//                  a message raised from inside the sheet is still read out. A sheet
//                  that leaves part of the page in view can add a control there
//                  that still answers a tap. Pass the defaults along with it.
//   tabTo          selector of one kept control that Tab reaches too: after the sheet's
//                  last control, then round to its first. Such a sheet is not the only
//                  live thing on the screen, so its caller leaves aria-modal off.
//   returnFocusTo  a ref or element to focus on close when focus has fallen to <body>.
//   initialFocus   forwarded to useModalDialog.
//
// What goes inert: every sibling on the path from the sheet up to <body>. A sheet
// inside the preview dialog makes the rest of that dialog and the page beneath it
// inert; the dialog itself stays live around the sheet, and anything already inert
// is left as it was. The trigger and any dock are inert too; focus returns to the
// trigger when the sheet closes.
export default function useToolSheet(open, close, { ref: external, escape = true, keep = '.tl-sheet-scrim, .toast', tabTo, returnFocusTo, initialFocus } = {}) {
  const own = useRef(null)
  const inner = external || own
  const returnRef = useRef(returnFocusTo)
  const closeRef = useRef(close)
  useEffect(() => { returnRef.current = returnFocusTo; closeRef.current = close })
  // Whether the sheet is open now, for the cleanup below: it also runs when only `keep` changes (a phone turned
  // on its side), and then nothing is closing. A layout effect, so it is set before that cleanup runs.
  const openNow = useRef(open)
  useLayoutEffect(() => {
    openNow.current = open
    return () => { openNow.current = false }
  }, [open])
  const running = useRef(false)
  // What stood in <body> when the sheet opened. A dialog opened from the sheet since then lies over it, so a
  // change of `keep` (a phone turned, or its keyboard up) must leave that dialog live.
  const under = useRef(null)
  // Declared before useModalDialog on purpose: this effect runs first on open, so
  // it still sees the control that opened the sheet, and its cleanup runs first on
  // close, so the page is live again before anything tries to focus into it.
  useEffect(() => {
    if (!open) return undefined
    const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null
    const marked = []
    if (!running.current) under.current = new Set(document.body.children)
    const over = [...document.body.children].filter((el) => !under.current.has(el))
    const steppedInto = new Set()
    // A branch that holds a kept control is not made inert whole: the walk steps
    // into it and makes everything else in it inert, so only the kept control
    // (the Type Scale width pills above its half sheet) stays live.
    const shut = (el) => {
      if (el.hasAttribute('inert') || /^(SCRIPT|STYLE|LINK)$/.test(el.tagName)) return
      if (keep && el.matches(keep)) return
      if (keep && el.querySelector(keep)) { steppedInto.add(el); for (const child of el.children) shut(child); return }
      el.setAttribute('inert', '')
      marked.push(el)
    }
    for (let n = inner.current; n && n.parentElement && n !== document.body; n = n.parentElement) {
      for (const sib of n.parentElement.children) if (sib !== n && !over.includes(sib)) shut(sib)
    }
    // A tap on the page behind closes the sheet, as a scrim would. An inert
    // element is never the target of a click, so a tap that lands outside the
    // sheet reaches one of the sheet's own ancestors (or <body>), or a branch the
    // walk stepped into around a kept control, and nothing else; a kept control,
    // a colour picker's scrim or another layer above the sheet is not one of them.
    // The sheet's own scrim (.tl-sheet-scrim) closes it here too, on the click.
    const sheet = inner.current
    // Changed while open: focus that was on a control now gone or covered comes back into the sheet.
    const at = document.activeElement
    const covered = over.some((el) => el.querySelector('[role="dialog"]'))
    if (running.current && sheet && !covered && !sheet.contains(at) && (!at || at === document.body || at.closest('[inert]'))) sheet.focus({ preventScroll: true })
    running.current = true
    const scrim = (e) => e.target instanceof Element && !!e.target.closest('.tl-sheet-scrim')
    const behind = (e) => !!sheet && e.target instanceof Node && e.target !== sheet && (e.target.contains(sheet) || steppedInto.has(e.target) || scrim(e))
    const onClick = (e) => {
      if (!behind(e)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      closeRef.current?.()
    }
    // The press itself would move focus to the ancestor it landed on (a focusable
    // <main>), and the sheet would then hand focus back to nothing. Holding focus
    // where it is lets the close return it to the trigger.
    // The same holds for a kept control outside the sheet (a width pill, the
    // scrim): it answers the tap, focus stays in the sheet, and the trap and the
    // hand-back to the trigger keep working.
    const kept = (e) => !!keep && !!sheet && e.target instanceof Element && !sheet.contains(e.target) && !!e.target.closest(keep)
    const onPress = (e) => { if (behind(e) || kept(e)) e.preventDefault() }
    // On pointerdown too, so the press never moves focus before the click closes the sheet.
    document.addEventListener('pointerdown', onPress, true)
    document.addEventListener('mousedown', onPress, true)
    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('pointerdown', onPress, true)
      document.removeEventListener('mousedown', onPress, true)
      document.removeEventListener('click', onClick, true)
      for (const el of marked) el.removeAttribute('inert')
      if (openNow.current) return
      running.current = false
      // Hand focus back now, not a frame later. The opener's own focus() ran while
      // it was still inert and did nothing, and useModalDialog's restore waits a
      // frame, so a key pressed in that frame (Space on the Palette canvas means
      // randomise) would otherwise land on <body>.
      const active = document.activeElement
      const lost = !active || active === document.body || !active.isConnected || (sheet && sheet.contains(active)) || (!!tabTo && active.matches(tabTo))
      const named = returnRef.current?.current ?? returnRef.current
      const back = named?.isConnected ? named : opener
      if (lost && back?.isConnected && !back.closest('[inert]')) back.focus({ preventScroll: true })
      requestAnimationFrame(() => {
        const active = document.activeElement
        if (active && active !== document.body && active.isConnected) return
        const target = returnRef.current?.current ?? returnRef.current
        if (target?.isConnected && typeof target.focus === 'function') target.focus({ preventScroll: true })
      })
    }
  }, [open, inner, keep, tabTo])

  // On window, so it answers before useModalDialog's own trap on document. It acts only at the sheet's two ends and
  // on the control itself, so Tab inside a dialog opened from the sheet is left to that dialog.
  useEffect(() => {
    if (!open || !tabTo) return undefined
    const onKey = (e) => {
      if (e.key !== 'Tab') return
      const sheet = inner.current
      const extra = document.querySelector(tabTo)
      if (!sheet || !extra || extra.offsetParent === null) return
      const stops = focusables(sheet)
      const at = document.activeElement
      let next = null
      if (at === extra) next = e.shiftKey ? stops[stops.length - 1] : stops[0]
      else if (e.shiftKey ? at === stops[0] || at === sheet : at === stops[stops.length - 1]) next = extra
      if (!next) return
      e.preventDefault()
      e.stopImmediatePropagation()
      next.focus({ preventScroll: next === extra })
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, tabTo, inner])

  useModalDialog(close, { enabled: open, escape, initialFocus, ref: inner })
  return inner
}
