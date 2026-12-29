import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ToolLayout, ToolButton, ToolGrid, ToolMain, ToolPanel, ToolSection, SlidePills,
} from '../components/tool/ToolLayout'
import ToolIcon from '../components/tool/ToolIcon'
import useMediaQuery from '../hooks/useMediaQuery'
// The page's own sheet; every rule is scoped under `.arc-page`, the page root.
import '../styles/pages/aspect-ratio.css'
import { standardSizesForRatio } from '../utils/standardWidths'
import { swapSize } from '../utils/swapSize'

// Aspect & Resolution Calculator — start from ANY single piece of information (a device,
// a screen, a social format, a ratio, one dimension, or a full size) and get
// everything else: the matching dimensions, simplified + nearest standard
// ratio, PPI, and the diagonal in pixels and inches.
//
// On the shared tool pattern: a sticky toolbar (Swap, and "Copy size" as the
// one primary), the answer in the wide column — the shape and the result — and
// every input in the side panel. Below 900px the columns stack in source
// order, so a phone opens on the answer and the inputs follow it.
//
// Preset sources are dropdowns (not pill walls) so each option can carry a
// mini box drawn at the option's true aspect ratio plus its exact resolution,
// PPI and diagonal. Devices list REAL panel resolutions and manufacturer PPI.

function gcd(a, b) { return b === 0 ? a : gcd(b, Math.abs(a % b)) }
function round(n) { return Math.round(n * 100) / 100 }
function round1(n) { return Math.round(n * 10) / 10 }

// GCD-reduced ratios whose conventional name is the unreduced form — designers
// say "16:10" and "21:9", never "8:5" or "7:3".
const CANONICAL = { '8:5': '16:10', '5:8': '10:16', '7:3': '21:9', '3:7': '9:21' }
function ratioLabel(w, h) {
  const g = gcd(w, h) || 1
  const r = `${w / g}:${h / g}`
  // A ratio typed in its lowest terms (7:3) stays as typed; only a reduced size
  // or a named preset takes the conventional name.
  return (g > 1 && CANONICAL[r]) || r
}

// A size handed over in the address (?w=1600&h=1200). Both numbers must be whole
// and within the tool's limits, or neither is used.
function sizeFromAddress() {
  const q = new URLSearchParams(window.location.search)
  const [w, h] = ['w', 'h'].map(k => q.get(k) || '')
  const ok = v => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= MAX_PX
  return ok(w) && ok(h) ? { w, h } : null
}

// ── Preset data ─────────────────────────────────────────────────────────────
// Devices: physical pixel resolution + manufacturer PPI (diagonal is derived,
// so it always agrees with the numbers shown).
const DEVICES = [
  { name: 'iPhone 16', w: 1179, h: 2556, ppi: 460 },
  { name: 'iPhone 16 Pro', w: 1206, h: 2622, ppi: 460 },
  { name: 'iPhone 16 Pro Max', w: 1320, h: 2868, ppi: 460 },
  { name: 'iPhone SE (3rd gen)', w: 750, h: 1334, ppi: 326 },
  { name: 'Google Pixel 9', w: 1080, h: 2424, ppi: 422 },
  { name: 'Google Pixel 9 Pro XL', w: 1344, h: 2992, ppi: 486 },
  { name: 'Samsung Galaxy S24', w: 1080, h: 2340, ppi: 416 },
  { name: 'Samsung Galaxy S24 Ultra', w: 1440, h: 3120, ppi: 505 },
  { name: 'iPad Pro 11″ (M4)', w: 1668, h: 2420, ppi: 264 },
  { name: 'iPad 10.9″ (10th gen)', w: 1640, h: 2360, ppi: 264 },
  { name: 'MacBook Air 13″', w: 2560, h: 1664, ppi: 224 },
  { name: 'MacBook Pro 14″', w: 3024, h: 1964, ppi: 254 },
  { name: 'MacBook Pro 16″', w: 3456, h: 2234, ppi: 254 },
  { name: 'Apple Watch Series 10 (46mm)', w: 416, h: 496, ppi: 326 },
]

// Screens: resolution + the diagonal it most commonly ships at; PPI is derived
// from that pairing and labelled with the size so it's honest, not absolute.
const SCREENS = [
  { name: 'HD laptop · 1366×768', w: 1366, h: 768, diag: 15.6 },
  { name: 'Full HD · 1080p', w: 1920, h: 1080, diag: 24 },
  { name: 'QHD · 1440p', w: 2560, h: 1440, diag: 27 },
  { name: '4K UHD', w: 3840, h: 2160, diag: 27 },
  { name: '5K', w: 5120, h: 2880, diag: 27 },
  { name: 'Ultrawide QHD', w: 3440, h: 1440, diag: 34 },
  { name: 'Super ultrawide', w: 5120, h: 1440, diag: 49 },
  { name: '8K UHD', w: 7680, h: 4320, diag: 65 },
]

// Social formats: the platform-recommended export size. Social assets are
// resolution-based; 72 PPI is the standard export density they assume.
const SOCIAL = [
  { name: 'Instagram post (portrait)', w: 1080, h: 1350 },
  { name: 'Instagram post (square)', w: 1080, h: 1080 },
  { name: 'Instagram Reel / Story', w: 1080, h: 1920 },
  { name: 'TikTok video', w: 1080, h: 1920 },
  { name: 'YouTube video', w: 1920, h: 1080 },
  { name: 'YouTube thumbnail', w: 1280, h: 720 },
  { name: 'YouTube channel banner', w: 2560, h: 1440 },
  { name: 'X / Twitter post image', w: 1600, h: 900 },
  { name: 'X / Twitter header', w: 1500, h: 500 },
  { name: 'LinkedIn profile banner', w: 1584, h: 396 },
  { name: 'Facebook cover photo', w: 820, h: 312 },
  { name: 'Pinterest pin', w: 1000, h: 1500 },
  { name: 'Open Graph / link preview', w: 1200, h: 630 },
]

// Ratios: each carries its standard, real-world resolutions so picking a ratio
// immediately unlocks a "standard sizes" dropdown (16:9 → 720p…8K, etc).
const RATIOS = [
  { name: '16:9', w: 16, h: 9, use: 'Video · screens', sizes: [[1280, 720, 'HD 720p'], [1366, 768, 'WXGA'], [1600, 900, 'HD+'], [1920, 1080, 'Full HD 1080p'], [2560, 1440, 'QHD 1440p'], [3840, 2160, '4K UHD'], [7680, 4320, '8K UHD']] },
  { name: '16:10', w: 16, h: 10, use: 'Laptop displays', sizes: [[1280, 800, 'WXGA'], [1440, 900, 'WXGA+'], [1920, 1200, 'WUXGA'], [2560, 1600, 'WQXGA'], [2880, 1800, 'Retina 15″']] },
  { name: '4:3', w: 4, h: 3, use: 'Classic screens · iPad', sizes: [[800, 600, 'SVGA'], [1024, 768, 'XGA'], [1600, 1200, 'UXGA'], [2048, 1536, 'QXGA']] },
  { name: '3:2', w: 3, h: 2, use: 'Photography · Surface', sizes: [[1080, 720, 'Web photo'], [2160, 1440, 'Surface'], [3000, 2000, '6 MP photo'], [6000, 4000, '24 MP photo']] },
  { name: '21:9', w: 21, h: 9, use: 'Ultrawide · cinema', sizes: [[2560, 1080, 'UW Full HD'], [3440, 1440, 'UW QHD'], [5120, 2160, '5K2K']] },
  { name: '1:1', w: 1, h: 1, use: 'Square · avatars', sizes: [[400, 400, 'Avatar'], [1080, 1080, 'Instagram square'], [2048, 2048, 'Hi-res square']] },
  { name: '4:5', w: 4, h: 5, use: 'Instagram portrait', sizes: [[864, 1080, 'Compact'], [1080, 1350, 'Instagram post'], [2048, 2560, 'Hi-res']] },
  { name: '2:3', w: 2, h: 3, use: 'Pinterest · print', sizes: [[1000, 1500, 'Pinterest pin'], [1200, 1800, '4×6″ print @300'], [4000, 6000, '24 MP portrait']] },
  { name: '3:4', w: 3, h: 4, use: 'Portrait photo', sizes: [[768, 1024, 'XGA portrait'], [1536, 2048, 'iPad portrait'], [3024, 4032, '12 MP photo']] },
  { name: '9:16', w: 9, h: 16, use: 'Stories · Reels', sizes: [[720, 1280, 'HD vertical'], [1080, 1920, 'Reel / Story / TikTok'], [2160, 3840, '4K vertical']] },
  { name: '1.91:1', w: 1.91, h: 1, use: 'Open Graph · ads', sizes: [[1200, 630, 'Open Graph']] },
]

// Nearest-standard matcher: lets the reverse finder answer "1179 × 2556" with
// "≈ 9:19.5" instead of the technically-exact-but-useless 131:284.
const COMMON_RATIOS = [
  ['32:9', 32 / 9], ['2.39:1', 2.39], ['21:9', 21 / 9], ['20:9', 20 / 9],
  ['19.5:9', 19.5 / 9], ['19:9', 19 / 9], ['18:9', 2], ['1.91:1', 1.91],
  ['16:9', 16 / 9], ['5:3', 5 / 3], ['16:10', 1.6], ['3:2', 1.5],
  ['7:5', 1.4], ['4:3', 4 / 3], ['5:4', 1.25], ['1:1', 1],
]

// Returns the nearest standard AND its two numbers, because a suggestion you
// cannot adopt is not a suggestion.
//
// Someone who enters 1280x589 (the resolution of an area) should be offered
// the closest neighbouring standard ratio, so they work in real sizes rather
// than partial ratios. The tool already computed the neighbour — 1280x589 is 19.5:9 to within 0.3% — and printed it
// as plain text beside the exact-but-useless "1280:589". You could read it and
// not get into it, so the size ladder underneath went on building itself from
// the partial ratio.
//
// The label is parsed rather than stored separately because every entry in
// COMMON_RATIOS is already "A:B" and a second copy of those numbers is a
// second thing to keep in step.
function nearestCommon(w, h) {
  if (!(w > 0 && h > 0)) return null
  const a = w >= h ? w / h : h / w
  let best = null
  for (const [label, val] of COMMON_RATIOS) {
    const d = Math.abs(a - val) / val
    if (!best || d < best.d) best = { label, d }
  }
  const label = w < h ? best.label.split(':').reverse().join(':') : best.label
  const [nw, nh] = label.split(':').map(Number)
  return { label, off: best.d * 100, w: nw, h: nh }
}

// Precomputed dropdown options (deterministic, so module scope is safe).
const DEVICE_OPTIONS = DEVICES.map(d => ({
  ...d,
  meta: `${d.w} × ${d.h} · ${d.ppi} PPI · ${round1(Math.hypot(d.w, d.h) / d.ppi)}″`,
}))
const SCREEN_OPTIONS = SCREENS.map(s => {
  const ppi = Math.round(Math.hypot(s.w, s.h) / s.diag)
  return { ...s, ppi, meta: `${s.w} × ${s.h} · ${ratioLabel(s.w, s.h)} · ${ppi} PPI @ ${s.diag}″` }
})
const SOCIAL_OPTIONS = SOCIAL.map(s => (
  { ...s, ppi: 72, meta: `${s.w} × ${s.h} · ${ratioLabel(s.w, s.h)} · 72 PPI export` }
))

const TABS = ['Ratios', 'Devices', 'Screens', 'Social']

// A tiny box drawn at the option's true aspect ratio — the visual cue that
// makes the dropdowns scannable without reading a single number.
function RatioThumb({ w, h, big }) {
  const MAXW = big ? 44 : 22
  const MAXH = big ? 30 : 15
  const a = w / h
  const bw = a >= MAXW / MAXH ? MAXW : Math.max(4, Math.round(MAXH * a))
  const bh = a >= MAXW / MAXH ? Math.max(4, Math.round(MAXW / a)) : MAXH
  return (
    <span className={`arc-thumb${big ? ' arc-thumb-big' : ''}`} aria-hidden="true">
      <span className="arc-thumb-box" style={{ width: bw, height: bh }} />
    </span>
  )
}

// Custom dropdown: a native <select> can't render the aspect-ratio thumbnails,
// so this is a minimal listbox — click/Escape/outside-click, nothing exotic.
//
// IT KEEPS THE KEYBOARD CONTRACT ITS ROLES PROMISE.
// The popup is `role="listbox"` and every row is `role="option"`, which is what
// a screen reader announces ("listbox, 14 items, option 1 of 14") and therefore
// what it tells the reader to press: the arrow keys. Rendered 2026-09-11 at
// 1280 in light, ArrowDown on the open panel moved nothing — the rows are
// <button>s, so Tab reached them one at a time and nothing else did. That is
// operable but it is not the widget the page said it was, and the Devices list
// is fourteen Tab presses deep.
//
// So the arrow keys now do the moving, Home and End reach the ends, and the
// trigger opens on ArrowDown/ArrowUp with focus landing on the first or last
// row. Escape and outside-press are unchanged — both already closed the panel
// and returned focus to the trigger, which is the half that was right. Focus is
// moved rather than tracked with aria-activedescendant because each row is a
// real focusable button: moving the real focus is what its focus ring, its
// scroll-into-view and its Enter/Space already respond to.
function PresetSelect({ value, placeholder, options, onPick }) {
  const [openSel, setOpenSel] = useState(false)
  const wrap = useRef(null)
  const pop = useRef(null)
  const trigger = useRef(null)

  // Keep the panel inside the part of the viewport that is actually visible.
  //
  // Two fixed bars paint over the viewport at a z-index the panel never
  // reaches: the nav at the top and, on a phone, the tab bar (`.pnav-tabs`) at
  // the bottom. The shared `placePopover` measures the room below against the
  // bare viewport edge, so a panel that "fits" there still ran under the tab
  // bar; the last rows were on screen but untappable. This measures against the
  // bar's own top edge instead. It opens upward when there is less room below
  // than the panel needs and more above, and caps the height to the room it
  // lands in so the list scrolls inside itself rather than off screen.
  //
  // The natural height comes from scrollHeight, not the rendered height: the
  // rendered height is the capped one after the first pass, which would make
  // every later pass decide from its own previous answer.
  useLayoutEffect(() => {
    if (!openSel) return undefined
    const POP_MAX = 320 // .arc-select-pop's own max-height
    const GAP = 6 + 8 // the 6px offset from the trigger, and 8px kept from the bar
    let frame = 0
    const place = () => {
      frame = 0
      const panel = pop.current
      const anchor = wrap.current?.getBoundingClientRect()
      if (!panel || !anchor) return
      const nav = document.querySelector('.pnav')
      let top = 0
      if (nav && getComputedStyle(nav).position === 'fixed') {
        const box = nav.getBoundingClientRect()
        if (box.top <= 0 && box.bottom > 0) top = box.bottom
      }
      const tabs = document.querySelector('.pnav-tabs')
      const bottom = tabs && getComputedStyle(tabs).display !== 'none'
        ? Math.min(window.innerHeight, tabs.getBoundingClientRect().top)
        : window.innerHeight
      const below = bottom - anchor.bottom - GAP
      const above = anchor.top - top - GAP
      const natural = Math.min(POP_MAX, panel.scrollHeight + 2)
      const side = natural > below && above > below ? 'top' : 'bottom'
      const room = Math.max(132, Math.min(POP_MAX, Math.floor(side === 'top' ? above : below)))
      if (panel.dataset.popSide !== side) panel.dataset.popSide = side
      const maxH = `${room}px`
      if (panel.style.getPropertyValue('--arc-pop-max') !== maxH) panel.style.setProperty('--arc-pop-max', maxH)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(place) }
    place()
    window.addEventListener('resize', schedule, { passive: true })
    window.addEventListener('scroll', schedule, { capture: true, passive: true })
    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
    }
  }, [openSel])

  // Move focus among the rows. `to` is an index, clamped rather than wrapped:
  // a list of fourteen devices is a list, and running off the end of a list
  // back to its start is how someone loses their place in it.
  const focusRow = (to) => {
    const rows = pop.current ? [...pop.current.querySelectorAll('[role=option]')] : []
    if (!rows.length) return
    rows[Math.max(0, Math.min(rows.length - 1, to))]?.focus()
  }
  const rowIndex = () => {
    const rows = pop.current ? [...pop.current.querySelectorAll('[role=option]')] : []
    return rows.indexOf(document.activeElement)
  }

  const onTriggerKeyDown = (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const last = event.key === 'ArrowUp'
    if (!openSel) setOpenSel(true)
    // One frame, so the panel this is about to reach into exists.
    requestAnimationFrame(() => focusRow(last ? options.length - 1 : 0))
  }

  const onListKeyDown = (event) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const i = rowIndex()
    if (event.key === 'Home') return focusRow(0)
    if (event.key === 'End') return focusRow(options.length - 1)
    return focusRow(event.key === 'ArrowDown' ? i + 1 : i - 1)
  }

  useEffect(() => {
    if (!openSel) return undefined
    const onDoc = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpenSel(false) }
    // ESCAPE PUTS FOCUS BACK ON THE TRIGGER, and it has to now that the arrow
    // keys move focus INTO the panel. Closing a subtree that holds the focused
    // element sends focus to <body>, which is the end of the keyboard road: the
    // next Tab restarts from the top of the document, and Enter on the control
    // you were just using does nothing. It was invisible before only because
    // focus never left the trigger. Same contract usePopover gives every other
    // popover in this app, and #435 gave the emoji skin-tone panel.
    //
    // Only when the focus is ours: this is a document listener, so an Escape
    // pressed with focus somewhere else on the page must close the panel
    // without dragging the user back to it.
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      const ours = wrap.current?.contains(document.activeElement)
      setOpenSel(false)
      if (ours) trigger.current?.focus()
    }
    document.addEventListener('pointerdown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [openSel])

  const sel = options.find(o => o.name === value)
  return (
    <div className="arc-select" ref={wrap}>
      <button
        ref={trigger}
        type="button" className="arc-select-btn"
        aria-haspopup="listbox" aria-expanded={openSel}
        onClick={() => setOpenSel(v => !v)}
        onKeyDown={onTriggerKeyDown}
      >
        {sel
          ? (
            <span className="arc-opt-row">
              <RatioThumb w={sel.w} h={sel.h} />
              <span className="arc-opt-text">
                <span className="arc-opt-name">{sel.name}</span>
                {sel.meta && <span className="arc-opt-meta">{sel.meta}</span>}
              </span>
            </span>
          )
          : <span className="arc-select-ph">{placeholder}</span>}
        <svg className="arc-select-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {openSel && (
        <div className="arc-select-pop" role="listbox" aria-label={placeholder} ref={pop} onKeyDown={onListKeyDown}>
          {options.map(o => (
            <button
              key={o.name} type="button" role="option" aria-selected={o.name === value}
              className={`arc-opt${o.name === value ? ' on' : ''}`}
              /* Picking a row closes the panel the row lives in, so the same
                 focus-to-body problem applies to a keyboard Enter as to
                 Escape. The trigger is where the choice is now shown. */
              onClick={() => { onPick(o); setOpenSel(false); trigger.current?.focus() }}
            >
              <span className="arc-opt-row">
                <RatioThumb w={o.w} h={o.h} />
                <span className="arc-opt-text">
                  <span className="arc-opt-name">{o.name}</span>
                  {o.meta && <span className="arc-opt-meta">{o.meta}</span>}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// Largest pixel size the calculator will solve for; past it the result is meaningless.
const MAX_PX = 100000

export default function RatioCalculator({ onCopy }) {
  // Aspect ratio (W:H) + one known dimension → everything else.
  const [handed] = useState(sizeFromAddress)
  const [rw, setRw] = useState(handed?.w || '1920')
  const [rh, setRh] = useState(handed?.h || '1080')
  const [side, setSide] = useState('width') // 'width' | 'height' | 'both' — what the user knows
  const [known, setKnown] = useState(handed?.w || '1920')
  const [ppi, setPpi] = useState('92') // Full HD @ 24″ default, editable/clearable
  const [tab, setTab] = useState('Ratios')
  // Phones: the big width and height are typed where they are read. `draft` holds the text of the one being typed.
  const phone = useMediaQuery('(max-width: 767px)')
  const [draft, setDraft] = useState(null)

  const ratioW = Number(rw) || 0
  const ratioH = Number(rh) || 0
  const validRatio = ratioW > 0 && ratioH > 0
  const ratioError = 'Enter two numbers greater than 0.'

  // In 'both' mode the ratio inputs hold the full pixel size and `known` tracks
  // the width, so the width branch below returns the typed size unchanged.
  const out = useMemo(() => {
    const k = Number(known) || 0
    if (!validRatio || k <= 0 || k > MAX_PX) return null
    // WHOLE PIXELS. `round()` here is the 2-decimal helper, and it was being
    // used on a PIXEL COUNT: ratio 9:16 against a known width of 1920 returned
    // a height of 3413.33, and there is no such thing as a third of a pixel.
    //
    // It was not only a display problem. This object feeds three things that
    // all break on a fraction: the copy buttons below hand "3413.33" to
    // whoever asked for a dimension; `sizeOptions.find(o => o.w === out.width)`
    // can never match a preset once either side is fractional, so the named
    // size silently stops being recognised; and the swap/lock handlers write
    // out.width and out.height straight back into the ratio inputs, carrying
    // the fraction into the next calculation.
    //
    // Rounding means the rendered size cannot always hit the ratio exactly —
    // 1920x3413 is 0.0001 off 9:16 — but an exact ratio you cannot render is
    // worth less than a whole number you can.
    const size = side === 'height'
      ? { width: Math.round(k * ratioW / ratioH), height: k }
      : { width: k, height: Math.round(k * ratioH / ratioW) }
    // An extreme ratio (100000:1) leaves the other side at 0 px or past the limit.
    return Math.min(size.width, size.height) >= 1 && Math.max(size.width, size.height) <= MAX_PX ? size : null
  }, [known, side, ratioW, ratioH, validRatio])

  const simplified = useMemo(() => {
    if (!validRatio) return null
    if (!Number.isInteger(ratioW) || !Number.isInteger(ratioH)) return `${round(ratioW / ratioH)}:1`
    return ratioLabel(ratioW, ratioH)
  }, [ratioW, ratioH, validRatio])

  // "131:284" is exact but unhelpful — always offer the nearest standard too.
  const nearest = useMemo(
    () => (validRatio ? nearestCommon(ratioW, ratioH) : null),
    [ratioW, ratioH, validRatio],
  )

  const orientation = validRatio ? (ratioW > ratioH ? 'Landscape' : ratioW < ratioH ? 'Portrait' : 'Square') : null

  // Why the size is blank: the ratio is fine but the known side is empty, zero, negative or absurd.
  const knownNum = Number(known)
  const knownError = validRatio && !out
    ? (knownNum > MAX_PX ? `Enter a size up to ${MAX_PX.toLocaleString('en-AU')} px.`
      : knownNum > 0 ? `This ratio puts the other side outside 1 to ${MAX_PX.toLocaleString('en-AU')} px. Change the ratio or the size.`
        : 'Enter a size greater than 0 px.')
    : null

  // Diagonal — in pixels always; in inches (plus physical size) once PPI is known.
  const ppiNum = Number(ppi) || 0
  const diag = useMemo(() => {
    if (!out) return null
    const px = Math.round(Math.hypot(out.width, out.height))
    return {
      px,
      inches: ppiNum > 0 ? round1(px / ppiNum) : null,
      physW: ppiNum > 0 ? round1(out.width / ppiNum) : null,
      physH: ppiNum > 0 ? round1(out.height / ppiNum) : null,
    }
  }, [out, ppiNum])

  // Know the diagonal instead of the PPI? Typing it solves PPI from the
  // current pixel size, and everything downstream lights up.
  const onDiagInput = (v) => {
    const d = Number(v) || 0
    if (out && d > 0) setPpi(String(Math.round(Math.hypot(out.width, out.height) / d)))
  }

  // Switching to "Width × height" (the old reverse finder) seeds the size
  // inputs from the current result so the numbers carry over, and keeps the
  // known-width invariant (rw === known) that makes `out` echo the typed size.
  const pickSide = (s) => {
    if (s === 'both') {
      if (out) {
        setRw(String(out.width))
        setRh(String(out.height))
        setKnown(String(out.width))
      } else {
        setKnown(rw)
      }
    }
    setSide(s)
  }

  // Visualiser box — constrained so extreme ratios still fit the panel. A
  // floor of 2px keeps a sliver drawn at ratios past about 1:120.
  const vis = useMemo(() => {
    if (!validRatio) return { w: 0, h: 0 }
    const MAX = 240
    const a = ratioW / ratioH
    const w = a >= 1 ? MAX : Math.max(2, Math.round(MAX * a))
    const h = a >= 1 ? Math.max(2, Math.round(MAX / a)) : MAX
    return { w, h }
  }, [ratioW, ratioH, validRatio])

  // The shape is drawn at its real size, so the stroke and corners are exact at
  // rest, and eases to a new ratio by FLIP: it starts scaled to the old shape and
  // the transform transition takes it to none. Under reduced motion the
  // transition is off and it lands at once.
  // The pinned size sits under the toolbar, whose title wraps when the phone's text is large, so its real height is used.
  const outRef = useRef(null)
  useEffect(() => {
    const page = outRef.current?.closest('.arc-page')
    const bar = page?.querySelector('.tl-toolbar')
    if (!bar) return undefined
    const measure = () => {
      page.style.removeProperty('--tl-bar-h')
      const set = parseFloat(getComputedStyle(page).getPropertyValue('--tl-bar-h')) || 0
      if (bar.offsetHeight > set + 2) page.style.setProperty('--tl-bar-h', `${bar.offsetHeight}px`)
    }
    const watch = new ResizeObserver(measure)
    watch.observe(bar)
    return () => watch.disconnect()
  }, [])
  const frameRef = useRef(null)
  const lastVis = useRef(null)
  useLayoutEffect(() => {
    const el = frameRef.current
    const prev = lastVis.current
    // The size on screen, which the frame decides on a computer, and not only the ratio.
    const box = el?.parentElement
    const now = vis.w && vis.h && box ? { w: box.offsetWidth, h: box.offsetHeight } : null
    lastVis.current = now
    if (!now || !prev || !now.w || !now.h || !prev.w || !prev.h || (prev.w === now.w && prev.h === now.h)) return
    el.style.transition = 'none'
    el.style.transform = `scale(${prev.w / now.w}, ${prev.h / now.h})`
    void el.getBoundingClientRect()
    el.style.transition = ''
    el.style.transform = ''
  }, [vis])
  // A resized window changes the size on screen too, and the next ratio grows from that.
  useEffect(() => {
    const box = frameRef.current?.parentElement
    if (!box) return undefined
    const watch = new ResizeObserver(() => { lastVis.current = { w: box.offsetWidth, h: box.offsetHeight } })
    watch.observe(box)
    return () => watch.disconnect()
  }, [validRatio])

  // Pixel presets (device/screen/social) seed ratio + known + PPI in one click;
  // ratio presets only lock the shape and leave the user's numbers alone.
  const applyPixel = (p) => {
    setRw(String(p.w))
    setRh(String(p.h))
    setSide(s => (s === 'both' ? s : 'width')) // both-mode already shows the full size
    setKnown(String(p.w))
    if (p.ppi) setPpi(String(p.ppi))
  }
  const applyRatio = (r) => {
    if (side === 'both' && out) {
      // The user typed a size — keep their width and re-derive the height.
      const h = Math.max(1, Math.round(out.width * r.h / r.w))
      setRw(String(out.width))
      setRh(String(h))
      setKnown(String(out.width))
      return
    }
    setRw(String(r.w))
    setRh(String(r.h))
  }

  const flip = () => {
    const next = swapSize({ rw, rh, side, known })
    setRw(next.rw)
    setRh(next.rh)
    setSide(next.side)
    setKnown(next.known)
  }
  const copy = (v) => onCopy?.(v)

  const figure = (axis) => {
    if (draft?.axis === axis) return draft.text
    if (out) return String(out[axis])
    if (side === 'both') return axis === 'width' ? rw : rh
    return side === axis ? known : ''
  }
  // Typing a figure makes it the known side; in width × height it sets that side alone.
  const typeFigure = (axis, value) => {
    // Whole pixels: the field keeps a typed point so the next digit can't run into the number; only what is before it counts.
    const kept = value.replace(/[^\d.]/g, '')
    const text = kept.split('.')[0]
    setDraft({ axis, text: kept })
    if (side !== 'both') { setSide(axis); setKnown(text) } else if (axis === 'width') { setRw(text); setKnown(text) } else setRh(text)
  }
  const figureField = (axis, name) => {
    const value = figure(axis)
    return (
      <span className="rc-figure">
        <label className="rc-figure-box">
          <input
            className="rc-figure-input" type="text" inputMode="numeric" enterKeyHint="done" autoComplete="off"
            aria-label={`Type ${axis}`} value={value} placeholder="0"
            ref={(el) => { el?.style.setProperty('--rc-n', Math.max(value.length, 1)) }}
            onFocus={(e) => { const el = e.target; setDraft({ axis, text: value }); requestAnimationFrame(() => el.select()) }}
            onChange={e => typeFigure(axis, e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') e.target.blur() }}
            onBlur={() => setDraft(null)}
          />
          <small aria-hidden="true">{name}</small>
        </label>
        <button type="button" className="rc-figure-copy" onClick={() => copy(String(out[axis]))} disabled={!out} aria-label={`Copy ${axis}`} title={`Copy ${axis}`}>
          <ToolIcon name="copy" size={18} />
        </button>
      </span>
    )
  }

  // Dropdown selections are DERIVED from the live values, so hand-editing the
  // inputs automatically deselects a preset that no longer matches.
  const pixelValue = (opts) => opts.find(o => o.w === Number(rw) && o.h === Number(rh) && (!out || o.w === out.width))?.name
  const ratioMatch = RATIOS.find(r => r.name === simplified || (Number(rw) === r.w && Number(rh) === r.h))
  // THE PICKER USED TO DISAPPEAR THE MOMENT YOU TYPED YOUR OWN MEASUREMENTS.
  //
  // It rendered only when the ratio matched one of the eleven curated RATIOS,
  // each carrying a hand-written `sizes` list. Measure a real artboard — 1456 ×
  // 816, say — and the ratio is almost never one of those, so the standard-size
  // picker vanished exactly when the user had done the work to earn it.
  //
  // The ratio locks from the numbers supplied, then the user chooses a standard
  // size to match it (1920 wide, 800 wide, 2480 wide, 1600 wide and so on).
  //
  // The curated list still WINS where it applies, because it carries names a
  // function cannot derive: "Full HD 1080p" is worth more than "1920 × 1080".
  // Everywhere else the ladder is computed from the locked ratio.
  const sizeOptions = useMemo(() => {
    if (ratioMatch) {
      return ratioMatch.sizes.map(([w, h, label]) => ({ name: `${w} × ${h}`, meta: label, w, h }))
    }
    return standardSizesForRatio(ratioW, ratioH)
  }, [ratioMatch, ratioW, ratioH])
  // A ratio field emptied mid-typing keeps the last list on screen, so the fields under it do not jump.
  const ladderName = ratioMatch?.name || simplified
  const [lastLadder, setLastLadder] = useState({ name: '', options: [] })
  if (validRatio && (lastLadder.options !== sizeOptions || lastLadder.name !== ladderName)) setLastLadder({ name: ladderName, options: sizeOptions })
  const ladder = validRatio ? { name: ladderName, options: sizeOptions } : lastLadder

  const sizeValue = out ? sizeOptions.find(o => o.w === out.width && o.h === out.height)?.name : undefined

  const copySize = () => { if (out) copy(`${out.width}x${out.height}`) }

  // A preset tab is the first choice a visitor makes, and it decides which of
  // the four preset lists the section under it shows.
  const presetBody = (
    <>
      {tab === 'Devices' && (
        <PresetSelect
          placeholder="Pick a device…" options={DEVICE_OPTIONS}
          value={pixelValue(DEVICE_OPTIONS)} onPick={applyPixel}
        />
      )}
      {tab === 'Screens' && (
        <PresetSelect
          placeholder="Pick a screen…" options={SCREEN_OPTIONS}
          value={pixelValue(SCREEN_OPTIONS)} onPick={applyPixel}
        />
      )}
      {tab === 'Social' && (
        <>
          <PresetSelect
            placeholder="Pick a social format…" options={SOCIAL_OPTIONS}
            value={pixelValue(SOCIAL_OPTIONS)} onPick={applyPixel}
          />
          <p className="arc-note">Picking a social size sets the density to 72 PPI, the usual export setting. You can change it.</p>
        </>
      )}
      {tab === 'Ratios' && (
        <>
          {/* The grid below is the picker: every ratio is on show, so there is no
              second dropdown for the same choice. */}
          <div className="arc-ratio-grid" role="group" aria-label="Ratio shapes">
            {RATIOS.map(r => (
              <button
                key={r.name} type="button"
                className={`arc-ratio-card${ratioMatch?.name === r.name ? ' on' : ''}`}
                aria-pressed={ratioMatch?.name === r.name}
                onClick={() => applyRatio(r)}
                title={r.use}
              >
                <RatioThumb w={r.w} h={r.h} big />
                <span className="arc-ratio-card-name">{r.name}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )

  const simplifiedReadout = simplified && (
    <span className="rc-simplified">
      = {simplified}
      {nearest && nearest.label !== simplified && nearest.off < 2 && (
        <small> ≈ {nearest.label}</small>
      )}
    </span>
  )

  return (
    // The root is a region named by the toolbar's h1, so the calculator is in
    // a screen reader's landmark list.
    <ToolLayout
      className="arc-page"
      title="Aspect & Resolution"
      titleId="arc-title"
      role="region"
      aria-labelledby="arc-title"
      items={[
        {
          id: 'swap',
          priority: 1,
          render: () => (
            <ToolButton icon="arrows-left-right" collapse className="rc-flip" onClick={flip} disabled={!validRatio} aria-label="Swap width and height" title="Swap width and height">
              Swap
            </ToolButton>
          ),
          menu: { label: 'Swap width and height', icon: 'arrows-left-right', onSelect: flip, disabled: !validRatio },
        },
      ]}
      primary={(
        <ToolButton variant="accent" icon="copy" iconSize={14} className="arc-copy" onClick={copySize} disabled={!out}>
          Copy size
        </ToolButton>
      )}
    >
      <ToolGrid className="arc-grid">
        <ToolMain className="arc-main">
          {/* The answer: the shape at its true proportions, then the numbers. */}
          <div ref={outRef} className="arc-stage rc-vis-panel">
            <div className="rc-vis-head">
              <span className="tl-sec-label">Shape preview</span>
              {orientation && <span className="rc-vis-tag">{orientation}</span>}
            </div>
            <div className="rc-vis-stage">
              {validRatio
                ? (
                  <div className="rc-vis-box" ref={(el) => { if (el) { el.style.setProperty('--arc-w', `${vis.w}px`); el.style.setProperty('--arc-h', `${vis.h}px`); el.style.setProperty('--arc-a', ratioW / ratioH) } }}>
                    {/* The outline and wash, drawn at the shape's real size. */}
                    <svg className="rc-vis-frame" ref={frameRef} aria-hidden="true">
                      <rect x="0" y="0" width="100%" height="100%" rx={Math.min(6, vis.w / 2, vis.h / 2)} />
                    </svg>
                    <span className="rc-vis-ratio">{simplified}</span>
                    {out && <span className="rc-vis-dims">{out.width} × {out.height}</span>}
                    {diag && diag.inches !== null && <span className="rc-vis-dims">⤢ {diag.inches}″ · {ppiNum} PPI</span>}
                  </div>
                )
                : <div className="rc-vis-empty">Enter a valid ratio</div>}
            </div>
          </div>

          {/* Phones only: an emptied field keeps the pinned row's place, so the page does not jump mid-typing,
              and says what is missing: the message beside the field can sit under the Copy bar. */}
          {/* The same row stays mounted while a figure is typed, so an emptied one keeps the keyboard. */}
          {phone && (
            <div className="rc-result-dims rc-result-dims--type">
              {figureField('width', 'W')}
              <span className="rc-times" aria-hidden="true">×</span>
              {figureField('height', 'H')}
              {out
                ? (
                  <span className="rc-result-end">
                    <span className="rc-result-shape" aria-hidden="true"><RatioThumb w={ratioW} h={ratioH} big /></span>
                    <span className="rc-result-ratio" aria-hidden="true">{simplified.length > 6 ? `≈${round(ratioW / ratioH)}:1` : simplified}</span>
                  </span>
                )
                : <span className="rc-result-dims--empty" aria-hidden="true">{validRatio ? knownError : ratioError}</span>}
            </div>
          )}

          {out && diag && (
            <div className="rc-out">
              {!phone && <div className="rc-result-dims">
                <button type="button" className="rc-dim" onClick={() => copy(String(out.width))} title="Copy width">{out.width}<small>W</small></button>
                <span className="rc-times" aria-hidden="true">×</span>
                <button type="button" className="rc-dim" onClick={() => copy(String(out.height))} title="Copy height">{out.height}<small>H</small></button>
                {/* Phones only: this row stays in view while the fields scroll. The shape and the Ratio cell say it too,
                    in full when it is too long for this row. */}
                <span className="rc-result-shape" aria-hidden="true"><RatioThumb w={ratioW} h={ratioH} big /></span>
                <span className="rc-result-ratio" aria-hidden="true">{simplified.length > 6 ? `≈${round(ratioW / ratioH)}:1` : simplified}</span>
              </div>}
              <div className="arc-stats">
                <button type="button" className="arc-stat arc-stat--lead" onClick={() => copy(simplified || '')} title="Copy ratio">
                  <span className="arc-stat-k">Ratio</span>
                  <span className="arc-stat-v">{simplified}</span>
                </button>
                {/* The one cell that changes the numbers rather than copying
                    one: it adopts the nearest standard ratio and re-derives the
                    other side. Offered within 5%, with the percentage printed. */}
                {nearest && nearest.label !== simplified && nearest.off < 5 && nearest.w > 0 && nearest.h > 0 && (
                  <button
                    type="button"
                    className="arc-stat arc-stat--snap"
                    onClick={() => applyRatio({ w: nearest.w, h: nearest.h })}
                    title={`Use ${nearest.label} and re-derive the other side`}
                  >
                    <span className="arc-stat-k">Nearest standard</span>
                    <span className="arc-stat-v">{nearest.label}</span>
                    <span className="arc-stat-sub">
                      {nearest.off >= 0.05 ? `${round(nearest.off)}% off · ` : ''}tap to use
                    </span>
                  </button>
                )}
                <button type="button" className="arc-stat" onClick={() => copy(String(round(ratioW / ratioH)))} title="Copy decimal ratio">
                  <span className="arc-stat-k">Decimal</span>
                  <span className="arc-stat-v">{round(ratioW / ratioH)}</span>
                </button>
                {orientation && (
                  <button type="button" className="arc-stat arc-stat--lead" onClick={() => copy(orientation)} title="Copy orientation">
                    <span className="arc-stat-k">Orientation</span>
                    <span className="arc-stat-v">{orientation}</span>
                  </button>
                )}
                <button type="button" className="arc-stat" onClick={() => copy(`${diag.px}px`)} title="Copy diagonal in pixels">
                  <span className="arc-stat-k">Diagonal in pixels</span>
                  <span className="arc-stat-v">{diag.px.toLocaleString()} px</span>
                </button>
                {diag.inches !== null && (
                  <button type="button" className="arc-stat" onClick={() => copy(`${diag.inches}"`)} title="Copy diagonal in inches">
                    <span className="arc-stat-k">Diagonal in inches</span>
                    <span className="arc-stat-v">{diag.inches}″</span>
                  </button>
                )}
                {diag.physW !== null && (
                  <button type="button" className="arc-stat" onClick={() => copy(`${diag.physW}" × ${diag.physH}"`)} title="Copy physical size">
                    <span className="arc-stat-k">Physical</span>
                    <span className="arc-stat-v">{diag.physW}″ × {diag.physH}″</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </ToolMain>

        <ToolPanel label="Calculator inputs" className="arc-panel">
          <ToolSection label="Start from">
            {/* A toggle group with aria-pressed: each button announces whether
                it is the chosen preset list. */}
            <SlidePills className="rc-tabs tl-pills tl-pills--block" role="group" aria-label="Preset list" value={tab}>
              {TABS.map(t => (
                <button
                  key={t} type="button"
                  className={`rc-tab tl-pill${tab === t ? ' on is-on' : ''}`}
                  aria-pressed={tab === t}
                  onClick={() => setTab(t)}
                >
                  {t}
                </button>
              ))}
            </SlidePills>
            {presetBody}
            {ladder.options.length > 0 && (
              <div className="rc-field">
                {/* ratioMatch is null for a computed ladder, so the name comes
                    from the simplified ratio the user is actually in. */}
                <span className="arc-field-k">Standard {ladder.name} sizes</span>
                <PresetSelect
                  placeholder={`Pick a standard ${ladder.name} size…`}
                  options={ladder.options} value={sizeValue} onPick={applyPixel}
                />
              </div>
            )}
          </ToolSection>

          {side !== 'both' && (
            <ToolSection label="Aspect ratio">
              <div className="rc-ratio-row">
                <input type="number" min="0" value={rw} onChange={e => setRw(e.target.value)} aria-label="Ratio width" />
                <span className="rc-colon" aria-hidden="true">:</span>
                <input type="number" min="0" value={rh} onChange={e => setRh(e.target.value)} aria-label="Ratio height" />
                {simplifiedReadout}
              </div>
              {!validRatio && <p className="rc-known-err" role="alert">{ratioError}</p>}
            </ToolSection>
          )}

          <ToolSection label="I know the…" labelId="arc-known-label">
            <div className="rc-known">
              <SlidePills className="arc-sides tl-pills tl-pills--block" role="group" aria-labelledby="arc-known-label" value={side}>
                <button type="button" className={`pt-t tl-pill${side === 'width' ? ' on is-on' : ''}`} aria-pressed={side === 'width'} onClick={() => pickSide('width')}>Width</button>
                <button type="button" className={`pt-t tl-pill${side === 'height' ? ' on is-on' : ''}`} aria-pressed={side === 'height'} onClick={() => pickSide('height')}>Height</button>
                <button type="button" className={`pt-t tl-pill${side === 'both' ? ' on is-on' : ''}`} aria-pressed={side === 'both'} onClick={() => pickSide('both')}>Width × height</button>
              </SlidePills>
              {side === 'both'
                ? (
                  <div className="rc-ratio-row">
                    <input
                      type="number" min="0" value={rw}
                      onChange={e => { setRw(e.target.value); setKnown(e.target.value) }}
                      placeholder="width" aria-label="Width in pixels"
                    />
                    <span className="rc-colon" aria-hidden="true">×</span>
                    <input
                      type="number" min="0" value={rh} onChange={e => setRh(e.target.value)}
                      placeholder="height" aria-label="Height in pixels"
                    />
                    {simplifiedReadout}
                  </div>
                )
                : (
                  <input
                    type="number" min="0" value={known} onChange={e => setKnown(e.target.value)}
                    aria-label={`Known ${side} in pixels`} placeholder={`${side} in px`}
                  />
                )}
              {side === 'both' && !validRatio && <p className="rc-known-err" role="alert">{ratioError}</p>}
              {knownError && <p className="rc-known-err" role="alert">{knownError}</p>}
            </div>
          </ToolSection>

          <ToolSection label="Pixel density (optional, unlocks inches)">
            <div className="arc-ppi-row">
              <label className="arc-ppi-field">
                <input type="number" min="0" value={ppi} onChange={e => setPpi(e.target.value)} aria-label="Pixels per inch" placeholder="PPI" />
                <span>PPI</span>
              </label>
              <span className="arc-ppi-or">or diagonal</span>
              <label className="arc-ppi-field">
                <input
                  type="number" min="0" step="0.1"
                  value={diag?.inches ?? ''}
                  onChange={e => onDiagInput(e.target.value)}
                  aria-label="Diagonal in inches" placeholder="e.g. 27"
                />
                <span>″</span>
              </label>
            </div>
          </ToolSection>
        </ToolPanel>
      </ToolGrid>
    </ToolLayout>
  )
}
