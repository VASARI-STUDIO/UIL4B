import { useLayoutEffect, useRef } from 'react'

// Where the colour picker sits on a phone or tablet, and how it follows the
// screen that is really visible: the part above the keyboard.

const GAP = 8
// Less than this is the browser's own bars sliding, not a keyboard.
export const KEYBOARD_MIN = 100
const SIDE_W = 280
const SIDE_MAX_H = 480
// The least height to leave under the header for scrolling.
const BODY_MIN = 180
// The most an Android browser's own bars take from the screen's height; a keyboard takes more.
const BARS_MAX = 160

const coarse = () => window.matchMedia('(pointer: coarse)').matches

// 'side': a phone on its side. 'sheet': a narrow screen. 'float': the pop-up by
// its trigger. 'inline': drawn inside its own wrapper.
export function chooseDock(portal, sheetQuery) {
  // A keyboard can leave an upright phone wider than it is tall.
  const upright = window.screen.orientation?.type.startsWith('portrait')
  if (coarse() && window.innerHeight < SIDE_MAX_H && window.innerWidth > window.innerHeight && !upright) return 'side'
  if (!portal) return 'inline'
  return window.matchMedia(sheetQuery).matches ? 'sheet' : 'float'
}

function visibleBand() {
  const view = window.visualViewport
  // Pinch zoom moves the visual viewport about; the panel stays with the page.
  if (!view || view.scale > 1.01) return { top: 0, height: window.innerHeight }
  return { top: view.offsetTop, height: view.height }
}

const PLACED = ['top', 'bottom', 'left', 'right', 'translate', 'width', 'min-width', 'max-width', 'height', 'max-height']
const force = (panel, styles) => Object.entries(styles).forEach(([name, value]) => panel.style.setProperty(name, value, 'important'))

// A header with a note and a sample under its name can fill a short panel by
// itself. There it keeps to the name and Close.
function trimHeader(panel) {
  panel.removeAttribute('data-pop-tight')
  const head = panel.querySelector('.cpk-head')
  if (head && panel.clientHeight - head.offsetHeight < BODY_MIN) panel.setAttribute('data-pop-tight', '')
}

// Brings the focused control under the sticky header. The value field travels
// with its tools row and message.
function showFocused(panel) {
  const active = document.activeElement
  if (!active || active === panel || !panel.contains(active)) return
  const head = panel.querySelector('.cpk-head')
  if (head?.contains(active)) return
  const block = active.closest('.cpk-value') || active
  const from = head ? head.getBoundingClientRect().bottom : panel.getBoundingClientRect().top
  const to = panel.getBoundingClientRect().bottom
  const box = block.getBoundingClientRect()
  if (box.top >= from && box.bottom <= to) return
  const tooTall = box.height > to - from
  // The field itself stays whole where there is hardly more room than it needs.
  const gap = Math.max(0, Math.min(4, to - from - active.offsetHeight))
  panel.scrollTop += tooTall || box.top < from ? box.top - from - gap : box.bottom - to + gap
}

// `restRef` holds the sheet's height when no keyboard is up. Returns a ref to
// call after changing it, which says whether a keyboard is up.
export function usePickerDock({ open, dock, panelRef, triggerRef, restRef }) {
  const fitRef = useRef(null)
  // An Android keyboard shows only as a page shorter than it was, so the tallest page is kept for each
  // width while the picker is open. `short` says a keyboard was up, for a turn to a width not seen before.
  const seen = useRef({ tallest: {}, short: false })
  useLayoutEffect(() => { if (!open) seen.current = { tallest: {}, short: false } }, [open])

  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!open || !panel || (dock !== 'sheet' && dock !== 'side')) return undefined
    const trigger = triggerRef.current?.getBoundingClientRect()
    // Away from the trigger, so the colour being changed stays in view.
    const edge = trigger && trigger.left + trigger.width / 2 > window.innerWidth * 0.55 ? 'left' : 'right'
    let last = ''
    let frame = 0

    const fit = () => {
      frame = 0
      const { innerWidth: across, innerHeight: down } = window
      const memory = seen.current
      const typing = panel.contains(document.activeElement) && document.activeElement.matches('input')
      const stillUp = memory.short && typing && window.screen.height - down > BARS_MAX
      memory.tallest[across] = Math.max(memory.tallest[across] ?? (stillUp ? down + KEYBOARD_MIN + 1 : 0), down)
      memory.short = coarse() && memory.tallest[across] - down > KEYBOARD_MIN
      const band = visibleBand()
      // An iPhone keyboard covers the page; an Android keyboard shortens it.
      const inset = Math.max(0, window.innerHeight - band.top - band.height)
      const keyboard = inset > KEYBOARD_MIN || memory.short
      panel.toggleAttribute('data-pop-keyboard', keyboard)
      const scrolled = panel.scrollTop

      if (dock === 'side') {
        const height = `${Math.max(0, Math.floor(band.height - GAP * 2))}px`
        const at = `max(${GAP}px, env(safe-area-inset-${edge}, 0px))`
        force(panel, {
          top: `${Math.round(band.top + GAP)}px`, bottom: 'auto',
          left: edge === 'left' ? at : 'auto', right: edge === 'right' ? at : 'auto', translate: 'none',
          width: `${SIDE_W}px`, 'min-width': '0', 'max-width': `calc(100vw - ${GAP * 2}px)`, height, 'max-height': height,
        })
      } else {
        panel.style.removeProperty('bottom')
        panel.style.removeProperty('max-height')
        panel.style.maxHeight = restRef.current
        if (keyboard) force(panel, { bottom: `${Math.round(inset)}px` })
        const foot = window.innerHeight - (Number.parseFloat(getComputedStyle(panel).bottom) || 0)
        const room = Math.max(0, Math.floor(Math.min(foot, band.top + band.height) - band.top - GAP))
        if (keyboard || panel.offsetHeight > room) force(panel, { 'max-height': `${room}px` })
      }

      // The header runs edge to edge, whatever padding a tool gives its panel.
      const pad = getComputedStyle(panel)
      panel.style.setProperty('--cpk-pad-left', pad.paddingLeft)
      panel.style.setProperty('--cpk-pad-right', pad.paddingRight)
      trimHeader(panel)
      // Measuring lets the panel grow for a moment, which would lose its place.
      panel.scrollTop = scrolled

      // Only when the space changes, so a person's own scrolling is left alone.
      const next = `${keyboard}:${Math.round(band.top)}:${Math.round(band.height)}`
      if (next !== last && (keyboard || last.startsWith('true'))) showFocused(panel)
      last = next
      return keyboard
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(fit) }

    fitRef.current = fit
    fit()
    const view = window.visualViewport
    view?.addEventListener('resize', schedule)
    view?.addEventListener('scroll', schedule)
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      view?.removeEventListener('resize', schedule)
      view?.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      // Turning the phone changes the dock, and the next one starts clean.
      PLACED.forEach((name) => panel.style.removeProperty(name))
      panel.removeAttribute('data-pop-tight')
      panel.removeAttribute('data-pop-keyboard')
      fitRef.current = null
    }
  }, [open, dock, panelRef, triggerRef, restRef])

  return fitRef
}
