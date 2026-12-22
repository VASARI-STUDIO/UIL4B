import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import ColorPickerPop from '../components/ColorPickerPop'
import ExportMenu from '../components/tool/ExportMenu'
import {
  ToolLayout, ToolButton, ToolGrid, ToolMain, ToolPanel, ToolSection, ToolPills, ToolIcon,
} from '../components/tool/ToolLayout'
import useMediaQuery from '../hooks/useMediaQuery'
import { useProject } from '../contexts/ProjectContext'
import { parseHandoff, roleAt, WHITE, NEAR_BLACK } from '../utils/contrastHandoff'
import { failuresFirstGroups, roleName, worstFailingPair } from '../utils/contrastStrip'
import { useTheme } from '../contexts/ThemeContext'
import { useEscapeLayer } from '../components/palette/escapeLayer'
import useToolSheet from '../hooks/useToolSheet'
import PreviewStage from '../components/tool-previews/PreviewStage.jsx'
import ContrastPreviewDialog from '../components/tool-previews/contrast/ContrastPreviewDialog.jsx'
import { TextScene, FormScene, CONTRAST_SCENES, chromeFor } from '../components/tool-previews/contrast/scenes.jsx'
import { textFlag, formFlag, textLegend, formLegend } from '../components/tool-previews/contrast/checks.js'
import { slotColours, tokens as paletteRoleTokens } from '../components/tool-previews/palette/tokens.js'
import { applyFixToPalette, columnOfColour, pushPaletteHistory, tintFix, undoFixOnPalette } from '../utils/contrastFixes'
import { autoTonalFromSeed, contrastRatio, generateHarmony, nearestPassingLightness } from '../utils/colors'
import { readTypedColour, stillTyping } from '../utils/typedColour'
// The page's own sheet; every rule is scoped under `.cc`, the page root.
import '../styles/pages/contrast.css'

const FRAME_GAP = 40
const FRAME_MIN = 360
// Phone, the room a frame needs above its own dock. FULL_PEEK holds the sample's header bar, size
// line, the "More below" band and enough under them that Form too (its heading block is under 72px,
// with a gap before the next) shows 72px of the chosen background. With less, the frame is compact
// (contrast.css drops the header bar and turns the band into a round button in the corner) and never shorter than COMPACT_PEEK: the size line
// over 72px of the background. The page scrolls if that needs it.
const FULL_PEEK = 264
const COMPACT_PEEK = 100
// Between these small-viewport heights the frame holds SHORT_PEEK of sample, enough for Form's first
// field on arrival, and the scene row starts under the Details bar. Shorter, the row stays in view instead.
const SHORT_PEEK = 182
const SHORT_FROM = 565
const SHORT_TO = 600
// contrast.css closes up the page above the frame to this height; the sample closes up with it.
const CLOSED_TO = 840
const DOCK_FALLBACK = 61
const FRAME_BORDER = 2

// Sizes the preview frame to the room under its top, so the first screen does not scroll from
// 768px: the viewport's bottom, less the body's own bottom padding. On a phone, full or compact is
// decided by the room in the small viewport (100svh) from the top of the page, so a browser's
// address bar showing or hiding, or a scroll, never switches it.
function useFitFrame(ref, phone) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const small = document.createElement('div')
    small.style.cssText = 'position:fixed;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none'
    document.body.append(small)
    const run = () => {
      const body = el.closest('.tl-body')
      const below = Math.max(FRAME_GAP, body ? parseFloat(getComputedStyle(body).paddingBottom) || 0 : 0)
      const top = Math.round(el.getBoundingClientRect().top)
      const room = window.innerHeight - top - below
      const chrome = (el.querySelector('.ps-dock')?.offsetHeight || DOCK_FALLBACK) + FRAME_BORDER
      const svh = small.offsetHeight || window.innerHeight
      const peek = svh >= SHORT_FROM && svh <= SHORT_TO ? SHORT_PEEK : COMPACT_PEEK
      const smallRoom = svh - top - Math.round(window.scrollY) - below
      // With the keyboard up the dock steps aside and the body's padding goes: keep the last answer.
      if (!el.closest('.tl--kb')) el.toggleAttribute('data-compact', phone && (svh <= CLOSED_TO || smallRoom < FULL_PEEK + chrome))
      el.style.setProperty('--cc-frame-h', `${Math.max(phone ? peek + chrome : FRAME_MIN, room)}px`)
    }
    run()
    window.addEventListener('resize', run)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(run) : null
    ro?.observe(document.body)
    return () => { window.removeEventListener('resize', run); ro?.disconnect(); small.remove() }
  }, [ref, phone])
}

// At most one address write per this many ms: a colour picker drag changes the pair on every frame.
const ADDRESS_MS = 250

// Keeps the pair in the address of the entry the person is on: replaced, never pushed, and written
// past the router, so nothing scrolls, refocuses or re-renders. A pair that arrived is left as it
// came until it changes; `always` writes one the checker chose itself. A role stays only while its
// side still holds the colour that arrived with it.
function useAddressPair(fg, bg, seed, always) {
  const s = useRef({ touched: always, at: 0, timer: 0, idx: undefined, write: () => {} })
  useEffect(() => {
    const st = s.current
    if (fg !== seed.fg || bg !== seed.bg) st.touched = true
    const path = window.location.pathname
    st.write = () => {
      clearTimeout(st.timer)
      st.timer = 0
      if (window.location.pathname !== path) return
      const url = new URL(window.location.href)
      url.searchParams.set('fg', fg.slice(1))
      url.searchParams.set('bg', bg.slice(1))
      if (fg !== seed.fg) url.searchParams.delete('fgRole')
      if (bg !== seed.bg) url.searchParams.delete('bgRole')
      st.at = Date.now()
      st.idx = window.history.state?.idx
      if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url)
    }
    if (!st.touched) return undefined
    const wait = st.at + ADDRESS_MS - Date.now()
    if (wait <= 0) st.write()
    else st.timer = setTimeout(st.write, wait)
    return () => clearTimeout(st.timer)
  }, [fg, bg, seed])
  // Choosing this tool again (the Tools menu, search) opens its bare address while the pair stays on
  // screen: the pair goes back into it. An address that never held one is left alone.
  const { key } = useLocation()
  const [hadPair] = useState(() => /[?&](fg|bg)=/.test(window.location.search))
  const firstKey = useRef(key)
  useEffect(() => {
    if (key === firstKey.current) return
    firstKey.current = null
    if ((s.current.touched || hadPair) && !/[?&](fg|bg)=/.test(window.location.search)) s.current.write()
  }, [key, hadPair])
  useEffect(() => {
    const st = s.current
    // A reload inside the wait still keeps the last pair.
    const flush = () => { if (st.timer) st.write() }
    // Closing a sheet steps back off its own history entry, onto one that still has the older pair.
    const resync = () => { if (window.history.state?.idx === st.idx) st.write() }
    window.addEventListener('pagehide', flush)
    window.addEventListener('popstate', resync)
    return () => {
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('popstate', resync)
    }
  }, [])
}

// Contrast Checker — /create/contrast.
// A sticky tool toolbar with the Copy menu; a pair bar (the two colour fields
// and Swap) above the pair painted on a view in a fixed-height frame; one side
// card holding the ratio, the five WCAG tests and the nearest passing colours;
// and the "Your palette" strip (swatches that set a side, and the pairs worth
// checking). At 900px and below the ratio leaves the card and sits under the
// fields, so the number is on screen with the first part of the preview.
//
// TRUTH OVER THE MOCK, and where: the design's eight "common pairs" and nine
// swatches are invented brand values. Here both are read from the person's OWN
// palette (design.palette — what the Palette Builder last wrote, or the colours
// its base and system generate), named as the Palette Builder names them.
//
// THE STRIP SITS UNDER THE PREVIEW, not under the pair bar. At 390x844 the
// preview needs its top 300px above the tab bar and has about 23px to spare
// (spec 5.1), and at 1440x900 the frame ends 8px inside the window, so a strip
// under the fields would push the picture off the first screen. It is the next
// thing after the frame, its caption and its switch at every width (the result
// panel follows it in the page, and sits beside it from 901px), so choosing a
// pair never changes a preview that is out of sight.
//
// Kept because people use them: the hex fields and the shared picker for both
// sides, and "Nearest passing colours" — one-click fixes that move one side
// just far enough, verified before they are offered. Murphy's law on input:
// garbage in a field never blanks the result; the checker recomputes from the
// LAST VALID hex per side.
//
// DISPLAYED RATIOS ARE FLOORED, never rounded. WCAG thresholds are exact, so a
// pair at 4.497:1 must not read "4.50:1" beside a Fail for 4.5. Pass/fail
// always compares the unrounded ratio.
//
// The pair lives in the address (?fg=…&bg=…): read ONCE on load and validated,
// then kept up to date (useAddressPair), so a reload, Back and a copied address
// all open the same pair.

const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

function normaliseHex(raw) {
  const m = HEX_RE.exec((raw || '').trim())
  if (!m) return null
  let hex = m[1]
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('')
  return `#${hex.toUpperCase()}`
}

// Round DOWN to `dp` places, with no epsilon: binary noise can only ever show a
// value a hundredth low, never lift one across a pass/fail step.
const floorTo = (r, dp) => Math.floor(r * 10 ** dp) / 10 ** dp
const ratioStr = (r) => floorTo(r, 2).toFixed(2)

// The five tests, named as WCAG names them. Non-text contrast (1.4.11) is AA
// only; there is no AAA row for it.
const TESTS = [
  { label: 'Normal text, AA', short: 'Normal AA', min: 4.5 },
  { label: 'Normal text, AAA', short: 'Normal AAA', min: 7 },
  { label: 'Large text, AA', short: 'Large AA', min: 3 },
  { label: 'Large text, AAA', short: 'Large AAA', min: 4.5 },
  { label: 'UI components and graphics, AA', min: 3 },
]

const VERDICTS = {
  aaa: { tone: 'ok', icon: 'check-circle', head: 'Passes AAA for all text.', note: 'Clears every WCAG 2.2 check.' },
  aa: { tone: 'ok', icon: 'check-circle', head: 'Passes AA for all text.', note: 'AAA needs 7:1.' },
  large: { tone: 'warn', icon: 'warning', head: 'Large text and UI parts only.', note: 'Body text needs 4.5:1.' },
  fail: { tone: 'err', icon: 'x-circle', head: 'Fails every WCAG check.', note: 'Text needs at least 3:1 when large.' },
}
const verdictOf = (r) => VERDICTS[r >= 7 ? 'aaa' : r >= 4.5 ? 'aa' : r >= 3 ? 'large' : 'fail']
// The pair cards' one-word mark; its tone follows the same thresholds.
const markOf = (r) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'Large only' : 'Fails')
const toneOf = (r) => (r >= 4.5 ? 'ok' : r >= 3 ? 'warn' : 'err')

// A field shows its hint only once the raw value is invalid AND long enough to
// be a finished attempt, so "#6B" mid-typing stays quiet. Leaving the field
// with a value that cannot be read is always a finished attempt: see HexField.
const showsHint = (raw, valid) => !valid && (raw || '').trim().length >= 4 && !stillTyping(raw) && !readTypedColour(raw).hex

// The kit: the person's palette, named by its role. Falls back to the colours
// the saved base + system generate, which is what the Palette Builder would
// show them, so the list is never empty and never invented. `own` says which:
// at least two distinct valid colours of the person's own, or the generated ones.
function kitFrom(palette) {
  const harmony = palette?.harmony || 'auto'
  const named = (list) => {
    const seen = new Set()
    return list.map(normaliseHex)
      .map((hex, i) => ({ hex, role: roleAt(i), name: roleName(roleAt(i), harmony) }))
      .filter((c) => c.hex && (seen.has(c.hex) ? false : (seen.add(c.hex), true)))
  }
  const mine = named(palette?.colors || [])
  if (mine.length >= 2) return { colours: mine, own: true }
  const base = normaliseHex(palette?.base) || '#0051FF'
  const generated = harmony === 'auto' ? autoTonalFromSeed(base) : generateHarmony(base, harmony)
  return { colours: named(generated), own: false }
}

// How many pair cards a phone shows before "Show all".
const PAIRS_COLLAPSED = 4

// Pairs drawn from the kit: every colour on its lightest and darkest member,
// and the lightest on the darkest — the pairings a UI actually uses.
function pairsFrom(kit) {
  if (kit.length < 2) return []
  const lum = (hex) => contrastRatio(hex, '#000000')
  const sorted = [...kit].sort((a, b) => lum(a.hex) - lum(b.hex))
  const dark = sorted[0]
  const light = sorted[sorted.length - 1]
  const out = []
  const push = (fg, bg) => {
    if (fg.hex === bg.hex || out.some((p) => p.fg === fg.hex && p.bg === bg.hex)) return
    out.push({
      label: `${fg.name} on ${bg.name.toLowerCase()}`, fg: fg.hex, bg: bg.hex, fgRole: fg.role, bgRole: bg.role,
      ratio: contrastRatio(fg.hex, bg.hex),
    })
  }
  push(light, dark)
  push(dark, light)
  for (const c of kit) { push(c, dark); push(c, light) }
  return out.slice(0, 8)
}

function pairRef(fg, bg) {
  return (el) => {
    if (!el) return
    el.style.setProperty('--cc-fg', fg)
    el.style.setProperty('--cc-bg', bg)
  }
}
function swatchRef(hex, ink) {
  return (el) => {
    if (!el) return
    el.style.setProperty('--cc-sw', hex)
    if (ink) el.style.setProperty('--cc-sw-ink', ink)
  }
}

// One side of the pair: a visible label, then the picker chip and the hex
// input on one row, then a hint that only appears for a finished-looking but
// invalid value. `short` is the phone label ("Text"); the full label stays the
// input's accessible name at every width, so it never reads as just "Text".
// `roleText` is what the side is in the palette ("Deep"): after the word on one
// line, or under it on a phone, never wrapping the row, so it moves nothing.
// Focusing anything in the field (picker or hex) tells the page which side the
// palette swatches should now fill.
function HexField({ id, label, short, roleText, raw, valid, committed, onRaw, onBlur, onTouch }) {
  const hintId = `${id}-hint`
  const bad = showsHint(raw, valid)
  // Leaving the field with something unreadable ("red", "zzz", an emoji) puts
  // the last good colour back, which would also make the field valid and so
  // silence the hint above. This remembers the colour that was kept: the hint
  // stays until the next value that reads, or until the colour changes some
  // other way (a swap, the picker, a palette swatch).
  const [rejectedAt, setRejectedAt] = useState(null)
  const [solidOnly, setSolidOnly] = useState(false)
  // The colour before typing began. A half-typed word or hex can pass through a real one ("dee" in
  // "deeppurple"), so a refused value goes back to this and not to whatever was last read on the way.
  const before = useRef(committed)
  const refused = rejectedAt === committed
  const setRaw = (value) => {
    if (normaliseHex(value)) setRejectedAt(null)
    setSolidOnly(false)
    onRaw(value)
  }
  // rgb(), hsl(), oklch() and names are read once the person is done with the field, and become a hex.
  const leave = () => {
    if (valid || !(raw || '').trim()) { onBlur(); return }
    const read = readTypedColour(raw)
    if (read.hex) { setRaw(read.hex); return }
    setSolidOnly(read.reason === 'transparent')
    setRejectedAt(before.current)
    onRaw(before.current)
  }
  return (
    <div className="cc-field" onFocus={onTouch}>
      <label className="cc-field-k" htmlFor={id}>
        <span className="cc-field-short" aria-hidden="true">{short}</span>
        <span className="cc-field-full">{label}</span>
        {roleText && <span className="cc-field-role">{' '}<span className="cc-field-sep" aria-hidden="true">· </span>{roleText}</span>}
      </label>
      <div className="cc-field-row">
        <ColorPickerPop
          value={committed}
          onChange={(hex) => { onTouch(); setRaw(hex.toUpperCase()) }}
          ariaLabel={`Pick ${label.toLowerCase()}`}
          triggerClassName="cc-picker"
        />
        <input
          id={id}
          type="text"
          className={bad ? 'cc-hex-input cc-hex-input--bad' : 'cc-hex-input'}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          onFocus={() => { before.current = committed }}
          onBlur={leave}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          inputMode="text"
          autoCapitalize="characters"
          enterKeyHint="done"
          spellCheck="false"
          autoComplete="off"
          aria-invalid={bad}
          aria-describedby={hintId}
        />
      </div>
      <p id={hintId} className="cc-hint cc-hint--bad" aria-live="polite">
        {(bad || refused) && (
          <>
            <ToolIcon name="warning" size={14} className="cc-hint-ico" />
            <span>{solidOnly || (bad && readTypedColour(raw).reason === 'transparent') ? 'Use a solid colour.' : 'Try #1A2B3C, rgb() or a name.'} Still checking {committed}.</span>
          </>
        )}
      </p>
    </div>
  )
}

export default function ContrastChecker({ onCopy, toast }) {
  const { design, setPalette } = useProject()
  // The palette as of the latest render, for an Undo that runs after later edits.
  const paletteRef = useRef(design?.palette)
  useEffect(() => { paletteRef.current = design?.palette }, [design?.palette])
  // A shared link (?fg=6B7280&bg=FFFFFF) seeds the pair once on load. Each side
  // is validated on its own; an invalid or missing value falls back to the
  // default.
  // With no pair in the address and a palette of the person's own, the checker
  // opens on that palette's worst failing pair, so the fixes are what first shows.
  const [searchParams] = useSearchParams()
  const [seed] = useState(() => {
    const given = { fg: normaliseHex(searchParams.get('fg')), bg: normaliseHex(searchParams.get('bg')) }
    if (!given.fg && !given.bg) {
      const { colours, own } = kitFrom(design?.palette)
      const worst = own ? worstFailingPair(pairsFrom(colours)) : null
      if (worst) return { fg: worst.fg, bg: worst.bg, auto: true }
    }
    return { fg: given.fg || '#6B7280', bg: given.bg || '#FFFFFF', auto: false }
  })
  // The Palette Builder adds where it came from and what each side is in the
  // palette (utils/contrastHandoff). Read once like the pair, so a reload of the
  // same address keeps both the pair and the way back. A role is only kept when
  // its side's colour came in the address too, or it would name the default grey.
  const [handoff] = useState(() => {
    const h = parseHandoff(searchParams)
    return {
      ...h,
      fgRole: normaliseHex(searchParams.get('fg')) ? h.fgRole : null,
      bgRole: normaliseHex(searchParams.get('bg')) ? h.bgRole : null,
    }
  })
  const [fgInput, setFgInput] = useState(seed.fg)
  const [fg, setFg] = useState(seed.fg)
  const [bgInput, setBgInput] = useState(seed.bg)
  const [bg, setBg] = useState(seed.bg)
  useAddressPair(fg, bg, seed, seed.auto)
  const [target, setTarget] = useState('text') // which side the swatches set
  const stacked = useMediaQuery('(max-width: 559px)')
  // The preview: two scenes on the shared stage. Its tabs and the result panel from 901px; below
  // that the stage stands alone and the result card and colour strip sit in the Details sheet.
  const tabsLayout = useMediaQuery('(min-width: 901px)')
  const stageTabs = useMediaQuery('(min-width: 768px)')
  // At 320 the bar has no room for a second line of name beside the icon: Preview lives in More there.
  const toolbarTight = useMediaQuery('(max-width: 359px)')
  // On a phone the back button is the arrow alone (named "Back to palette" for assistive tech), so Preview keeps its place on the row.
  const backNamed = useMediaQuery('(min-width: 430px)')
  const [sceneId, setSceneId] = useState('text')
  const [check, setCheck] = useState(true)
  const { theme: siteTheme } = useTheme()
  const [sceneTheme, setSceneTheme] = useState(null) // null follows the site until it is flipped
  const previewTheme = sceneTheme || (siteTheme === 'dark' ? 'dark' : 'light')
  // From 901px the swatches and the pairs to check take the preview frame's place on request
  // ("Colours and pairs"), so the tool fits one screen. Narrower, they stay under the frame.
  const wide = useMediaQuery('(min-width: 901px)')
  const [showPairs, setShowPairs] = useState(false)
  // On a phone the result card and the colour strip live in one bottom sheet, opened from Details.
  const [detailsOpen, setDetailsOpen] = useState(false)
  const detailsBtn = useRef(null)
  const detailsSheet = useRef(null)
  const detailsWas = useRef(false)
  const closeDetails = useCallback(() => setDetailsOpen(false), [])
  useEscapeLayer(detailsOpen && !tabsLayout, closeDetails)
  useToolSheet(detailsOpen && !tabsLayout, closeDetails, { ref: detailsSheet, escape: false })
  useEffect(() => {
    if (detailsOpen) detailsSheet.current?.querySelector('button')?.focus()
    else if (detailsWas.current) detailsBtn.current?.focus()
    detailsWas.current = detailsOpen
  }, [detailsOpen])
  const pairsOpen = wide && showPairs
  const frameRef = useRef(null)
  useFitFrame(frameRef, !stageTabs)
  // One ratio block, rendered in one place: under the fields up to 900px, and
  // at the top of the result card beyond it, so there is one live region.
  const ratioInStrip = useMediaQuery('(max-width: 900px)')

  const fgValid = normaliseHex(fgInput) != null
  const bgValid = normaliseHex(bgInput) != null

  const setSide = (setRaw, setCommitted) => (raw) => {
    setRaw(raw)
    const norm = normaliseHex(raw)
    if (norm) setCommitted(norm)
  }
  const setFgHex = (hex) => { setFg(hex); setFgInput(hex) }
  const setBgHex = (hex) => { setBg(hex); setBgInput(hex) }

  const swap = () => { setFgHex(bg); setBgHex(fg) }

  const ratio = useMemo(() => contrastRatio(fg, bg), [fg, bg])
  const ratioText = ratioStr(ratio)
  const verdict = verdictOf(ratio)
  const passes = (min) => ratio >= min

  const harmony = design?.palette?.harmony || 'auto'
  const { colours: kit, own: hasPalette } = useMemo(() => kitFrom(design?.palette), [design?.palette])
  const pairs = useMemo(() => pairsFrom(kit), [kit])
  const pairGroups = useMemo(() => failuresFirstGroups(pairs), [pairs])
  const passingPairs = pairs.filter((p) => p.ratio >= 4.5).length
  // Nine swatches, as drawn: the kit in slot order, then the two poles every kit
  // is read against.
  const swatches = useMemo(() => {
    const out = kit.map((c) => ({ hex: c.hex, name: c.name }))
    for (const pole of [{ hex: '#FFFFFF', name: 'White' }, { hex: '#0B0C0E', name: 'Near black' }]) {
      if (!out.some((s) => s.hex === pole.hex)) out.push(pole)
    }
    return out
  }, [kit])
  const [showAllPairs, setShowAllPairs] = useState(false)
  const [applied, setApplied] = useState(0)
  const narrowActions = useMediaQuery('(max-width: 399px)')

  // NEAREST PASSING COLOURS. The next level this pair misses: AA body (4.5:1)
  // first, then AAA body (7:1). nearestPassingLightness scans both directions
  // and returns the smaller move; each candidate is re-verified before it is
  // offered, and carries the pair it produces so the row can show it.
  const goal = ratio < 4.5 ? { min: 4.5, level: 'AA' } : ratio < 7 ? { min: 7, level: 'AAA' } : null
  const goalMin = goal ? goal.min : 0
  const fixes = useMemo(() => {
    if (!goalMin) return []
    const out = []
    const lightness = (hex) => contrastRatio(hex, '#000000')
    const newFg = nearestPassingLightness(fg, bg, goalMin)
    if (newFg && contrastRatio(newFg, bg) >= goalMin) {
      const hex = newFg.toUpperCase()
      out.push({
        key: 'fg', side: 'text', hex, fg: hex, bg,
        ratio: contrastRatio(hex, bg), verb: lightness(hex) > lightness(fg) ? 'Lighten' : 'Darken',
      })
    }
    const newBg = nearestPassingLightness(bg, fg, goalMin)
    if (newBg && contrastRatio(fg, newBg) >= goalMin) {
      const hex = newBg.toUpperCase()
      out.push({
        key: 'bg', side: 'background', hex, fg, bg: hex,
        ratio: contrastRatio(fg, hex), verb: lightness(hex) > lightness(bg) ? 'Lighten' : 'Darken',
      })
    }
    return out
  }, [fg, bg, goalMin])
  const applyFix = (fix) => (fix.side === 'text' ? setFgHex(fix.hex) : setBgHex(fix.hex))

  const current = target === 'text' ? fg : bg

  // On a phone only the best pairs show until "Show all". The cards that are left
  // out are not rendered, and an emptied group loses its heading.
  const collapsed = stacked && !showAllPairs
  const limit = collapsed ? PAIRS_COLLAPSED : pairs.length
  const shownGroups = pairGroups
    .map((g, i) => {
      const before = pairGroups.slice(0, i).reduce((n, earlier) => n + earlier.pairs.length, 0)
      return { ...g, pairs: g.pairs.slice(0, Math.max(0, limit - before)) }
    })
    .filter((g) => g.pairs.length > 0)

  // A side keeps the role it arrived with only while it still holds the colour
  // that came with it; once it is changed it is no longer that palette colour.
  // An address is only a claim, so a role is believed only when this palette backs it:
  // a palette of the person's own, and the slot's colour is the one in the address
  // (white, canvas and near black are checked against their fixed hex). A pasted or
  // stale link then names nothing, and the fallbacks below take over.
  const trustRole = (hex, role) => {
    if (!role || !hasPalette) return null
    const same = (a, b) => String(a).toUpperCase() === String(b).toUpperCase()
    if (role === 'white' || role === 'canvas') return same(hex, WHITE) ? role : null
    if (role === 'near-black') return same(hex, NEAR_BLACK) ? role : null
    // Checked against every colour the palette holds, not only the strip's
    // first seven: a hand-off from the 8th to 10th column names its colour too.
    const i = (design?.palette?.colors || []).findIndex((_, k) => roleAt(k) === role)
    return i >= 0 && same(normaliseHex(design.palette.colors[i]), hex) ? role : null
  }
  const seedFgRole = trustRole(seed.fg, handoff.fgRole)
  const seedBgRole = trustRole(seed.bg, handoff.bgRole)
  const fgRole = fg === seed.fg ? seedFgRole : null
  const bgRole = bg === seed.bg ? seedBgRole : null
  // What a fix row calls a side: the role it arrived with while it is unchanged,
  // otherwise the strip colour with exactly its hex (palette only), otherwise the
  // side's own word. A direct visit with no palette keeps "text" and "background".
  const sideName = (hex, role, word) => {
    if (role) return roleName(role, harmony) || word
    if (!hasPalette) return word
    return swatches.find((s) => s.hex === hex)?.name || word
  }
  // What a field's label adds after its word: the same name, or nothing where a
  // fix row would fall back to the side's own word.
  const sideRole = (hex, role) => sideName(hex, role, null)
  const sideNames = { text: sideName(fg, fgRole, 'text'), background: sideName(bg, bgRole, 'background') }

  // A side that is one of the palette's own colours is fixed with a step of its
  // own tint ramp; any other colour keeps the nearest-lightness hex above.
  const ownedName = (hex, role) => (hasPalette
    ? (role ? roleName(role, harmony) : swatches.find((s) => s.hex === hex)?.name)
    : null) || null
  const shownFixes = fixes.map((fix) => {
    const sideHex = fix.side === 'text' ? fg : bg
    const role = fix.side === 'text' ? fgRole : bgRole
    const name = ownedName(sideHex, role)
    if (!name) return fix
    // The palette column this side is, found by its colour so a hand-off, a
    // saved palette and a swatch tap all reach the same column. -1 for white,
    // near black and any typed colour: those have no column to write to.
    const column = columnOfColour(design?.palette?.colors, sideHex, role)
    const t = tintFix(sideHex, fix.side === 'text' ? bg : fg, goalMin)
    if (!t) return { ...fix, name, column }
    return {
      ...fix,
      hex: t.hex,
      ratio: t.ratio,
      fg: fix.side === 'text' ? t.hex : fg,
      bg: fix.side === 'text' ? bg : t.hex,
      tint: t.label,
      name,
      column,
    }
  })
  const applyToPalette = (fix) => {
    const res = applyFixToPalette(design?.palette, fix.column, fix.hex)
    if (!res) return
    const before = design.palette
    const previousSide = fix.side === 'text' ? fg : bg
    pushPaletteHistory(res.entry)
    setPalette(res.palette)
    setApplied((n) => n + 1)
    applyFix(fix)
    toast?.(`${fix.name} updated in your palette.`, 'success', {
      action: { label: 'Undo', onAction: () => undoApply({ before, after: res.palette, index: fix.column, hex: fix.hex }, fix.side, previousSide) },
    })
  }
  // Puts one applied fix back. It reads the palette as it is now, not as it was
  // when the toast was raised, so a later edit to that colour stops the undo.
  const undoApply = (change, side, previousSide) => {
    const restored = undoFixOnPalette(paletteRef.current, change)
    if (!restored) {
      toast?.('That colour has changed since, so it was left as it is.', 'info')
      return
    }
    setPalette(restored)
    setApplied((n) => Math.max(0, n - 1))
    // The checker's own side goes back too, unless it has been moved on since.
    const [setRaw, setInput] = side === 'text' ? [setFg, setFgInput] : [setBg, setBgInput]
    setRaw((now) => (now === change.hex ? previousSide : now))
    setInput((now) => (normaliseHex(now) === change.hex ? previousSide : now))
  }

  // PALETTE CONTEXT. With a palette, the preview chrome (top bar, side column, notes) is painted
  // in its roles; the footer switch turns that off. The pair column is never changed.
  const [aroundOn, setAroundOn] = useState(true)
  const context = hasPalette && aroundOn
  // The fixes reserve is as wide as its longest possible name, so a role named in
  // a live row never wraps further than the reserve does.
  const reserveNames = [
    ...(hasPalette ? swatches.map((s) => s.name) : []),
    ...[seedFgRole, seedBgRole].map((r) => (r ? roleName(r, harmony) : null)),
  ].filter(Boolean)
  const reserveWord = (side) => [side, ...reserveNames].reduce((a, w) => (w.length > a.length ? w : a))
  // Opened from the Palette Builder: the toolbar's way back names the palette
  // and says plainly that a fix made here stays here.
  const back = handoff.from === 'palette'
    ? {
        to: '/create/palette',
        label: 'Back to palette',
        text: backNamed ? 'Palette' : undefined,
        hint: applied
          ? `Back to your palette. ${applied} ${applied === 1 ? 'change' : 'changes'} applied.`
          : 'Back to your palette. Fixes stay here until you apply them.',
        history: false,
      }
    : undefined


  // ── Taking the result away ──
  const resultText = () => [
    `Text ${fg} on background ${bg}`,
    `Contrast ${ratioText}:1 (WCAG 2.2)`,
    ...TESTS.map((t) => `${t.label} ${t.min}:1: ${passes(t.min) ? 'Pass' : 'Fail'}`),
  ].join('\n')
  const cssText = () => {
    const best = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : null
    const note = best ? `${ratioText}:1, WCAG 2.2 ${best} for normal text` : `${ratioText}:1, below WCAG 2.2 AA for normal text`
    return `--color-text: ${fg};\n--color-background: ${bg}; /* ${note} */`
  }
  const linkText = () => `${window.location.origin}/create/contrast?fg=${fg.slice(1)}&bg=${bg.slice(1)}`
  const copyItems = [
    { id: 'result', label: 'Copy result', icon: 'copy', onSelect: () => onCopy?.(resultText()) },
    { id: 'css', label: 'Copy CSS', icon: 'code', onSelect: () => onCopy?.(cssText()) },
    { id: 'link', label: 'Copy link', icon: 'link', onSelect: () => onCopy?.(linkText()) },
  ]

  // One sentence per change for a screen reader; the visible numeral, verdict
  // and note are hidden from it so nothing is read twice. The unit is a quieter
  // span INSIDE the numeral, so the element's text is one token ("4.83:1").
  const ratioBlock = (
    <div className={ratioInStrip ? 'cc-ratio cc-ratio--strip' : 'tl-sec cc-ratio'}>
      <span className="sr-only" aria-live="polite">{`${ratioText} to 1. ${verdict.head}`}</span>
      <span className={`cc-ratio-num cc-tone--${verdict.tone}`} aria-hidden="true">{ratioText}<span className="cc-ratio-unit">:1</span></span>
      <p className="cc-ratio-verdict" aria-hidden="true">
        <ToolIcon name={verdict.icon} size={16} className={`cc-ico--${verdict.tone}`} />
        <span>{verdict.head}</span>
      </p>
      <p className="cc-ratio-note" aria-hidden="true">{verdict.note}</p>
      {ratioInStrip && (
        // The four text levels as a compact grid beside the verdict, from 768px; the full list is in Details.
        <ul className="cc-badges" aria-hidden="true">
          {TESTS.filter((t) => t.short).map((t) => {
            const pass = passes(t.min)
            return (
              <li key={t.short} className={`cc-badge cc-tone--${pass ? 'ok' : 'err'}`}>
                <ToolIcon name={pass ? 'check-circle' : 'x-circle'} size={14} />
                <span>{t.short}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )

  // The preview's scene, chrome and footer buttons. The chrome is UI L4B's own light or dark, or the
  // palette's role set while "On your palette" is on; the pair column never changes.
  const previewScene = CONTRAST_SCENES.find((s) => s.id === sceneId) || CONTRAST_SCENES[0]
  const isText = previewScene.id === 'text'
  const PreviewScene = isText ? TextScene : FormScene
  const previewChrome = chromeFor(
    previewTheme,
    context ? paletteRoleTokens(slotColours(design?.palette?.colors), previewTheme === 'dark') : null,
  )
  const previewNode = (
    <PreviewScene fg={fg} bg={bg} ratio={ratio} theme={previewTheme} check={check} phone={!stageTabs} chrome={previewChrome} />
  )
  // The Preview button opens the dialog with this pair in more places. From 768px it sits in the
  // stage's footer; on a phone the dock has no room, so it is a toolbar action instead. Focus
  // returns to whichever control opened it.
  const [dialogOpen, setDialogOpen] = useState(false)
  const dialogOpener = useRef(null)
  const openDialog = (e) => { dialogOpener.current = e?.currentTarget || null; setDialogOpen(true) }
  // From the More menu the item leaves with the closed menu, so focus goes back to the More button.
  const openFromMenu = () => {
    dialogOpener.current = document.querySelector('.cc .tl-more-btn')
    setDialogOpen(true)
  }
  const closeDialog = () => {
    setDialogOpen(false)
    requestAnimationFrame(() => { if (dialogOpener.current?.isConnected) dialogOpener.current.focus({ preventScroll: true }) })
  }
  const previewActs = stageTabs || hasPalette ? (
    <>
      {stageTabs && (
        <button type="button" className="cc-preview-btn" aria-label="Preview on real screens" aria-haspopup="dialog" aria-expanded={dialogOpen} onClick={openDialog}>
          <ToolIcon name="eye" size={18} />Preview<span className="cc-preview-more"> on real screens</span>
        </button>
      )}
      {hasPalette && (
        <button type="button" className="ps-quiet cc-around" aria-pressed={aroundOn} aria-label={aroundOn ? 'On your palette' : 'On UI L4B'} onClick={() => setAroundOn(!aroundOn)}>
          <ToolIcon name="swatches" size={20} className="cc-around-icon" />
          <span className="cc-around-label">{aroundOn ? 'On your palette' : 'On UI L4B'}</span>
        </button>
      )}
    </>
  ) : null
  // "Colours and pairs" is a tool action, so it sits in the toolbar beside Copy, not in the footer.
  const toolbarItems = [...(stageTabs ? [] : [{
    id: 'preview',
    inline: !toolbarTight,
    priority: 2,
    // Its own outlined button, not a quiet ToolButton, so More and Copy stay the toolbar's quiet buttons.
    render: () => (
      <button type="button" className="cc-preview-btn" aria-label="Preview on real screens" aria-haspopup="dialog" aria-expanded={dialogOpen} onClick={openDialog}>
        <ToolIcon name="eye" size={18} /><span className="cc-preview-txt">Preview</span>
      </button>
    ),
    menu: { label: 'Preview on real screens', icon: 'eye', onSelect: openFromMenu },
  }]), ...(wide ? [{
    id: 'pairs',
    priority: 1,
    render: () => (
      <ToolButton variant="quiet" aria-pressed={pairsOpen} onClick={() => setShowPairs(!pairsOpen)}>Colours and pairs</ToolButton>
    ),
    menu: { label: 'Colours and pairs', icon: 'swatches', pressed: pairsOpen, onSelect: () => setShowPairs(!pairsOpen) },
  }] : [])]
  const detailsPill = !tabsLayout && (
    <button
      ref={detailsBtn}
      type="button"
      className="cc-details"
      aria-haspopup="dialog"
      aria-expanded={detailsOpen}
      onClick={() => setDetailsOpen(!detailsOpen)}
    >
      <ToolIcon name="info" size={18} />Details
    </button>
  )

  const stripEl = (
    <div className="cc-strip">
      <div className="cc-strip-pick">
        <p className="tl-sec-label">{hasPalette ? 'Your palette' : 'Generated colours'}</p>
        <ToolPills
          label="Swatches change the"
          shape="block"
          options={[{ value: 'text', label: 'Text' }, { value: 'background', label: 'Background' }]}
          value={target}
          onChange={setTarget}
        />
        <div className="cc-swatches rail-overflow" role="group" aria-label={`Palette colours for the ${target}`}>
          {swatches.map((s) => {
            const on = s.hex === current
            return (
              <button
                key={s.hex}
                type="button"
                className={on ? 'cc-swatch is-on' : 'cc-swatch'}
                ref={swatchRef(s.hex)}
                aria-label={`${s.name}, ${s.hex}`}
                aria-pressed={on}
                onClick={() => (target === 'text' ? setFgHex(s.hex) : setBgHex(s.hex))}
              >
                <span className="cc-swatch-chip" aria-hidden="true" />
                <span className="cc-swatch-name" aria-hidden="true">{s.name}</span>
              </button>
            )
          })}
        </div>
      </div>

      <section className="cc-pairs" aria-labelledby="cc-pairs-title">
        {hasPalette && pairs.length > 0 && (
          <p className="cc-pairs-summary">{passingPairs} of {pairs.length} {pairs.length === 1 ? 'pair passes' : 'pairs pass'} AA for body text</p>
        )}
        <h2 id="cc-pairs-title" className="tl-sec-label">{hasPalette ? 'Pairs to check in your palette' : 'Pairs to check'}</h2>
        <p className="cc-lede">
          {hasPalette ? 'Pick one to check it.' : 'From the colours your base generates. Build a palette to check your own.'}
        </p>
        {shownGroups.map((g) => (
          <div key={g.job} className="cc-pair-group" role="group" aria-labelledby={`cc-group-${g.job}`}>
            <p id={`cc-group-${g.job}`} className="cc-pair-group-title">
              {g.title}
              {g.note && <span className="cc-pair-group-note">{g.note}</span>}
            </p>
            <div className="cc-pair-grid">
              {g.pairs.map((p) => {
                const r = ratioStr(p.ratio)
                const isCurrent = p.fg === fg && p.bg === bg
                return (
                  <button
                    key={`${p.fg}-${p.bg}`}
                    type="button"
                    className="cc-pair"
                    aria-pressed={isCurrent}
                    onClick={() => { setFgHex(p.fg); setBgHex(p.bg) }}
                    aria-label={`Check ${p.label}, ${r} to 1, ${markOf(p.ratio)}`}
                  >
                    <span className="cc-pair-chip" ref={pairRef(p.fg, p.bg)} aria-hidden="true">Aa</span>
                    <span className="cc-pair-body">
                      <span className="cc-pair-label">{p.label}</span>
                      <span className="cc-pair-meta">
                        <span className="cc-pair-ratio">{r}:1</span>
                        <span className={`cc-pair-mark cc-tone--${toneOf(p.ratio)}`}>{markOf(p.ratio)}</span>
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        {stacked && pairs.length > PAIRS_COLLAPSED && (
          <ToolButton
            variant="quiet"
            className="cc-pairs-more"
            aria-expanded={showAllPairs}
            onClick={() => setShowAllPairs((on) => !on)}
          >
            {showAllPairs ? 'Show fewer pairs' : `Show all ${pairs.length} pairs`}
          </ToolButton>
        )}
      </section>
    </div>
  )

  const panelBody = (
    <>
    <ToolSection label="WCAG 2.2" className="cc-tests-sec">
      <ul className="cc-tests">
        {TESTS.map((t) => {
          const pass = passes(t.min)
          return (
            <li key={t.label} className={pass ? 'cc-check cc-check--pass' : 'cc-check cc-check--fail'}>
              <ToolIcon name={pass ? 'check-circle' : 'x-circle'} size={16} className={`cc-check-ico cc-ico--${pass ? 'ok' : 'err'}`} />
              <span className="cc-check-name">{t.label}</span>
              <span className="cc-check-need">{t.min}:1</span>
              <span className={`cc-check-mark cc-tone--${pass ? 'ok' : 'err'}`}>{pass ? 'Pass' : 'Fail'}</span>
            </li>
          )
        })}
      </ul>
      <div className="cc-note">
        <ul className="cc-explain">
          <li><strong>AA</strong> is the usual target: 4.5:1 for normal text, 3:1 for large text, icons and input borders.</li>
          <li><strong>AAA</strong> is stricter: 7:1 for normal text and 4.5:1 for large text. UI components have no AAA level.</li>
          <li><strong>Large text</strong> is 24px and up, or 18.66px and up if bold.</li>
        </ul>
        {/* A plain anchor: a router Link adds nothing to a new tab. The visible
            words stay the accessible name, with the new-tab hint appended. */}
        <a className="cc-note-link" href="/learn/colour-contrast" target="_blank" rel="noopener">
          How contrast is measured
          <ToolIcon name="arrow-square-out" size={14} />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </div>
    </ToolSection>

    <ToolSection label="Nearest passing colours" className="cc-fixes-sec">
      {/* The section reserves a fixed height, so the page does not change
          height as the pair changes: a hidden copy of the fullest state shares
          the cell with what is showing. Its rows use the real classes and
          buttons at the longest real wording ("Lighten", the 4.5:1 lede, and
          the longest of "background" and the palette's role names), so it
          wraps wherever a live row wraps. From 901px
          it holds the lede and one row (the page is as tall as its main
          column there, so the panel does not set it); below that it holds
          the lede and two rows, because the panel sits in the page flow.
          Below 901px the panel's bottom edge stays still; from 901px it
          moves down one row (about 69px) when a pair needs two fixes, and
          the page height does not change. Two rows there would leave a
          blank under the usual single fix.
          Its words are CSS generated content, so they are in no one's page
          text: not a screen reader's, a find, or a test's. */}
      <div className="cc-fixes-body">
        <div className="cc-fixes-live">
          {goal ? (
            fixes.length > 0 ? (
              <>
                <p className="cc-lede">
                  {goal.level === 'AA' ? 'To reach AA (4.5:1) for body text, change one colour:' : 'To reach AAA (7:1), change one colour:'}
                </p>
                <div className="cc-fixes">
                  {shownFixes.map((fix) => (
                    <div key={fix.key} className="cc-fix">
                      <span className="cc-fix-chip" ref={pairRef(fix.fg, fix.bg)} aria-hidden="true">Aa</span>
                      <span className="cc-fix-desc">
                        {fix.tint ? (
                          <span className="cc-fix-line">Use {fix.name} {fix.tint} (<strong>{fix.hex}</strong>)</span>
                        ) : (
                          <span className="cc-fix-line">{fix.verb} {sideNames[fix.side]} to <strong>{fix.hex}</strong></span>
                        )}
                        <span className="cc-fix-ratio cc-tone--ok">{ratioStr(fix.ratio)}:1</span>
                      </span>
                      <ToolButton variant="quiet" className="cc-fix-use" aria-label={`Use ${fix.hex} for the ${fix.side}`} title="Use this colour in the checker only" onClick={() => applyFix(fix)}>Use</ToolButton>
                      {fix.column >= 0 && (narrowActions ? (
                        <ToolButton variant="square" icon="check" className="cc-fix-apply" aria-label={`Apply to palette: ${fix.name} ${fix.hex}`} title="Apply to palette" onClick={() => applyToPalette(fix)} />
                      ) : (
                        <ToolButton variant="quiet" className="cc-fix-apply" onClick={() => applyToPalette(fix)}>Apply to palette</ToolButton>
                      ))}
                      <ToolButton variant="square" icon="copy" className="cc-fix-copy" aria-label={`Copy ${fix.hex}`} title={`Copy ${fix.hex}`} onClick={() => onCopy?.(fix.hex)} />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="cc-hint cc-unfixable">
                Neither colour can reach {goal.min}:1 on its own here: they sit
                too close in lightness. Change both, or start from a palette pair.
              </p>
            )
          ) : (
            <p className="cc-hint cc-nothing">Passes every WCAG 2.2 check. Nothing to change.</p>
          )}
        </div>
        <div className="cc-fixes-ghost" aria-hidden="true" inert>
          <p className="cc-lede" data-t="To reach AA (4.5:1) for body text, change one colour:" />
          <div className="cc-fixes">
            {['text', 'background'].map((side) => (
              <div key={side} className="cc-fix">
                <span className="cc-fix-chip" />
                <span className="cc-fix-desc">
                  <span className="cc-fix-line"><span data-t={`Lighten ${reserveWord(side)} to `} /><strong data-t="#DDDDDD" /></span>
                  <span className="cc-fix-ratio" data-t="4.50:1" />
                </span>
                <ToolButton variant="quiet" className="cc-fix-use" tabIndex={-1}><span data-t="Use" /></ToolButton>
                {narrowActions ? (
                  <ToolButton variant="square" icon="check" className="cc-fix-apply" tabIndex={-1} />
                ) : (
                  <ToolButton variant="quiet" className="cc-fix-apply" tabIndex={-1}><span data-t="Apply to palette" /></ToolButton>
                )}
                <ToolButton variant="square" icon="copy" className="cc-fix-copy" tabIndex={-1} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </ToolSection>
    </>
  )

  return (
    <ToolLayout
      className="cc"
      title="Contrast Checker"
      titleId="cc-title"
      back={back}
      data-from={handoff.from || undefined}
      data-fg-role={fgRole || undefined}
      data-bg-role={bgRole || undefined}
      items={toolbarItems}
      primary={detailsPill ? <>{detailsPill}<ExportMenu label="Copy" icon="copy" items={copyItems} /></> : <ExportMenu label="Copy" icon="copy" items={copyItems} />}
    >
      <ToolGrid>
        <ToolMain>
          {/* First thing on the page at every width: the two colours being checked. */}
          <div className="cc-pairbar" role="group" aria-label="Colours to check">
            <HexField
              id="cc-fg" label="Text colour" short="Text" roleText={sideRole(fg, fgRole)}
              raw={fgInput} valid={fgValid} committed={fg}
              onRaw={setSide(setFgInput, setFg)} onBlur={() => setFgInput(fg)}
              onTouch={() => setTarget('text')}
            />
            <ToolButton
              variant="square"
              icon={stacked ? 'arrows-down-up' : 'arrows-left-right'}
              iconSize={16}
              className="cc-swap"
              onClick={swap}
              aria-label="Swap text and background"
              title="Swap text and background"
            />
            <HexField
              id="cc-bg" label="Background colour" short="Background" roleText={sideRole(bg, bgRole)}
              raw={bgInput} valid={bgValid} committed={bg}
              onRaw={setSide(setBgInput, setBg)} onBlur={() => setBgInput(bg)}
              onTouch={() => setTarget('background')}
            />
          </div>

          {ratioInStrip && ratioBlock}

          {/* The preview: the pair set as a real page, on the shared stage. Both scenes are
              painted in the pair as given and never correct it, so a failing pair looks as bad
              as it is. The frame is one fixed height (sized to the room), whatever is in it. */}
          <div ref={frameRef} className="cc-frame" data-scene={sceneId}>
            <div className="cc-stage" hidden={pairsOpen}>
              <PreviewStage
                inline
                layout={stageTabs ? 'tabs' : 'phone'}
                scenes={CONTRAST_SCENES}
                sceneId={sceneId}
                sceneName={previewScene.name}
                onScene={setSceneId}
                theme={previewTheme}
                onTheme={setSceneTheme}
                checkLabel={isText ? 'Check sizes' : 'Check parts'}
                check={check}
                traceOnCheck={false}
                onCheckChange={setCheck}
                legendTitle={isText ? 'Sizes' : 'Parts'}
                legend={stageTabs ? (isText ? textLegend(fg) : formLegend(fg)) : []}
                flag={isText ? textFlag(ratio) : formFlag(ratio)}
                footerActions={previewActs}
                panes={[{ key: sceneId, node: previewNode }]}
                viewport={stageTabs ? { width: 960, height: 560 } : { width: 360, height: 720 }}
              />
            </div>
            {pairsOpen && (
              <div className="cc-pairs-view">
                <button type="button" className="ps-quiet cc-back" onClick={() => setShowPairs(false)}>Back to preview</button>
                {stripEl}
              </div>
            )}
          </div>
        </ToolMain>

        {tabsLayout && (
          <ToolPanel label="Contrast result" className="cc-panel">
            {!ratioInStrip && ratioBlock}

            {panelBody}
          </ToolPanel>
        )}
      </ToolGrid>

      {!tabsLayout && detailsOpen && (
        <div ref={detailsSheet} className="cc-sheet" role="dialog" aria-modal="true" aria-label="Details" tabIndex={-1}>
          <button type="button" className="cc-sheet-x" aria-label="Close details" onClick={closeDetails}><ToolIcon name="x" size={20} /></button>
          <p className="cc-sheet-t">Details</p>
          <div className="cc-sheet-body">
            {panelBody}
            {stripEl}
          </div>
        </div>
      )}

      {dialogOpen && (
        <ContrastPreviewDialog
          fg={fg}
          bg={bg}
          ratio={ratio}
          initialTheme={previewTheme}
          paletteColors={context ? design?.palette?.colors : null}
          onClose={closeDialog}
        />
      )}
    </ToolLayout>
  )
}
