import MenuSelect from './tool/MenuSelect'
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import usePopover, { popoverGridTarget, topObstruction } from '../hooks/usePopover'
import { useClipboard } from '../hooks/useClipboard'
import useMediaQuery from '../hooks/useMediaQuery'
import { getLenis } from '../hooks/useSmoothScroll'
import { COLOR_FORMATS, formatColor, normalizeHex, parseColor, readNotation, writeNotation } from '../utils/colorFormats'
import { buildPickerPresets } from '../utils/pickerPresets'
import { addRecentColor, getRecentColors } from '../utils/recentColors'
import { useProject } from '../contexts/ProjectContext'
import { lockScroll } from '../utils/scrollLock'
import '../styles/deferred/colour-picker.css'
import ToolIcon from './tool/ToolIcon'
import { useCloseOnBack } from '../hooks/useCloseOnBack'
import { KEYBOARD_MIN, chooseDock, usePickerDock } from '../hooks/usePickerDock'

// ── ColorPickerPop ────────────────────────────────────────────────────────────
// THE colour input for this app. Not "a shared component available to surfaces
// that want it" — the only one. Every place a person picks a colour in UIL4B
// opens this panel: the palette seed, the swatch editor, gradient stops in both
// generators, the icon colour, the tint ramps, the contrast pair, the JPEG
// matte, the UI-system seed and the homepage workbench.
//
// One picker that matches the app's UI, used for every colour input.
// Before that was done this component had THREE call sites and there were NINE live
// `<input type="color">` elsewhere, so the same act — choose a colour — looked
// and behaved differently depending on which tool you were standing in. A native
// colour input cannot be styled, cannot offer the app's shared recents, and
// opens the operating system's picker, which is the least "part of this app" a
// control can possibly be.
//
// Controlled: emits normalised lowercase `#rrggbb` through onChange on every
// committed change.
//
// Dismissal, focus and edge-flipping come from usePopover — the one popover
// contract shared with the nav popovers and the tool micro-menus. Routing
// through it is also what gives this panel #316's scroll containment for free.
//
// ─────────────────────────────────────────────────────────────────────────────
// WHAT IS HERE, AND WHAT IS NOT
// ─────────────────────────────────────────────────────────────────────────────
// The wishlist for this panel was solid / gradient / image tabs, an SV field,
// hue and alpha sliders, a format dropdown and saved swatches.
//
// The SV field, hue slider and preset swatches already existed. Added since:
//
//   FORMAT DROPDOWN — hex / rgb / hsl / oklch. A LENS, not a second value: the
//   component still emits `#rrggbb` whatever is on screen. Widening the emit
//   contract is a much larger change than a display preference earns, and every
//   consumer would have to be taught to read it. Squarespace, Hex and Zoho all
//   place the notation control immediately beside the value field, which is
//   where ours already was — that reference changed nothing, and saying so is
//   the point of looking. The choice is remembered on this browser and shared by
//   every picker (utils/colorFormats.js), because it is how someone reads colour,
//   not a setting of one tool.
//
//   COPY — the value as shown, in the notation on screen, from a button under the
//   field. The notation, eyedropper and Copy sit in one tools row that shrinks
//   and never wraps, so a phone sheet keeps its single-line toolbar.
//
//   GRIDS — each swatch grid is ONE Tab stop with the arrow keys moving inside
//   it, so a keyboard user does not tab through thirty swatches to leave. Arrows
//   move focus only: selection writes to the shared Recent list, and browsing
//   must not.
//
//   SAVED SWATCHES — the last twelve colours committed from ANY picker in the
//   app, shared across surfaces (utils/recentColors.js). A colour you just
//   mixed is one you are likely to want in the next tool, and matching it again
//   by eye is the tedious part of building a system. Now that every surface
//   routes through here, that list finally spans the whole app rather than
//   three tools of it.
//
//   The list is written at the four SETTLE boundaries, and two of them were
//   missing at first: the pad recorded a pointer
//   release but not an arrow-key release, and the hue strip recorded nothing at
//   all. A keyboard user could mix a colour and watch the Recent grid stay
//   empty; so could anyone who only moved hue. See the note on `commit`.
//
//   EYEDROPPER — a later addition, and it is here
//   rather than in the declined list below because of the emit contract, not
//   taste: `EyeDropper.open()` resolves to an opaque `sRGBHex`, which is already
//   exactly what this component emits. Every one of the twelve consumers can
//   store the result unchanged. It is feature-detected and simply ABSENT outside
//   Chromium rather than present and broken, and it is never the only route to a
//   colour — the pad, the field and the swatches all still work without it.
//
// NOT HERE, and both omissions are the same decision rather than an oversight.
// The call-site count that argued it has gone from three to twelve, which
// STRENGTHENS the argument rather than weakening it: a control none of them can
// consume is dead code that merely looks finished, now on twelve surfaces.
//
//   ALPHA SLIDER. Nothing downstream can store an alpha. A gradient STOP is
//   `{ color, position }` and its alpha would have to reach gradientCss,
//   gradientSvg, every export format, the saved-gradient shape and the library
//   data before it meant anything. A PALETTE swatch is worse than unsupported —
//   the contrast maths, the tint scales and the exports all assume an opaque
//   colour, so a translucent one would not be a nicer colour, it would be a
//   corrupt palette. The tint ramps and the contrast checker joined as call
//   sites in this pass and both are pure opaque-colour maths, as is the JPEG
//   matte, which exists precisely BECAUSE the format has no alpha.
//   `formatColor` in utils/colorFormats.js already carries alpha and is tested
//   for it, so the day a stop model can hold one, the slider is a small change.
//   Transparent gradient stops are their own feature.
//
//   SOLID / GRADIENT / IMAGE TABS. Nothing can consume a gradient or an image
//   from here either. Note the shape of the call sites: two of them ARE gradient
//   stops, and a stop cannot itself be a gradient. Which surface should take a
//   gradient or image fill is product direction, not a defect, so it is raised
//   as a product question rather than guessed at here.
//
// tests/user-sim/35-colour-picker.spec.js asserts the ABSENCE of both — by
// visible text AND by role, so neither a tab strip nor a bare alpha track can
// reappear without someone deciding to add one.

function hexToHsv(hex) {
  const n = normalizeHex(hex) || '#000000'
  const r = parseInt(n.slice(1, 3), 16) / 255
  const g = parseInt(n.slice(3, 5), 16) / 255
  const b = parseInt(n.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s: max === 0 ? 0 : d / max, v: max }
}

function hsvToHex({ h, s, v }) {
  const c = v * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = v - c
  let r, g, b
  if (h < 60) [r, g, b] = [c, x, 0]
  else if (h < 120) [r, g, b] = [x, c, 0]
  else if (h < 180) [r, g, b] = [0, c, x]
  else if (h < 240) [r, g, b] = [0, x, c]
  else if (h < 300) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  const to2 = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0')
  return `#${to2(r)}${to2(g)}${to2(b)}`
}

// The keys that MOVE each control, and therefore the only ones whose release is
// a finished choice. Tab and Escape raise keyup on these elements too, and
// recording on those would put a colour nobody picked at the head of the shared
// list — including on a panel that was opened and abandoned.
const PAD_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])
const HUE_KEYS = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown',
])

// The shortest a phone sheet is made to keep its trigger in view: the header,
// the pad, the hue strip, the hex row and the tools row still fit (about 361px),
// and the rest scrolls under the pinned header.
const SHEET_MIN_H = 368

// How long the Copy button says "Copied" before it says "Copy" again.
const COPIED_MS = 1500

// The picker confirms a copy on its own button, not through the app toast: the
// toast can sit under the phone sheet and its scrim.
const NOOP = () => {}

// "Press Ctrl+C" is wrong on an Apple keyboard. Read only when the hint shows.
const copyKeyName = () => (
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgentData?.platform ?? navigator.platform ?? '')
    ? '⌘C' : 'Ctrl+C'
)

// On a phone the portalled panel is a bottom sheet (global.css, the same width
// the notation sheet switches at) rather than a popover hung off its trigger.
const SHEET_QUERY = '(max-width: 767px)'
// A tool with its own sheet width keeps that sheet on a phone on its side too.
const dockFor = (portal, query) => (portal && query !== SHEET_QUERY && window.matchMedia(query).matches ? 'sheet' : chooseDock(portal, SHEET_QUERY))

// A restrained set: the app's neutral ramp, then a few muted hues.
const DEFAULT_SWATCHES = [
  '#0f0f10', '#50504a', '#8c897e', '#dad8cf', '#f2f1ec',
  '#b3261e', '#c2570c', '#ca8a04', '#16a34a', '#7a4bc2',
]

export default function ColorPickerPop({
  value,
  onChange,
  onClose,
  ariaLabel = 'Custom colour',
  // The heading's own words, when the full name is too long for it.
  title = null,
  swatches = DEFAULT_SWATCHES,
  // The section's name is BOTH the visible label and the listbox's accessible
  // name. It used to be "Presets" on screen and "Preset colours" to a screen
  // reader, which is two names for one thing.
  swatchesLabel = 'Preset colours',
  // Optional { hex: name }: shown under each preset and read out before its code.
  swatchNames,
  disabled = false,
  onDisabledClick,
  triggerClassName = '',
  triggerChildren,
  // Extra attributes for the trigger button, spread last. The icon customiser uses
  // it to make the trigger one radio of its colour group (role, aria-checked,
  // tabIndex, data attributes), so a caller can fit the picker into a larger control.
  triggerProps,
  // For a tool that restyles its own picker's panel; a portalled panel sits
  // outside the tool's wrapper, so a descendant selector cannot reach it.
  popClassName = '',
  // The phone sheet's scrim and its way out, for a tool that must keep the page behind it lit.
  scrimClassName = '',
  closeLabel = 'Close',
  // The widths at which the portalled panel is a bottom sheet. A tool that widens it brings the sheet's styles for those widths.
  sheetQuery = SHEET_QUERY,
  // For a picker opened over another window: Back closes the picker at every size, not the window under it.
  backCloses = false,
  // A line under the title about the colour being picked, and a number the caller bumps when it sets `value` itself.
  note,
  seedKey,
  // What the colour does, kept in the heading while the panel covers it (a contrast ratio, say).
  headNote = null,
  // Close with an X at every size, for a tool whose other windows do.
  closeX = false,
  keepTyped = false, // a code that can't be read stays in the field to be fixed, instead of snapping back
  portal = false,
  // From a tool's side column on a wide screen: open beside the column, not over its controls.
  beside = false,
}) {
  const [open, setOpen] = useState(false)
  const [format, setFormat] = useState(readNotation)
  const [recents, setRecents] = useState(getRecentColors)
  // The working design's palette and semantic colours, offered as presets. The
  // picker can sit outside a project provider, where there is nothing to offer.
  const design = useProject()?.design
  const designColours = design?.palette?.colors
  const designStates = design?.states
  // A caller that brings its own preset list has already named its colours, so
  // those are not repeated; the stock list is generic and does not count.
  const shown = swatches === DEFAULT_SWATCHES ? undefined : swatches
  const projectGroups = useMemo(
    () => buildPickerPresets({ palette: designColours, states: designStates, exclude: shown }),
    [designColours, designStates, shown],
  )
  // useId, not a counter: two pickers can be open at once (a gradient has a
  // stop picker per stop) and a duplicated id would point every label at the
  // first list.
  const ids = useId()
  const current = normalizeHex(value) || '#000000'
  // hsv is the working state while the popover is open — it preserves hue when
  // the colour passes through black/white (where hue is lost in hex round-trips).
  const [hsv, setHsv] = useState(() => hexToHsv(current))
  const [hexText, setHexText] = useState(current)
  // True after a typed value could not be read. The field has already snapped
  // back to the last good colour; this keeps the reason on screen until the next
  // value that does parse.
  const [hexError, setHexError] = useState(false)
  // Counts refusals, so a second refusal in a row is still announced: the hint
  // text is the same both times and a live region stays silent for a repeat.
  const [refusals, setRefusals] = useState(0)
  // Copy: the label state, what a screen reader is told, and the fallback hint
  // when the clipboard refused. `copySeq` lets a write that finishes after the
  // panel closed be ignored, and `badPress` remembers that the press began on text
  // that would not parse (the field blurs, and refuses it, before the click).
  const [copied, setCopied] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const [copyFailed, setCopyFailed] = useState(false)
  const copyTimer = useRef(0)
  const copySeq = useRef(0)
  const badPress = useRef(false)
  // With `keepTyped`: whether a press on the panel is what moves focus, and the field as it now stands (see leaveField).
  const pressing = useRef(false)
  const field = useRef({ text: '', refused: false })
  const copyText = useClipboard(NOOP)
  const coarse = useMediaQuery('(pointer: coarse)')
  // Which swatch holds the grid's one Tab stop, per grid, by colour rather than
  // position so it survives the list reordering. Cleared each time the panel opens.
  const [roving, setRoving] = useState({})
  const padRef = useRef(null)
  const fieldRef = useRef(null)
  const draggingRef = useRef(false)

  // onClose is the "that pick is finished" boundary, and it is the popover's
  // equivalent of the native control's `change` event (onChange being its
  // `input`). ColorStudio's "+ Add" card needs exactly that signal to know one
  // pick has ended and the next should append a new swatch rather than keep
  // rewriting the last one.
  // Copy is over when the panel goes: stop the timer, drop a write still in
  // flight, and start the next open on "Copy".
  const resetCopy = useCallback(() => {
    copySeq.current += 1
    window.clearTimeout(copyTimer.current)
    setCopied(false)
    setCopyStatus('')
    setCopyFailed(false)
  }, [])
  useEffect(() => () => { copySeq.current += 1; window.clearTimeout(copyTimer.current) }, [])
  const close = useCallback(() => { setOpen(false); setHexError(false); resetCopy(); onClose?.() }, [onClose, resetCopy])
  // Land on the saturation/value pad, not the panel: this popover's whole
  // purpose is that one control, and anything else costs a keyboard user a tab
  // every single time they open it.
  //
  // A portalled panel is placed in viewport coordinates, so scrolling the trigger
  // away would leave it clamped under the nav; it closes instead. A sheet stays
  // put on purpose, so it is exempt.
  const phone = useMediaQuery(SHEET_QUERY)
  // Chosen as the picker opens and kept until the width changes: a keyboard
  // shortens the screen, and moving the panel then would drop its focus.
  const [held, setHeld] = useState({ dock: 'inline', width: 0, host: null })
  const dock = open ? held.dock : 'inline'
  const sheet = dock === 'sheet'
  const side = dock === 'side'
  const portalled = dock !== 'inline'
  const portalRef = useRef(portal)
  useEffect(() => { portalRef.current = portal }, [portal])
  useEffect(() => {
    if (!open) return undefined
    let timer = 0
    const rotate = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const width = window.innerWidth
        setHeld((was) => (was.width === width ? was : { ...was, dock: dockFor(portalRef.current, sheetQuery), width }))
      }, 50)
    }
    window.addEventListener('resize', rotate)
    return () => { window.clearTimeout(timer); window.removeEventListener('resize', rotate) }
  }, [open, sheetQuery])
  const scrimRef = useRef(null)
  const { triggerRef, popRef } = usePopover(open, close, {
    initialFocus: '.cpk-pad', portalled, closeWhenAnchorLeaves: dock === 'float', rovingTab: true, openAtTop: true,
  })
  // Back hands the focus to the colour it was opened from, as Done and Escape do.
  const closeByBack = useCallback(() => { triggerRef.current?.focus({ preventScroll: true }); close() }, [triggerRef, close])
  useCloseOnBack(open && (phone || side || backCloses), closeByBack)
  const restRef = useRef('')
  const fitRef = usePickerDock({ open, dock, panelRef: popRef, triggerRef, restRef })

  useLayoutEffect(() => {
    if (!open || !portalled) return
    // A portalled picker must clear every stacking context around its trigger.
    let layer = 130
    for (let node = triggerRef.current; node; node = node.parentElement) {
      layer = Math.max(layer, (Number.parseInt(getComputedStyle(node).zIndex, 10) || 0) + 1)
    }
    popRef.current?.style.setProperty('--cpk-layer', String(layer))
    // Its own height, for a tool that keeps a tall picker on the screen.
    popRef.current?.style.setProperty('--cpk-h', `${popRef.current.scrollHeight}px`)
    // The scrim sits one layer under the panel, so it carries the same number.
    scrimRef.current?.style.setProperty('--cpk-layer', String(layer))
  }, [open, portalled, popRef, triggerRef, dock])

  // A sheet is modal in effect: it dims the page and a tap outside closes it, so
  // the page behind must not scroll under a finger that misses the panel.
  useEffect(() => {
    if (!open || (!sheet && !side)) return undefined
    return lockScroll()
  }, [open, sheet, side])

  // A panel that is shorter than its content scrolls, and a scrolling panel that
  // looks complete is the bug: a half-visible preset row reads as the end of the
  // list. `data-more` is set while content remains below the fold, and the
  // stylesheet draws a fade at the bottom edge for exactly that state.
  useLayoutEffect(() => {
    const panel = popRef.current
    if (!open || !panel) return undefined
    const update = () => {
      const more = panel.scrollHeight - panel.scrollTop - panel.clientHeight > 2
      if (panel.hasAttribute('data-more') !== more) panel.toggleAttribute('data-more', more)
    }
    update()
    panel.addEventListener('scroll', update, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(panel)
    return () => {
      panel.removeEventListener('scroll', update)
      observer?.disconnect()
    }
  }, [open, popRef, recents.length, projectGroups.length, dock])

  // The sheet is pinned to the bottom edge, and a trigger that happens to sit in
  // the lower half of the page would be under it. Lift the page by just enough to
  // bring the trigger into the clear space above the sheet — never past the
  // fixed chrome at the top, and not at all when it already clears. Where the
  // page cannot lift that far (a trigger near the top of a short page), the
  // sheet is made shorter instead, down to SHEET_MIN_H, and scrolls inside.
  useLayoutEffect(() => {
    const panel = popRef.current
    const trigger = triggerRef.current
    // Only the phone sheet lifts the page: a tool's wider sheet sizes itself.
    if (!open || !sheet || !phone || !panel || !trigger) return undefined
    // With a keyboard up the sheet rests on it, and the page stays where it is.
    const view = window.visualViewport
    if (view && window.innerHeight - view.offsetTop - view.height > KEYBOARD_MIN) return undefined
    restRef.current = ''
    fitRef.current?.()
    let second = 0
    const bottomOf = () => Number.parseFloat(getComputedStyle(panel).bottom) || 0
    const frame = requestAnimationFrame(() => {
      // Worked out from the CSS position, not getBoundingClientRect: the sheet is
      // still mid-way through its entry transform on the first frame.
      const sheetTop = window.innerHeight - bottomOf() - panel.offsetHeight
      const box = trigger.getBoundingClientRect()
      const lift = Math.min(box.bottom + 12 - sheetTop, box.top - topObstruction() - 8)
      if (lift > 0) {
        const lenis = getLenis()
        // `force`: the sheet has locked the page, which stops Lenis.
        if (lenis) lenis.scrollTo(lenis.scroll + lift, { immediate: true, force: true })
        else window.scrollBy({ top: lift, behavior: 'instant' })
      }
      second = requestAnimationFrame(() => {
        const room = window.innerHeight - bottomOf() - (trigger.getBoundingClientRect().bottom + 12)
        if (room < panel.offsetHeight) restRef.current = `${Math.max(SHEET_MIN_H, Math.floor(room))}px`
        fitRef.current?.()
      })
    })
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(second) }
  }, [open, sheet, phone, popRef, triggerRef, fitRef, recents.length, projectGroups.length])

  const renderPopover = panel => portalled ? createPortal(panel, held.host || document.body) : panel

  // Re-seed the working state each time the popover opens (or the outside value
  // changes while closed) so it always starts from the live colour.
  useEffect(() => {
    if (!open && !draggingRef.current) {
      setHsv(hexToHsv(current))
      setHexText(formatColor(current, format))
    }
  }, [current, open, format])
  const seeded = useRef(seedKey)
  useEffect(() => {
    if (seeded.current === seedKey) return
    seeded.current = seedKey
    setHsv(hexToHsv(current))
    setHexText(formatColor(current, format))
  }, [seedKey, current, format])

  // Dragging the pad fires this on every pointermove, so the recents list is
  // NOT written here — it would fill with twelve shades of one drag. It is
  // written at the SETTLE BOUNDARIES instead: pointer release, arrow-key
  // release, a swatch press, an eyedropper pick and a typed value — the moments
  // a colour was actually chosen rather than passed through.
  //
  // [colour-picker-ui] Those boundaries used to cover only the pad's POINTER
  // release. Two whole routes to a colour therefore never reached the shared
  // list: mixing on the pad with the arrow keys, and moving the hue slider by
  // any means at all. So the saved-swatches feature this item shipped was
  // unreachable for a keyboard user, and unreachable for anyone who adjusted
  // only hue — the list stayed empty while the colour visibly changed. The fix
  // is to give the hue strip and the pad's keyboard the same release boundary
  // the pad's pointer already had, rather than to widen `commit` (which fires
  // per pixel of drag and would reintroduce the twelve-shades problem).
  const commit = (next) => {
    setHsv(next)
    const hex = hsvToHex(next)
    setHexText(formatColor(hex, format))
    setHexError(false)
    onChange?.(hex)
  }

  const remember = useCallback((hex) => {
    const stored = normalizeHex(hex)
    if (stored) setRecents(addRecentColor(stored))
  }, [])

  // One committed choice, wherever it came from: a swatch, a typed value or the
  // screen. Every route has to move the pad, rewrite the field, emit and
  // remember — and writing that out three separate times is how two of the
  // three ended up subtly different from each other.
  const selectColor = (hex) => {
    setHsv(hexToHsv(hex))
    setHexText(formatColor(hex, format))
    setHexError(false)
    onChange?.(hex)
    remember(hex)
  }

  const padPointer = (e) => {
    const pad = padRef.current
    if (!pad) return
    const rect = pad.getBoundingClientRect()
    const s = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    const v = 1 - Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))
    commit({ h: hsv.h, s, v })
  }

  const hueHex = useMemo(() => hsvToHex({ h: hsv.h, s: 1, v: 1 }), [hsv.h])
  const liveHex = hsvToHex(hsv)

  // Only ever read while the panel is OPEN, which cannot happen before a click,
  // which cannot happen during the prerender — so this needs no effect (and no
  // set-state-in-effect) and cannot produce a hydration mismatch.
  const canSampleScreen = open && typeof window !== 'undefined' && 'EyeDropper' in window

  const sampleScreen = async () => {
    try {
      const { sRGBHex } = await new window.EyeDropper().open()
      const hex = normalizeHex(sRGBHex)
      if (hex) selectColor(hex)
    } catch {
      // Dismissing the eyedropper rejects. That is a person changing their
      // mind, not a fault, and it must not surface as one.
    }
  }

  // Accepts hex, rgb() or hsl() whatever the dropdown says — someone pasting a
  // colour out of devtools should not have to change a setting first. An
  // unreadable value snaps back rather than clearing, so a typo never destroys
  // the colour that was already chosen.
  const refuse = () => {
    if (!keepTyped) setHexText(formatColor(liveHex, format))
    setHexError(true)
    setRefusals(n => n + 1)
  }
  const applyTypedColor = () => {
    // Untouched text is not a new choice. OKLCH and HSL text is rounded, so
    // re-reading it would nudge the colour and add a near-copy to Recent every
    // time someone tabbed through the field.
    if (hexText === formatColor(liveHex, format)) return
    const parsed = parseColor(hexText)
    if (!parsed) { refuse(); setCopyFailed(false); return }
    // `parsed.alpha` is deliberately discarded. Pasting `#ff000080` or
    // `rgb(255 0 0 / .5)` sets the COLOUR and drops the transparency, because
    // nothing downstream can store one — see the note at the top. Silently
    // keeping it would produce a value the next export could not represent.
    selectColor(parsed.hex)
  }

  // Leaving the field for another control on the panel. The message, and a new Recent colour, both take
  // room, which would move that control from under the press; so they wait until the press has ended.
  useEffect(() => { field.current = { text: hexText, refused: hexError } }, [hexText, hexError])
  const leaveField = () => {
    if (!keepTyped || !pressing.current) { applyTypedColor(); return }
    if (hexText === formatColor(liveHex, format)) return
    const typed = hexText
    const parsed = parseColor(typed)
    if (parsed) commit(hexToHsv(parsed.hex))
    const ends = ['pointerup', 'mouseup', 'pointercancel']
    const settle = () => {
      ends.forEach((end) => window.removeEventListener(end, settle, true))
      window.setTimeout(() => {
        if (!popRef.current) return
        if (parsed) remember(parsed.hex)
        else if (field.current.text === typed && !field.current.refused) refuse()
      }, 30)
    }
    ends.forEach((end) => window.addEventListener(end, settle, true))
  }
  const notePress = keepTyped ? () => { pressing.current = true; window.setTimeout(() => { pressing.current = false }, 0) } : undefined

  // Copies the value on screen. Text edited but not yet committed is committed
  // first, the way Enter would; text that will not parse copies nothing and gets
  // the same refusal as Enter. Never recorded in Recent: copying is not choosing.
  const copyValue = async () => {
    if (badPress.current) { badPress.current = false; return }
    let hex = liveHex
    if (hexText !== formatColor(liveHex, format)) {
      const parsed = parseColor(hexText)
      if (!parsed) { refuse(); return }
      hex = parsed.hex
      selectColor(hex)
    }
    const text = formatColor(hex, format)
    const seq = ++copySeq.current
    const ok = await copyText(text)
    if (seq !== copySeq.current) return
    window.clearTimeout(copyTimer.current)
    if (ok) {
      setCopyFailed(false)
      setHexError(false)
      setCopied(true)
      setCopyStatus(`Copied ${text}`)
      copyTimer.current = window.setTimeout(() => { setCopied(false); setCopyStatus('') }, COPIED_MS)
    } else {
      // The clipboard refused (a blocked permission, an insecure page). Hand the
      // job to the person: the value is selected, one keystroke from copied.
      setCopyFailed(true)
      fieldRef.current?.focus()
      fieldRef.current?.select()
    }
  }

  // One Tab stop per grid: the swatch last focused this open, else the selected
  // one, else the first. `key` names the grid; `items` are its colours in order.
  const stopAt = (key, items) => {
    const picked = items.indexOf(roving[key])
    if (picked >= 0) return picked
    const selected = items.indexOf(liveHex)
    return selected >= 0 ? selected : 0
  }

  // Arrows, Home and End move focus inside a grid and never select. The column
  // count is read now, not assumed: five in the popover, auto-fill in the sheet.
  const gridKeyDown = (e) => {
    const grid = e.currentTarget
    const buttons = Array.from(grid.querySelectorAll('button'))
    const at = buttons.indexOf(document.activeElement)
    if (at < 0) return
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length
    const next = popoverGridTarget(e.key, at, buttons.length, cols)
    if (next < 0) return
    e.preventDefault()
    buttons[next].focus()
  }

  const swatchGrid = (list, gridKey, labelledBy) => {
    const stop = stopAt(gridKey, list)
    return (
      <div className="cpk-swatches" role="listbox" aria-labelledby={labelledBy} data-roving="" onKeyDown={gridKeyDown}>
        {list.map((sw, i) => (
          <button
            key={sw}
            type="button"
            role="option"
            aria-selected={sw === liveHex}
            className={`cpk-swatch${sw === liveHex ? ' is-active' : ''}`}
            style={{ background: sw }}
            aria-label={gridKey === 'presets' && swatchNames?.[sw] ? `${swatchNames[sw]}, ${sw}` : sw}
            title={sw}
            data-name={gridKey === 'presets' ? swatchNames?.[sw] : undefined}
            tabIndex={i === stop ? 0 : -1}
            onFocus={() => setRoving((r) => (r[gridKey] === sw ? r : { ...r, [gridKey]: sw }))}
            onClick={() => selectColor(sw)}
          />
        ))}
      </div>
    )
  }

  // The project's own colours. Plain "use this colour" buttons that report their
  // state with aria-pressed, each named for where the colour came from, rather
  // than options of the listbox above.
  const presetGroup = (group) => {
    const stop = stopAt(group.id, group.items.map((item) => item.hex))
    return (
      <div className="cpk-section" key={group.id}>
        <p className="cpk-section-label" id={`${ids}-${group.id}`}>{group.label}</p>
        <div className="cpk-presets" role="group" aria-labelledby={`${ids}-${group.id}`} data-roving="" onKeyDown={gridKeyDown}>
          {group.items.map((item, i) => (
            <button
              key={item.hex}
              type="button"
              className="cpk-preset"
              aria-pressed={item.hex === liveHex}
              aria-label={item.label}
              title={item.label}
              tabIndex={i === stop ? 0 : -1}
              onFocus={() => setRoving((r) => (r[group.id] === item.hex ? r : { ...r, [group.id]: item.hex }))}
              onClick={() => selectColor(item.hex)}
            >
              <span className="cpk-preset-chip" style={{ background: item.hex }} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="cpk-wrap">
      <button
        type="button"
        className={`cpk-trigger${triggerClassName ? ` ${triggerClassName}` : ''}`}
        ref={triggerRef}
        id={`${ids}-trigger`}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-disabled={disabled}
        data-pop-open={open ? '' : undefined}
        {...triggerProps}
        onClick={(e) => {
          // Stay a real (not natively disabled) button when locked so a click
          // still reaches onDisabledClick — the Pro gate wants to raise its modal.
          if (disabled) { onDisabledClick?.(); return }
          setRoving({})
          resetCopy()
          if (!open) {
            // The notation is shared between pickers, so read it on every open:
            // another picker on the page may have changed it since this mounted.
            const notation = readNotation()
            setFormat(notation)
            setHexText(formatColor(current, notation))
            // A picker drawn inline inside a modal stays inside it when it moves aside.
            const host = portal ? null : e.currentTarget.closest('[aria-modal="true"]')
            setHeld({ dock: dockFor(portal, sheetQuery), width: window.innerWidth, host })
          }
          setOpen((o) => !o)
        }}
      >
        {triggerChildren || (
          <span className="cpk-trigger-chip" style={{ background: current }} aria-hidden="true" />
        )}
      </button>

      {open && renderPopover(
        <>
        {/* Phone sheet only: the dimmed page behind it, the same scrim the notation
            sheet draws. usePopover skips presses on `data-pop-scrim` that matches the
            panel id, so the press reaches this click handler instead of closing the
            sheet on pointer-down and letting the tap fall through to the page. */}
        {(sheet || side) && (
          <div ref={scrimRef} className={`menu-select-scrim cpk-scrim${side ? ' cpk-scrim--side' : ''}${scrimClassName ? ` ${scrimClassName}` : ''}`} aria-hidden="true" data-pop-scrim={`${ids}-pop`}
            onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); close() }} />
        )}
        <div id={`${ids}-pop`} className={`pop cpk-pop${popClassName ? ` ${popClassName}` : ''}`} data-pop-fixed={sheet || dock === 'float' || undefined}
          data-pop-dock={side ? 'side' : undefined}
          data-pop-beside={beside ? 'true' : undefined} data-pop-trigger={triggerProps?.id || `${ids}-trigger`} ref={popRef} role="dialog" aria-label={ariaLabel} tabIndex={-1}
          onPointerDownCapture={notePress} onMouseDownCapture={notePress}>
          {/* The panel says which colour it is editing, in the shared .pop-head
              voice. Near-free on a surface with one picker; the difference
              between usable and guesswork on a gradient with five stops, a
              contrast pair, or a column of tint ramps — all of which now open
              this same panel. Reference: Google AI Studio, Adobe Express and
              Stitch all title theirs. */}
          <p className="pop-head cpk-head">
            <span className="cpk-head-name">{title || ariaLabel}</span>
            {headNote}
            <span className="cpk-chip" style={{ '--cpk-chip-color': liveHex }} aria-hidden="true" />
            {/* The sheet has no trigger in reach and no Escape key, so it carries
                its own way out, and puts focus back on the trigger like Escape does. */}
            {(sheet || side || closeX) && (
              <button type="button" className={`cpk-close${closeX ? ' cpk-close--x' : ''}`} aria-label={closeX ? 'Close' : undefined}
                onClick={() => { triggerRef.current?.focus({ preventScroll: true }); close() }}>
                {closeX ? <ToolIcon name="x" size={18} /> : closeLabel}
              </button>
            )}
          </p>
          {note !== undefined && <div className="cpk-note" aria-live="polite">{note}</div>}

          {/* Pad and hue are ONE instrument, not two stacked fields: they share
              a bleed to the panel's edges and a single frame, divided by a
              hairline instead of a gap. */}
          <div className="cpk-instrument">
            <div
              className="cpk-pad"
              ref={padRef}
              style={{ backgroundColor: hueHex }}
              role="slider"
              aria-label="Saturation and brightness"
              // `aria-valuenow` is REQUIRED on role="slider" and was absent —
              // a slider without it is an invalid node, and some screen readers
              // announce nothing at all for one. The pad is two-dimensional, so
              // no single number is the whole truth: valuenow carries
              // saturation (the horizontal axis, which is what the arrow keys
              // move first) and `aria-valuetext` keeps saying BOTH, which is
              // what actually gets read aloud when it is present.
              aria-valuenow={Math.round(hsv.s * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuetext={`Saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
              tabIndex={0}
              onPointerDown={(e) => {
                draggingRef.current = true
                e.currentTarget.setPointerCapture(e.pointerId)
                padPointer(e)
              }}
              onPointerMove={(e) => { if (draggingRef.current) padPointer(e) }}
              onPointerUp={(e) => {
                draggingRef.current = false
                e.currentTarget.releasePointerCapture(e.pointerId)
                remember(hsvToHex(hsv))
              }}
              onKeyDown={(e) => {
                const step = e.shiftKey ? 0.1 : 0.02
                if (e.key === 'ArrowRight') { e.preventDefault(); commit({ ...hsv, s: Math.min(1, hsv.s + step) }) }
                else if (e.key === 'ArrowLeft') { e.preventDefault(); commit({ ...hsv, s: Math.max(0, hsv.s - step) }) }
                else if (e.key === 'ArrowUp') { e.preventDefault(); commit({ ...hsv, v: Math.min(1, hsv.v + step) }) }
                else if (e.key === 'ArrowDown') { e.preventDefault(); commit({ ...hsv, v: Math.max(0, hsv.v - step) }) }
                else if (e.key === 'Home') { e.preventDefault(); commit({ ...hsv, s: 0 }) }
                else if (e.key === 'End') { e.preventDefault(); commit({ ...hsv, s: 1 }) }
                else if (e.key === 'PageUp') { e.preventDefault(); commit({ ...hsv, v: Math.min(1, hsv.v + 0.1) }) }
                else if (e.key === 'PageDown') { e.preventDefault(); commit({ ...hsv, v: Math.max(0, hsv.v - 0.1) }) }
              }}
              // The keyboard's settle boundary, matching onPointerUp above.
              // Guarded to the keys that actually move the pad so Tab and
              // Escape — which also raise keyup here — do not record a colour
              // nobody chose.
              onKeyUp={(e) => {
                if (PAD_KEYS.has(e.key)) remember(liveHex)
              }}
            >
              <span
                className="cpk-pad-thumb"
                // Held 10px inside the edges, its radius plus its ring, so white, black and full colour never cut it in half.
                style={{ left: `clamp(10px, ${hsv.s * 100}%, calc(100% - 10px))`, top: `clamp(10px, ${(1 - hsv.v) * 100}%, calc(100% - 10px))`, background: liveHex }}
                aria-hidden="true"
              />
            </div>

            <input
              className="cpk-hue"
              type="range"
              min="0"
              max="360"
              step="1"
              value={Math.round(hsv.h)}
              aria-label="Hue"
              // A bare number is what a range announces without this; "212" is
              // not a hue to anyone who cannot see the strip it sits on.
              aria-valuetext={`Hue ${Math.round(hsv.h)} degrees`}
              onChange={(e) => commit({ ...hsv, h: +e.target.value })}
              // Same settle boundary as the pad, by both routes a range can be
              // moved. `commit` alone fires per pixel of a drag, so remembering
              // there would spend the whole twelve-slot list on one sweep of
              // the strip.
              onPointerUp={() => remember(liveHex)}
              onKeyUp={(e) => { if (HUE_KEYS.has(e.key)) remember(liveHex) }}
            />
          </div>

          <div className="cpk-value">
          <div className="cpk-row">
            <input
              className="cpk-hex"
              type="text"
              ref={fieldRef}
              value={hexText}
              spellCheck={false}
              aria-invalid={hexError}
              aria-describedby={hexError || copyFailed ? `${ids}-hexhint` : undefined}
              /* Not "Hex colour" any more: the field takes rgb() and hsl() too,
                 and a label that names one notation tells a screen-reader user
                 the other two will be rejected. */
              aria-label="Colour value"
              onChange={(e) => {
                setHexText(e.target.value)
                setCopyFailed(false)
                if (hexError && parseColor(e.target.value)) setHexError(false)
              }}
              onBlur={() => { setCopyFailed(false); leaveField() }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyTypedColor() } }}
            />
          </div>
          {/* The tools row: notation and eyedropper on the left, Copy on the right.
              It shrinks and never wraps; Copy keeps its width (both labels share
              one grid cell) so the row does not move when it says "Copied". */}
          <div className="cpk-tools">
            <MenuSelect
              className="cpk-format"
              value={format}
              aria-label="Colour notation"
              onChange={nextValue => {
                const next = nextValue
                setFormat(next)
                writeNotation(next)
                // Rewrite what is on screen immediately. Waiting for the next
                // commit would leave the field showing hex under a dropdown
                // that says rgb. That rewrite also drops any refused text, so
                // the hint about it goes too.
                setHexText(formatColor(liveHex, next))
                setHexError(false)
              }}
            >
              {COLOR_FORMATS.map((f) => (
                <option key={f} value={f}>{f.toUpperCase()}</option>
              ))}
            </MenuSelect>
            {canSampleScreen && (
              <button
                type="button"
                className="cpk-dropper"
                aria-label="Pick a colour from the screen"
                title="Pick a colour from the screen"
                onClick={sampleScreen}
              >
                {/* Lucide `pipette`, at the thinner stroke #303 made meaningful. */}
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m2 22 1-1h3l9-9" />
                  <path d="M3 21v-3l9-9" />
                  <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
                </svg>
              </button>
            )}
            {/* The visible word is the accessible name; the idle and done labels
                share a cell and the unused one is hidden from both sight and the
                accessibility tree. */}
            {/* A mouse dragged off before release never clicks, so its press is
                forgotten. A touch fires pointerleave straight after pointerup,
                before the click, so only the mouse resets there. */}
            <button
              type="button"
              className="cpk-copy"
              onPointerDown={() => { badPress.current = hexText !== formatColor(liveHex, format) && !parseColor(hexText) }}
              onPointerLeave={(e) => { if (e.pointerType === 'mouse') badPress.current = false }}
              onPointerCancel={() => { badPress.current = false }}
              onClick={copyValue}
            >
              <span className="cpk-copy-label" data-state="idle" aria-hidden={copied ? 'true' : undefined}>Copy</span>
              <span className="cpk-copy-label" data-state="done" aria-hidden={copied ? undefined : 'true'}>Copied</span>
            </button>
          </div>
          <p id={`${ids}-status`} className="cpk-status sr-only" role="status">{copyStatus}</p>
          {/* Empty until a typed value is refused or a copy fails, so it takes no
              room. After a refusal the field has already gone back to the last good
              colour. */}
          <p id={`${ids}-hexhint`} className="cpk-hint" aria-live="polite">
            {hexError && <span key={refusals}>Couldn&rsquo;t read that. Try <span className="cpk-hint-value">#1A2B3C</span>, rgb(), hsl() or oklch().</span>}
            {!hexError && copyFailed && (coarse ? 'Select the value to copy it' : `Press ${copyKeyName()} to copy`)}
          </p>
          </div>

          {/* Two labelled sections rather than two bare grids. Canva, Adobe
              Express and Fiverr all head each swatch group ("Document colors",
              "My library", "Used Colors"); an unheaded second grid is
              indistinguishable from the first, to the eye and to a screen
              reader alike. */}
          {/* The project's own colours lead: they are the ones this design already
              uses. Recent follows, then the caller's own list. */}
          {projectGroups.map(presetGroup)}

          {recents.length > 0 && (
            /* `.cpk-recents` is load-bearing, not decorative: it is how
               35-colour-picker.spec.js tells the shared list apart from the
               presets, including across two different tools. */
            <div className="cpk-section cpk-recents">
              <p className="cpk-section-label" id={`${ids}-recent`}>Recent</p>
              {swatchGrid(recents, 'recent', `${ids}-recent`)}
            </div>
          )}

          {swatches.length > 0 && (
            <div className="cpk-section">
              <p className="cpk-section-label" id={`${ids}-presets`}>{swatchesLabel}</p>
              {swatchGrid(swatches, 'presets', `${ids}-presets`)}
            </div>
          )}
        </div>
        </>
      )}
    </div>
  )
}
