import { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo, useId, Suspense } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useProject } from '../contexts/ProjectContext'
import { useSaveOver } from '../contexts/SaveOverContext'
import { fileName } from '../utils/exportFileName'
import { useSubscription } from '../contexts/SubscriptionContext'
import { useProModal } from '../contexts/ProModalContext'
import ColorPickerPop from '../components/ColorPickerPop'
import AngleWheel from '../components/tool/AngleWheel'
import { TintPop, TintStrip } from '../components/tool/GradientTints'
import { prefersReducedMotion } from '../components/spectrum/reducedMotion'
import {
  ToolLayout, ToolButton, ToolGrid, ToolMain, ToolPanel, ToolSection, ToolPills, ToolSlider, ToolIcon, SlidePills,
} from '../components/tool/ToolLayout'
import { gradientCssIn, gradientCssText, gradientSvg } from '../utils/gradientExport'
import { capabilitiesFor, pressOutcome } from '../utils/gradientCapabilities'
import { DEFAULT_CENTRE, cleanCentre, isDefaultCentre } from '../utils/gradientCentre'
import { CentreFields } from '../components/tool/GradientCentre'
import GradientStage from '../components/tool/GradientStage'
import GradientRail from '../components/tool/GradientRail'
import GradientToolbar from '../components/tool/GradientToolbar'
import GradientPanel from '../components/tool/GradientPanel'
import GradientMessages, { useGradientMessages } from '../components/tool/GradientMessages'
import { settleOrder, stopName, panelName } from '../utils/gradientStage'
import { FILL_SHAPES, fillPngSize } from '../utils/gradientFillShapes'
import SaveShareMenu, { SaveShareItem } from '../components/tool/SaveShareMenu'
import { GRAD_TYPES, rollGradient, parseMoodFilters, moodFor, moodWords, poolMatching } from '../utils/gradientRandom'
import { pushRecent } from '../utils/gradientScore'
import useShiftSelect from '../hooks/useShiftSelect'
import { rangeOf, toggleIn, shiftGroup, removable } from '../utils/stopSelection'
import { emptyHistory, recordLook, undoLook, redoLook, canUndo, canRedo, startsBurst, isTextEntry, historyShortcut } from '../utils/gradientHistory'
import useMediaQuery from '../hooks/useMediaQuery'
import useToolSheet from '../hooks/useToolSheet'
import scrollCue from '../utils/scrollCue'
import { useEscapeLayer } from '../components/palette/escapeLayer'
import { hexToOklch } from '../utils/colors'
import { normaliseHex, newStopColour, presetMatches } from '../utils/gradientEdit'
import { labelFor, paletteChips, activeShades } from '../utils/paletteRoles'
import { DEFAULT_DESIGN } from '../data/designDefaults'
import CssLines from '../components/tool/GradientCssLines'
import { allColoursLocked, nextPaintTarget } from '../utils/gradientPaint'
import { NO_GEOMETRY_LOCKS, normaliseStop, normaliseStops, clearStopLocks, hasStopLock, setStopLock, parseGeometryLocks, lockedRollOptions } from '../utils/gradientLocks'
import MenuSelect from '../components/tool/MenuSelect'
import { gradientCss, gradientToolUrl, decodeGradientParams, meshLayoutFromParams } from '../data/gradientGallery'
import { LIBRARY_GRADIENT_ROWS } from '../data/gradientLibrary'
import { galleryTier } from '../utils/lockedPreview'
import { openGradientRows } from '../utils/gradientMoods'
import { consumeGradientDraft, readGradientDraft } from '../utils/colorHandoff'
import { isOnLink } from '../utils/elementSignature'
import { useAuth } from '../contexts/AuthContext'
import { useLoginPrompt } from '../contexts/LoginPromptContext'
import useExportGate from '../hooks/useExportGate'
import useGradientSubmissionMigration from '../hooks/useGradientSubmissionMigration'
import GradientFx from '../components/tool/GradientFx'
import { useTheme } from '../contexts/ThemeContext'
import { lazyRoute as lazy } from '../utils/lazyRoute'
import { FILL_STYLES, FIXED_SHAPE_STYLES, isPreviewStyle, meshLayoutPoints, meshGround, cleanMeshLayout, previewId, specName, splitPreview } from '../utils/gradientPreviewStyles'
import GradientArtworkEditor from '../components/tool/GradientArtworkEditor'
import GradientFillPanel from '../components/tool/GradientFillPanel'
import { buildPickerPresets } from '../utils/pickerPresets'
import GradientPickPanel from '../components/tool/GradientPickPanel'
import GradientPresetPanel from '../components/tool/GradientPresetPanel'
import GradientRandomPanel from '../components/tool/GradientRandomPanel'
import FillStylePicker from '../components/tool/FillStylePicker'
import LegacyGradientsPrompt from '../components/LegacyGradientsPrompt'
import CommunitySubmitDialog from '../components/tool/CommunitySubmitDialog'
import useModalDialog from '../hooks/useModalDialog'
import useCommunitySubmitGate from '../hooks/useCommunitySubmitGate'
import { buildGradientPayload } from '../utils/gradientSubmissions'
import { buildQueueRecord } from '../utils/communityQueue'
import { loadCommunityQueue } from '../utils/loadCommunityQueue'
import { isPostLimit } from '../utils/communityLimits'
import { getOwnerHandle } from '../utils/constants'
import { stashPendingSave, clearPendingSave, takePendingSave } from '../utils/pendingSave'
// This page's own sheet. Every rule is scoped under `.grd`, the page root, so
// nothing depends on import order.
// tool-shell.css is the shared tool shell the other tool pages load too.
import '../styles/deferred/tool-shell.css'
import '../styles/pages/gradient-fill.css'
import '../styles/pages/gradient.css'
import '../styles/pages/gradient-panel.css'

// ── Gradient ──
// The standalone /create/gradient tool, rebuilt to the design
// (UIL4B App.dc.html, `isGradient`, D:610-716): the shared sticky
// tool toolbar, a canvas + stop rail + code well on the left, and a 336px card
// of STOPS / SELECTED STOP / GEOMETRY on the right, with the twelve presets
// under both (6x2, 4x3 or 2x6 by width). Every function the previous build had is
// kept and placed in that layout — see the notes at each block. It reads + writes
// the shared design.gradient (ProjectContext) so a gradient authored here survives
// a jump to any other colour tool. (Class prefix `grd-`.)

// How long a community submission waits for the queue before it says so. Offline,
// Firestore holds the write and never rejects.
const SUBMIT_TIMEOUT_MS = 8000
// A free-form document id for one submission (crypto.randomUUID where it exists).
const newSubmissionId = () => (globalThis.crypto?.randomUUID?.() ?? `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`)

// ── Random settings ──
// What Random and Shuffle from palette may make. A group holds the values that
// are allowed; 'Any' means the weights decide. The choice is kept for the
// session only.
const FILTER_KEY = 'vs-gradient-shuffle-filters'
const ANY = 'Any'
const COUNT_OPTIONS = [ANY, 2, 3, 4, 5]
// `pool` is the colours Shuffle from palette draws from, as upper-case hexes. Empty
// means every palette colour. An entry saved before the pool existed has none and
// reads as empty.
// `hue`, `tone`, `use` and `base` are the mood filters (utils/gradientRandom): Warm,
// Light, Hero and a base colour. Each is null when off. Hue and Tone are free; Use and
// Base colour are Pro, so a free account's saved Use or Base is read but not rolled.
// `source` is the Colours row: where Random's colours come from ('any', 'palette' or 'picked').
const SOURCES = ['any', 'palette', 'picked']
const DEFAULT_FILTERS = { types: [ANY], counts: [ANY], pool: [], source: 'any', hue: null, tone: null, use: null, base: null }
// The geometry locks (type, angle, interpolation) are kept for the session beside
// the filters. An older filters entry's `keepAngle: true` becomes the angle lock
// on load (parseGeometryLocks), and the filters no longer carry it.
const LOCKS_KEY = 'vs-gradient-locks'
// Random draws the interpolation space (Perceived 70%, Standard 30% where it stays
// clean), so the interpolation lock keeps something and is shown.
const RANDOM_DRAWS_SPACE = true
function readLocks() {
  try { return parseGeometryLocks(sessionStorage.getItem(LOCKS_KEY), sessionStorage.getItem(FILTER_KEY)) } catch { /* storage blocked */ }
  return parseGeometryLocks(null, null)
}
const HEX_6 = /^#[0-9A-F]{6}$/
function readFilters() {
  try {
    const f = JSON.parse(sessionStorage.getItem(FILTER_KEY) || 'null')
    const ok = (arr, allowed) => Array.isArray(arr) && arr.length > 0 && arr.every((v) => allowed.includes(v))
    if (f && ok(f.types, [ANY, ...GRAD_TYPES]) && ok(f.counts, COUNT_OPTIONS)) {
      const pool = Array.isArray(f.pool) ? [...new Set(f.pool.filter((h) => typeof h === 'string' && HEX_6.test(h)))] : []
      return { types: f.types, counts: f.counts, pool, source: SOURCES.includes(f.source) ? f.source : 'any', ...parseMoodFilters(f) }
    }
  } catch { /* storage blocked or unreadable: the defaults stand */ }
  return DEFAULT_FILTERS
}
// The engine's view of a filter: an empty list means Any.
const engineFilters = (f, isPro) => ({
  types: f.types.includes(ANY) ? [] : f.types,
  counts: f.counts.includes(ANY) ? [] : f.counts,
  ...moodFor(f, isPro),
})
// The pool colours that are still on offer, in the order they were picked. A colour
// the palette no longer holds is ignored rather than deleted, so coming back to the
// same palette finds the pick again.
const livePool = (pool, colours) => {
  const offered = new Set(colours.map((c) => c.hex.toUpperCase()))
  return (pool || []).filter((h) => offered.has(h))
}
// True when any setting narrows what Random and Shuffle may make from the default.
// Picked colours count from two up, the same rule Shuffle from palette uses. A lock
// is not a setting here: it sits beside the control it keeps.
const isNarrowed = (f, colours) => !f.types.includes(ANY) || !f.counts.includes(ANY) || f.source === 'palette' || (f.source === 'picked' && livePool(f.pool, colours).length >= 2) || moodWords(f).length > 0
// "Linear and radial", "2, 3 and 4": what the live region says after a press.
const sentence = (vals) => {
  const t = vals.map((v) => String(v).toLowerCase())
  return t.length < 2 ? t.join('') : `${t.slice(0, -1).join(', ')} and ${t[t.length - 1]}`
}

// One row of toggle buttons that can hold more than one value. A press picks
// only that value; Shift, Ctrl or Cmd adds or removes it; on a touch screen a
// tap adds or removes. Space and Enter fire the same click, so Shift+Space
// and Shift+Enter add or remove from the keyboard.
// `lockedNote` is the reason a lock has overruled this row (Type by a type lock,
// Stops by a stop lock): the pills stay as the person set them, a press does
// nothing, and the note under the label says why. Unlocking brings the row back.
function FilterGroup({ label, options, value, onChange, coarse, onAnnounce, lockedNote }) {
  const { select, isOn } = useShiftSelect({ value, onChange, any: options.includes(ANY) ? ANY : null, fallback: options.includes(ANY) ? ANY : options[0], coarse })
  // Roving tabindex: the group is one Tab stop, on the first pressed option (or
  // the one the arrows last reached). ←/→ move focus, Home/End jump to the ends.
  const [rove, setRove] = useState(null)
  const firstOn = Math.max(0, options.findIndex((o) => isOn(o)))
  const stop = rove != null && rove < options.length ? rove : firstOn
  const onKeyDown = (e) => {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    let to = null
    if (e.key in keys) to = (stop + keys[e.key] + options.length) % options.length
    else if (e.key === 'Home') to = 0
    else if (e.key === 'End') to = options.length - 1
    if (to == null) return
    e.preventDefault()
    setRove(to)
    e.currentTarget.querySelectorAll('button')[to]?.focus()
  }
  return (
    <div className="grd-shuf-row" data-locked={lockedNote ? '' : undefined}>
      <span className="grd-shuf-k" id={`grd-shuf-${label}`}>{label}</span>
      {lockedNote && <p className="grd-shuf-lock" id={`grd-shuf-lock-${label}`}>{lockedNote}</p>}
      <SlidePills
        className="tl-pills"
        role="group"
        aria-labelledby={`grd-shuf-${label}`}
        aria-disabled={lockedNote ? 'true' : undefined}
        aria-describedby={lockedNote ? `grd-shuf-lock-${label}` : undefined}
        onKeyDown={onKeyDown}
        value={options.filter(isOn).join('|')}
      >
        {options.map((o, i) => (
          <button
            key={String(o)}
            type="button"
            className={`tl-pill${isOn(o) ? ' is-on' : ''}`}
            aria-pressed={isOn(o)}
            tabIndex={i === stop ? 0 : -1}
            onFocus={() => setRove(i)}
            onClick={(e) => { if (lockedNote) return; select(o, e); onAnnounce?.(label) }}
          >{String(o)}</button>
        ))}
      </SlidePills>
    </div>
  )
}

// Starter presets: twelve ready-to-use gradients for real interfaces, nine
// linear and three radial. Each carries what it is good for, so the list reads
// as a set of answers rather than a spread of colours. They differ in shape on
// purpose: two- and three-stop ramps, dark-to-light and light-to-dark, a ramp
// that travels a long way round the hue wheel (Aurora), and soft radials whose
// centre is a colour, not a lamp. They are drawn in OKLCH (`space`), so a ramp
// between two hues keeps its lightness and chroma instead of going grey in the
// middle; stops are placed where the hue changes. None repeats a gradient from
// the library. The grid shows exactly these twelve, 6x2, 4x3 or 2x6.
const PRESETS = [
  { n: 'House Signal', use: 'App or hero background', type: 'Linear', angle: 160, space: 'oklch', stops: [{ color: '#0F0F10', position: 0 }, { color: '#2A60E8', position: 60 }, { color: '#E9FF64', position: 100 }] },
  { n: 'Rose Quartz', use: 'Soft hero or card wash', type: 'Linear', angle: 135, space: 'oklch', stops: [{ color: '#FFE3EC', position: 0 }, { color: '#F7A8C4', position: 50 }, { color: '#B58CF0', position: 100 }] },
  { n: 'Citrus Glow', use: 'Banner or call to action', type: 'Linear', angle: 120, space: 'oklch', stops: [{ color: '#FFD84D', position: 0 }, { color: '#FF8A3D', position: 55 }, { color: '#F0436A', position: 100 }] },
  { n: 'Deep Water', use: 'Dashboard or header', type: 'Linear', angle: 180, space: 'oklch', stops: [{ color: '#04243A', position: 0 }, { color: '#0B6E8A', position: 55 }, { color: '#3CD6C0', position: 100 }] },
  { n: 'Carbon', use: 'Dark surface or button', type: 'Linear', angle: 145, space: 'oklch', stops: [{ color: '#0F1116', position: 0 }, { color: '#707A8E', position: 100 }] },
  { n: 'Aurora', use: 'Feature band or banner', type: 'Linear', angle: 100, space: 'oklch', stops: [{ color: '#0B1B3A', position: 0 }, { color: '#1FB6A6', position: 55 }, { color: '#C6F36B', position: 100 }] },
  { n: 'Afterglow', use: 'Landing page hero', type: 'Linear', angle: 170, space: 'oklch', stops: [{ color: '#14234F', position: 0 }, { color: '#E0788C', position: 55 }, { color: '#FFD9A0', position: 100 }] },
  { n: 'Sage Paper', use: 'Quiet page background', type: 'Linear', angle: 160, space: 'oklch', stops: [{ color: '#F8F3E6', position: 0 }, { color: '#9FC2A8', position: 100 }] },
  { n: 'Fog Bank', use: 'Header or footer fade', type: 'Linear', angle: 180, space: 'oklch', stops: [{ color: '#F0F3F8', position: 0 }, { color: '#64738E', position: 100 }] },
  { n: 'Lilac Halo', use: 'Spotlight behind a card', type: 'Radial', angle: 90, space: 'oklch', stops: [{ color: '#F4F1FF', position: 0 }, { color: '#C9BEFF', position: 55 }, { color: '#8E7CF0', position: 100 }] },
  { n: 'Rose Ember', use: 'Glow behind a product', type: 'Radial', angle: 90, space: 'oklch', stops: [{ color: '#F4A58C', position: 0 }, { color: '#D4476B', position: 55 }, { color: '#3A1238', position: 100 }] },
  { n: 'Tidepool', use: 'Cool focal background', type: 'Radial', angle: 90, space: 'oklch', stops: [{ color: '#58B2D4', position: 0 }, { color: '#1E5FB8', position: 50 }, { color: '#0A1D4D', position: 100 }] },
]

// A taste of the library for its panel: one chip per mood, each painted with a
// gradient this viewer can open in full, so the strip shows range instead of six
// warm rows. Each chip links to the library filtered to that mood (`?mood=`,
// read by GradientGallery). The swatch is picked in the component from the rows
// the viewer's tier can open (exploreTaste), never from a fixed row, so a row
// the library withholds from them never reaches the page.
const EXPLORE_MOODS = ['warm', 'cool', 'dark', 'light', 'pastel', 'vivid']

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// A palette colour counts only if it's a full 6-digit hex (3-digit shorthand
// and blanks are rejected) — shared by every palette-sampling path below so the
// rule can't drift between call sites.
const isValidHex = (c) => /^#[0-9a-f]{6}$/i.test(c || '')

// The starting look is the first preset: its stops, and this one angle. A first
// visit and Reset both read it (Reset applies PRESETS[0]), so they cannot drift.
const OPENING_GRADIENT = PRESETS[0]
const DEFAULT_ANGLE = OPENING_GRADIENT.angle
// The name of the preset these stops still are, for the label on the picture.
const presetNameFor = (stops) => PRESETS.find((p) => p.stops.length === stops.length
  && p.stops.every((s, i) => s.color.toUpperCase() === stops[i].color.toUpperCase() && s.position === stops[i].position))?.n
const DEFAULT_STOPS = () => OPENING_GRADIENT.stops.map(s => ({ ...s }))
const MAX_STOPS = 12
const MIN_STOPS = 2

// Palette colours → evenly spread stops. Same shape the "Import colours" path
// builds, so a palette carried in from the Palette Builder lands identically to
// one imported here.
const stopsFromColors = (colors) => colors.map((color, i) => ({
  color: color.toUpperCase(),
  position: Math.round((i / (colors.length - 1)) * 100),
}))

// Export formats the code well can show. Which of them a mode offers comes from
// gradientCapabilities, so a format a mode cannot produce is absent, not disabled.
const EXPORT_FORMATS = [
  { id: 'css', label: 'CSS' },
  { id: 'tailwind', label: 'Tailwind' },
  { id: 'svg', label: 'SVG' },
]

// One face of the code well's Copy button: an icon and a label. The button stacks
// several in one grid cell (see .grd-copy-stack), so its width is the widest face
// and never moves between "Copy CSS", "Copy Tailwind", "Copy SVG" and "Copied".
function CopyFace({ icon, className, children }) {
  return (
    <span className={`grd-copy-face${className ? ` ${className}` : ''}`}>
      <ToolIcon name={icon} size={14} />
      <span>{children}</span>
    </span>
  )
}

// Turn a CSS gradient value into a Tailwind arbitrary value. Tailwind reads
// underscores as spaces inside arbitrary values, so every space becomes `_`.
const tailwindValue = (css) => `bg-[${css.replace(/ /g, '_')}]`

// INTERPOLATION — the design's GEOMETRY "Interpolation: OKLCH | sRGB" control
// (D:692-699), implemented for real. `in oklch` is a CSS Color 4 colour-
// interpolation method; it goes after the angle/position part of the gradient
// function (`linear-gradient(135deg in oklch, …)`, `radial-gradient(in oklch,
// …)`, `conic-gradient(from 90deg at 50% 50% in oklch, …)`). sRGB is the
// function's default, so it writes nothing.
//
// The control shows plain words and keeps the real space name on demand: the
// pill's accessible name and hover text carry it, and `hint` is the visible
// line under the pills for the chosen option (so touch and keyboard see it
// too). `srgb` is gamma-encoded sRGB, the CSS default — not linear light — so
// it is "Standard", not "Linear".
const SPACES = [
  { value: 'oklch', label: 'Perceived', real: 'OKLCH', hint: 'OKLCH: blends the way the eye sees colour, so steps look even' },
  { value: 'srgb', label: 'Standard', real: 'sRGB', hint: 'sRGB: the CSS default, blends the raw red, green and blue values' },
].map((o) => ({ ...o, ariaLabel: `${o.label} (${o.real})`, title: o.hint }))

// A browser without `in oklch` (Chrome < 111, Safari < 16.2) drops the whole
// declaration, and the canvas would paint nothing. It paints the sRGB twin
// instead; the COPIED code still says what the person chose.
const supportsOklchGradients = (() => {
  try { return typeof CSS !== 'undefined' && CSS.supports('background-image', 'linear-gradient(90deg in oklch, red, blue)') } catch { return false }
})()

// Ten starter colours, offered in the palette row while there is no palette to
// draw from. Each has a name so its chip reads as more than a hex.
const STARTER_COLOURS = [
  { hex: '#2F6BFF', name: 'Starter blue' }, { hex: '#1B3FA8', name: 'Starter navy' },
  { hex: '#8B5CF0', name: 'Starter violet' }, { hex: '#E894AC', name: 'Starter pink' },
  { hex: '#E0784E', name: 'Starter orange' }, { hex: '#D9B93C', name: 'Starter gold' },
  { hex: '#3FAFA0', name: 'Starter teal' }, { hex: '#52A069', name: 'Starter green' },
  { hex: '#0B0C0E', name: 'Starter ink' }, { hex: '#F7F7F4', name: 'Starter paper' },
]

// The most items the palette row draws, which fit one row. A palette past it shows
// one fewer colour and a "+N more" link in the last place.
const MAX_CHIPS = 9
const MAX_CHIPS_COARSE = 6

// One tab stop for a row of buttons inside `rootRef`. The item last focused takes
// tabindex 0 (else `start(items)`, else the first) and the rest -1; Left, Right,
// Home and End move focus. Tabindex is written to the DOM after each render, so a
// row whose items come and go needs no bookkeeping. Unless `remember` is set,
// leaving the row forgets the last item, so the next Tab in lands on `start` again.
function useRoving(rootRef, selector, start, remember = false) {
  const last = useRef(null)
  const items = useCallback(() => [...(rootRef.current?.querySelectorAll(selector) || [])], [rootRef, selector])
  const apply = useCallback(() => {
    const list = items()
    if (!list.length) return
    const stop = list.includes(last.current) ? last.current : (start?.(list) || list[0])
    list.forEach((el) => { el.tabIndex = el === stop ? 0 : -1 })
  }, [items, start])
  useEffect(apply)
  const onFocus = (e) => {
    const el = e.target.closest?.(selector)
    if (!el) return
    last.current = el
    apply()
  }
  const onBlur = (e) => {
    if (remember || rootRef.current?.contains(e.relatedTarget)) return
    last.current = null
    apply()
  }
  const onKeyDown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const el = e.target.closest?.(selector)
    if (!el) return
    const list = items()
    const at = list.indexOf(el)
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: list.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    list[Math.max(0, Math.min(list.length - 1, to))]?.focus()
  }
  return { onFocus, onBlur, onKeyDown }
}

// A round colour chip that sets the selected stop(s). The chosen state is a ring
// and a tick, so it never rests on colour alone; the tick takes white or
// near-black ink by the chip's own lightness.
function ColourChip({ hex, label, on, unavailable = false, onPick }) {
  const light = useMemo(() => hexToOklch(hex)[0] >= 60, [hex])
  const name = `${label}, ${hex}${on ? ', in this gradient' : ''}`
  return (
    <button
      type="button"
      className={`grd-chip${on ? ' is-on' : ''}${light ? ' is-light' : ''}`}
      style={{ background: hex }}
      aria-pressed={on}
      aria-disabled={unavailable || undefined}
      aria-describedby={unavailable ? 'grd-paint-locked' : undefined}
      aria-label={name}
      title={name}
      onClick={() => onPick(hex, label)}
    >
      {on && <ToolIcon name="check" size={12} />}
    </button>
  )
}


// What the status line's last sentence was about: the target stop(s), every stop's
// colour and which colours are locked. Once any changes the sentence is stale and
// the line goes back to saying what the next press will do.
const paintKey = (idxs, list) => `${idxs.join(',')}|${list.map((st) => st.color).join('')}|${list.map((st) => (st.lockColour ? 1 : 0)).join('')}`

// Whether a patch would leave the stop as it is (colours compare without regard to case).
const samePatch = (stop, patch) => !stop || Object.keys(patch).every((k) => String(stop[k]).toLowerCase() === String(patch[k]).toLowerCase())

// Hex text field with a local draft, so partially-typed values aren't wiped by
// the controlled stop colour on every keystroke. It commits while typing once
// there are six digits (with or without #) and on a paste; Enter and blur also
// take a 3-digit hex. Text that is not a hex leaves the stop's last colour in
// place, and blur or Escape put that colour back in the field.
// A field where Escape means "undo my edit": text-like inputs and textareas, not buttons, boxes or sliders.
function isEditingField(el) {
  if (!el || !el.tagName) return false
  if (el.tagName === 'TEXTAREA' || el.isContentEditable) return true
  return el.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color', 'file'].includes(el.type)
}

function StopHexInput({ color, label, onCommit, placeholder }) {
  const [draft, setDraft] = useState(color.toUpperCase())
  // Enter and Escape blur the field themselves; the blur that follows has nothing left to do.
  const handled = useRef(false)
  useEffect(() => { setDraft(color.toUpperCase()) }, [color])
  // An empty shared field (mixed colours) is not a mistake until something is typed.
  const valid = normaliseHex(draft) !== null || (!!placeholder && draft === '')
  const revert = () => setDraft(color.toUpperCase())
  const commit = (hex) => { setDraft(hex); onCommit(hex) }
  return (
    <span className="grd-hex-field">
      <input
        type="text"
        className="grd-hex"
        value={draft}
        onChange={(e) => {
          const v = e.target.value
          setDraft(v)
          const hex = normaliseHex(v)
          const pasted = e.nativeEvent.inputType === 'insertFromPaste'
          if (hex && (pasted || v.trim().replace('#', '').length === 6)) commit(hex)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            const hex = normaliseHex(draft)
            if (hex) commit(hex)
            else revert()
            handled.current = true
            e.currentTarget.blur()
          } else if (e.key === 'Escape') {
            revert()
            // In the phone sheet focus stays put, so a second Escape can close the sheet.
            if (!e.currentTarget.closest('.grd-sheet')) {
              handled.current = true
              e.currentTarget.blur()
            }
          }
        }}
        onBlur={() => {
          if (handled.current) { handled.current = false; return }
          const hex = normaliseHex(draft)
          if (hex) commit(hex)
          else revert()
        }}
        aria-label={label}
        placeholder={placeholder}
        aria-invalid={!valid}
        spellCheck="false"
        autoComplete="off"
      />
      {!valid && <span className="grd-field-error" role="status">Use a hex like #2F6BFF</span>}
    </span>
  )
}

// Why Shuffle from palette is inert: its title, its accessible description and
// the toast a press raises all say this.
const SHUFFLE_PALETTE_NEEDS = 'Needs a palette with two or more colours'

// Small lock toggle — pins a setting so it survives a randomise. `on` = locked;
// the glyph flips its shackle to say so. Drawn at the size of the design's
// row-end icon buttons (the stop row's remove ×, 26px) so it sits in a row
// without adding a new control shape.
// `unavailable` keeps the button focusable (aria-disabled, not disabled) and
// inert, so its reason can be read through `describedBy` rather than lost.
const LockBtn = ({ on, onClick, label, className = '', unavailable = false, describedBy, onUnavailable }) => (
  <button
    type="button"
    className={`grd-iconbtn grd-lock${on ? ' is-on' : ''}${className ? ' ' + className : ''}`}
    onClick={unavailable ? onUnavailable : onClick}
    aria-pressed={on}
    aria-disabled={unavailable || undefined}
    aria-describedby={describedBy}
    aria-label={label}
    data-tip={on ? 'Kept: press to release' : 'Keep this value'}
  >
    <ToolIcon name={on ? 'lock-simple' : 'lock-simple-open'} size={13} />
  </button>
)

// The lock label pattern (spec 4.1). `what` is the thing kept, lower case: "stop 2's
// colour", "the angle". `plural` is for a thing named in the plural.
const keepLabel = (on, what, plural = false) => (on
  ? `${what[0].toUpperCase()}${what.slice(1)} ${plural ? 'are' : 'is'} kept. Press to let Random ${plural ? 'change them' : 'change it'}.`
  : `Keep ${what} when you press Random`)

// The line in the Selected stop and Geometry label rows that says what a lock does.
// The short form is for phones under 380px, where the long one would not fit the row.
const LOCK_CAPTION = (
  <span className="grd-lock-cap" aria-hidden="true">
    <span className="grd-lock-cap-long">Lock keeps it when you press Random</span>
    <span className="grd-lock-cap-short">Lock keeps it on Random</span>
  </span>
)

// What Random says when it has nothing to change in the colours.
const EVERY_COLOUR_LOCKED = 'Every colour is locked, so only the shape changed.'

// One row of the Random section: a label, then chips that act as a radio group (one
// value at a time). The group is one Tab stop, on the chosen chip; the arrows move
// and choose. A chip may be `locked` (Pro, for a free account: a press runs
// `onLocked`) or `unavailable` (aria-disabled with a reason, a press runs `onBlocked`).
function RadioRow({ label, options, value, onChange, locked = false, onLocked, onBlocked, children }) {
  const uid = useId().replace(/:/g, '')
  const ref = useRef(null)
  // Where the row runs on past its edge (the chips scroll sideways on desktop when they
  // cannot fit): '' fits, else 'end', 'start' or 'both'. The CSS fades those edges.
  const [more, setMore] = useState('')
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const read = () => {
      const room = el.scrollWidth - el.clientWidth
      setMore(room <= 1 ? '' : el.scrollLeft <= 1 ? 'end' : el.scrollLeft >= room - 1 ? 'start' : 'both')
    }
    read()
    el.addEventListener('scroll', read, { passive: true })
    if (typeof ResizeObserver === 'undefined') return () => el.removeEventListener('scroll', read)
    const watcher = new ResizeObserver(read)
    watcher.observe(el)
    return () => { el.removeEventListener('scroll', read); watcher.disconnect() }
  }, [options.length])
  const live = options.filter((o) => !o.unavailable)
  const stop = (live.find((o) => o.value === value) || live[0])?.value
  const move = (e) => {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    let at = live.findIndex((o) => o.value === stop)
    if (e.key in keys) at = (at + keys[e.key] + live.length) % live.length
    else if (e.key === 'Home') at = 0
    else if (e.key === 'End') at = live.length - 1
    else return
    e.preventDefault()
    const to = live[at]
    ref.current?.querySelector(`[data-v="${String(to.value)}"]`)?.focus()
    if (!locked) onChange(to.value)
  }
  return (
    <div className="grd-gen-row">
      <span className="grd-gen-k" id={`grd-gen-${uid}`}>{label}{locked && <span className="grd-gen-pro"> <ToolIcon name="lock-simple" size={13} />Pro</span>}</span>
      <div className="grd-gen-chips" data-more={more || undefined} role="radiogroup" aria-labelledby={`grd-gen-${uid}`} ref={ref} onKeyDown={move}>
        {options.map((o) => {
          const on = o.value === value
          return (
            <button
              key={String(o.value)}
              type="button"
              role="radio"
              data-v={String(o.value)}
              className={`tl-pill grd-gen-chip${on ? ' is-on' : ''}`}
              aria-checked={on}
              aria-disabled={o.unavailable || undefined}
              tabIndex={o.value === stop ? 0 : -1}
              title={o.unavailable ? o.reason : undefined}
              onClick={() => { if (locked) onLocked?.(); else if (o.unavailable) onBlocked?.(o); else onChange(o.value) }}
            >{o.label}</button>
          )
        })}
      </div>
      {children}
    </div>
  )
}

const HUE_OPTIONS = [{ value: '', label: 'Any' }, { value: 'warm', label: 'Warm' }, { value: 'cool', label: 'Cool' }, { value: 'mono', label: 'Mono' }]
const TONE_OPTIONS = [{ value: '', label: 'Any' }, { value: 'light', label: 'Light' }, { value: 'pastel', label: 'Pastel' }, { value: 'vivid', label: 'Vivid' }, { value: 'dark', label: 'Dark' }]
const USE_OPTIONS = [{ value: '', label: 'Any' }, { value: 'background', label: 'Background' }, { value: 'hero', label: 'Hero' }, { value: 'button', label: 'Button' }, { value: 'card', label: 'Card' }]

// The Random section: what Random makes. Hue, Tone and Colours are free; More options
// holds Use and Base colour (Pro, shown locked to a free account) and the old Type and
// Stops filters. Its status line speaks the summary after a press.
function GenSection({ filters, setFilters, isPro, onPro, moreOpen, onMore, coarse, chips, poolColours, toast, summary, lockedType, lockedStops, panel = false, onFreeType }) {
  const [pickOpen, setPickOpen] = useState(false)
  const live = livePool(filters.pool, poolColours)
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }))
  const palettePoor = chips.length < 2
  const togglePick = (hex) => {
    const h = hex.toUpperCase()
    setFilters((f) => {
      const cur = f.pool || []
      return { ...f, pool: cur.includes(h) ? cur.filter((x) => x !== h) : [...cur, h] }
    })
  }
  const sources = [
    { value: 'any', label: 'Any' },
    { value: 'palette', label: 'Palette', unavailable: palettePoor, reason: SHUFFLE_PALETTE_NEEDS },
    { value: 'picked', label: panel ? 'Pick' : live.length >= 2 ? `${live.length} picked` : 'Pick…' },
  ]
  const typeNote = lockedType ? `Type is locked to ${lockedType}. Unlock it in Shape to use this.` : null
  const stopsNote = lockedStops ? `Locked stops keep the count at ${lockedStops}.` : null
  const base = isPro ? filters.base : null
  const pool = (
    <>
      {(panel || pickOpen) && filters.source === 'picked' && (
        <div className="grd-pool" role="group" aria-label="Colours to shuffle from">
          {poolColours.map((c) => (
            <label key={c.hex} className="grd-pool-opt">
              <input type="checkbox" checked={live.includes(c.hex.toUpperCase())} onChange={() => togglePick(c.hex)} />
              <span className="grd-pool-dot" style={{ background: c.hex }} aria-hidden="true" />
              <span className="grd-pool-name">{c.label}</span>
            </label>
          ))}
          <p className="grd-pool-count" role="status">{live.length < 2 ? 'Tick two or more colours.' : panel ? `${live.length} picked. Random uses these.` : `Random uses ${live.length} colours.`}</p>
        </div>
      )}
    </>
  )
  const useAndBase = (
    <>
          <RadioRow label="Use" options={USE_OPTIONS} value={isPro ? filters.use || '' : ''} locked={pressOutcome('use', isPro) === 'prompt'} onLocked={onPro} onChange={(v) => set({ use: v || null })} />
          <div className="grd-gen-row">
            <span className="grd-gen-k" id="grd-gen-base">Base colour{!isPro && <span className="grd-gen-pro"> <ToolIcon name="lock-simple" size={13} />Pro</span>}</span>
            <div className="grd-gen-base">
              {isPro ? (
                <ColorPickerPop
                  value={base || '#2F6BFF'}
                  onChange={(hex) => set({ base: hex.toUpperCase() })}
                  ariaLabel="Base colour"
                  popClassName="grd-cpk-pop"
                />
              ) : (
                <button type="button" className="grd-gen-lockbtn" aria-label="Base colour (Pro)" onClick={onPro}>
                  {panel ? <><span className="grd-gen-none" aria-hidden="true" /><span>None</span><ToolIcon name="caret-down" size={13} /></> : <ToolIcon name="lock-simple" size={13} />}
                </button>
              )}
              {(!panel || isPro) && <span className="grd-gen-hex">{base || 'None'}</span>}
              {base && <button type="button" className={panel ? 'grd-linkbtn' : 'grd-iconbtn'} aria-label="Clear the base colour" onClick={() => set({ base: null })}>{panel ? 'Clear the base colour' : <ToolIcon name="x" size={12} />}</button>}
            </div>
          </div>
    </>
  )
  const hint = coarse ? 'Tap to add or remove.' : 'Shift-click to pick more than one.'
  // A kept type or count shows as the filled chip, with the reason under the row.
  const keptType = panel && lockedType
  const keptStops = panel && lockedStops
  const typeAndStops = (
    <>
      <FilterGroup label="Type" options={[ANY, ...GRAD_TYPES]} value={keptType ? [lockedType] : filters.types} coarse={coarse}
        lockedNote={keptType ? <>Type is kept on {lockedType}. <button type="button" className="grd-linkbtn" onClick={onFreeType}>Stop keeping it</button></> : typeNote}
        onChange={(types) => set({ types })} />
      <div className="grd-gen-stops">
      <FilterGroup label="Stops" options={COUNT_OPTIONS} value={keptStops ? [lockedStops <= 5 ? lockedStops : ANY] : filters.counts} coarse={coarse}
        lockedNote={keptStops ? `Kept stops hold the count at ${lockedStops}.` : stopsNote} onChange={(counts) => set({ counts })} />
      {panel && !keptStops && <p className="grd-shuf-hint">{hint}</p>}
      </div>
    </>
  )
  const more = (
    <button type="button" className="grd-gen-more" aria-expanded={moreOpen} aria-controls="grd-gen-more" onClick={onMore}>
      {moreOpen ? 'Fewer options' : 'More options'}
    </button>
  )
  return (
    <ToolSection label="Random" className="grd-gen" aside={panel ? null : more}>
      <RadioRow label="Hue" options={HUE_OPTIONS} value={filters.hue || ''} onChange={(v) => set({ hue: v || null })} />
      <RadioRow label="Tone" options={TONE_OPTIONS} value={filters.tone || ''} onChange={(v) => set({ tone: v || null })} />
      <RadioRow
        label="Colours"
        options={sources}
        value={filters.source}
        onBlocked={(o) => toast?.(o.reason, 'error')}
        onChange={(v) => { set({ source: v }); setPickOpen(v === 'picked' && live.length < 2 ? true : v === 'picked' ? !pickOpen : false) }}
      >
        {panel && palettePoor && filters.source !== 'picked' && <p className="grd-gen-help">Make a palette with two or more colours to use Palette.</p>}
      </RadioRow>
      {pool}
      {moreOpen && (
        <div id="grd-gen-more" className="grd-gen-extra">
          {panel ? <>{typeAndStops}{useAndBase}</> : <>{useAndBase}{typeAndStops}<p className="grd-shuf-hint">{hint}</p></>}
        </div>
      )}
      {panel && more}
      <div className="sr-only" role="status">{summary}</div>
    </ToolSection>
  )
}


// How the fill is drawn (the fill style), kept for the session. The preview scenes (Hero, Social
// card, App icon, Spec card) are in the Preview dialog, not here. An id saved before the scenes
// moved ('grain', 'poster', …) is read by splitPreview.
const PREVIEW_KEY = 'vs-gradient-preview'
const FILL_KEY = 'vs-gradient-fill'
const readSession = (key) => { try { return sessionStorage.getItem(key) } catch { return null } }
const writeSession = (key, value) => { try { sessionStorage.setItem(key, value) } catch { /* private mode */ } }

// The preview dialog, as its own chunk.
const loadGradientPreview = () => import('../components/tool-previews/gradient/GradientPreviewDialog.jsx')
const GradientPreviewDialog = lazy(loadGradientPreview)
const warmPreview = { onPointerEnter: () => { loadGradientPreview().catch(() => {}) }, onFocus: () => { loadGradientPreview().catch(() => {}) } }

// `onExport` is this tool's ONE declared export hook — the copy of the payload
// that IS the artefact. It defaults to `onCopy` so the component still copies
// correctly if it is ever mounted outside CreateTool; the activation naming
// lives in src/config/activationExports.js, never here.
export default function GradientGenerator({ onCopy, onExport = onCopy, toast: siteToast }) {
  const phoneBar = useMediaQuery('(max-width: 767px)')
  // What the side panel shows in place of its controls: nothing, or the fill styles.
  const [inner, setInner] = useState(null) // 'fill', or the opener of the colour picker: 'pick-2', 'pick-tag'
  const messages = useGradientMessages(siteToast, !phoneBar)
  const toast = messages.toast
  const [handlesHidden, setHandlesHidden] = useState(false)
  const { design, setGradient, projects, saveProject, canSaveProjects, projectCountPending, sayProjectKept } = useProject()
  const saveOver = useSaveOver()
  // The project the design was opened from, offered first when saving.
  const openProject = (projects || []).find((p) => p.id === design?.source?.projectId) || null
  const { user, loading: authLoading } = useAuth()
  const { requireLogin } = useLoginPrompt()
  // Gradients an earlier visit queued in this browser: a signed-in person is
  // asked whether to keep them with the account (never moved unasked).
  const keepGradients = useGradientSubmissionMigration({ toast })
  const requireExportAccount = useExportGate()
  const { isPro } = useSubscription()
  const { openProModal } = useProModal()
  const [searchParams, setSearchParams] = useSearchParams()
  // The Explore chips this viewer can open: a mood only shows if the library
  // would list at least one gradient for it at their tier. Auth still resolving
  // reads as signed out, as it does in the gallery.
  const exploreTier = galleryTier({ isPro, signedIn: user != null })
  const exploreTaste = useMemo(() => {
    // Pro opens the whole library, but only the free-open rows ship in full (the
    // rest are stubs with no stops), so Pro's swatches come from those.
    const open = openGradientRows(LIBRARY_GRADIENT_ROWS, exploreTier === 'pro' ? 'free' : exploreTier)
      .filter((g) => Array.isArray(g.stops) && Array.isArray(g.tags))
    // The first open row carrying the mood, preferring one no earlier chip took,
    // so moods that share a row (warm and vivid) do not paint the same swatch.
    const used = new Set()
    const taste = []
    for (const mood of EXPLORE_MOODS) {
      const carrying = open.filter((g) => g.tags.includes(mood))
      const row = carrying.find((g) => !used.has(g.id)) || carrying[0]
      if (!row) continue
      used.add(row.id)
      taste.push({ ...row, mood })
    }
    return taste
  }, [exploreTier])

  // A palette handed over from the Palette Builder's Gradient button. Read (not
  // consumed) during render, so a render React discards can't lose it; the mount
  // effect below empties the slot exactly once. A reload or a direct visit reads
  // nothing and the tool seeds from the saved gradient as usual.
  const carriedPalette = readGradientDraft()

  // Seed from the saved gradient. The untouched default has two null-coloured
  // stops, which count as nothing saved: that case seeds the first preset, so a
  // first-time visitor lands on a finished look. Once any stop has a colour, the
  // saved stops are used and a stop still null falls back to the matching colour
  // of the live palette.
  const [type, setType] = useState(() => {
    if (!carriedPalette && design?.gradient?.artwork?.active === 'mesh') return 'Mesh'
    return design?.gradient?.type || OPENING_GRADIENT.type
  })
  // The design's untouched default carries a placeholder 135deg with no colours,
  // so it does not count as a saved angle. A gradient with real stops keeps its
  // saved angle, and so does a palette carried over from the Palette Builder
  // (its stops are rebuilt, the saved angle stays). Otherwise the default angle
  // is used, so a first visit and Reset draw the same thing.
  const [angle, setAngle] = useState(() => {
    const saved = design?.gradient
    const hasOwn = !!carriedPalette || saved?.stops?.some?.((s) => s?.color)
    return hasOwn ? (saved?.angle ?? DEFAULT_ANGLE) : DEFAULT_ANGLE
  })
  // True only when the stops below are the stock opening gradient: nothing saved, carried or drafted.
  const [opening] = useState(() => {
    if (carriedPalette) return normaliseStops(stopsFromColors(carriedPalette.colors))
    const saved = design?.gradient?.stops
    if (Array.isArray(saved) && saved.some(s => s.color)) {
      // A stop saved with the old single `locked` flag holds both locks now.
      return saved.map((s, i) => normaliseStop({ color: s.color || design?.palette?.colors?.[i] || '#2563EB', position: s.position, lockColour: s.lockColour, lockPosition: s.lockPosition, locked: s.locked }))
    }
    // No gradient of their own yet: start from the project's palette, not a stock
    // navy-to-indigo (up to four colours, so the ramp stays readable).
    const own = (design?.palette?.colors || []).filter(isValidHex).slice(0, 4)
    if (own.length >= 2) return normaliseStops(stopsFromColors(own))
    const stock = normaliseStops(DEFAULT_STOPS())
    stock.stock = true
    return stock
  })
  const [stops, setStops] = useState(opening)
  // The opening gradient starts on its middle stop; a carried or saved one on its first.
  const [activeStop, setActiveStop] = useState(() => (opening.stock ? 1 : 0))
  // Stops selected together (indices). Fewer than two is not a multi-selection:
  // the active stop alone is. `selMode` is the touch way in, where a long press
  // starts selecting and every tap after it adds or removes a stop.
  const [picked, setPicked] = useState([])
  const [selMode, setSelMode] = useState(false)
  const anchorRef = useRef(0)
  const stopListRef = useRef(null) // the stop list's scrolling window (see syncStopScroll)
  // Scrolls the list's own window just far enough to show row `at`.
  const showStopRow = useCallback((at, smooth) => {
    const win = stopListRef.current
    const row = win?.children[at]
    if (!row) return
    const top = row.offsetTop
    const bottom = top + row.offsetHeight
    let next = win.scrollTop
    if (top < next) next = top
    else if (bottom > next + win.clientHeight) next = bottom - win.clientHeight
    if (next !== win.scrollTop) win.scrollTo({ top: next, behavior: !smooth || prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [])
  const coarse =useMediaQuery('(pointer: coarse)')
  // On a phone the toolbar row keeps the name, Random and More; Back, Reset and
  // the stop count are off the row (Back and Reset are in More).
  const multi = picked.length >= 2
  // The stops a colour, lock or delete acts on: the selection, or the active stop.
  const targets = useMemo(() => (multi ? picked : [activeStop]), [multi, picked, activeStop])
  // A control on row `i` acts on the whole selection when `i` is part of it.
  const targetsFor = (i) => (multi && picked.includes(i) ? picked : [i])
  // The live region is emptied and refilled a tick later, so saying the same
  // thing twice (pressing the same chip again after the colour was changed
  // elsewhere) announces twice; an unchanged string would not.
  const [pickNote, setPickNote] = useState('')
  const pickNoteTimer = useRef(0)
  // The palette row's status line: the last press's sentence and the key that
  // says which stops, colours and locks it describes. `n` flips an invisible character on
  // an identical sentence so a screen reader says it again.
  const [paintNote, setPaintNote] = useState(null)
  const paintCount = useRef(0)
  // Every colour chip in the palette row (the palette, the starters, a project's
  // colours, and the shades below them) is one tab stop; arrows move between them.
  const chipsRef = useRef(null)
  const chipRoving = useRoving(chipsRef, '.grd-chip', undefined, true)
  useEffect(() => () => clearTimeout(pickNoteTimer.current), [])
  const say = useCallback((text) => {
    setPickNote('')
    clearTimeout(pickNoteTimer.current)
    pickNoteTimer.current = setTimeout(() => setPickNote(text), 60)
  }, [])
  // One stop, and nothing else, becomes the selection (and the anchor a later
  // Shift+click ranges from).
  const selectOnly = useCallback((i) => {
    setActiveStop(i)
    setPicked([])
    setSelMode(false)
    anchorRef.current = i
  }, [])
  const clearSelection = useCallback((announce = true) => {
    setPicked([])
    setSelMode(false)
    if (announce) say('Selection cleared')
  }, [say])
  // The Save or share menu (SaveShareMenu). `pendingSave` is a save waiting for the
  // account to reach ProjectContext — see doSave.
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [saveNameError, setSaveNameError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [pendingSave, setPendingSave] = useState(null)
  const [saveNote, setSaveNote] = useState('')
  const saveTriggerRef = useRef(null)
  // doSave waits on the sign-in popup; these say what became of the tool meanwhile.
  const mountedRef = useRef(true)
  const saveOpenRef = useRef(false)
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])
  useEffect(() => { saveOpenRef.current = saveOpen }, [saveOpen])
  const [fmt, setFmt] = useState('css')
  // The code well's Copy button swaps to "Copied" for a beat after a press.
  const [copied, setCopied] = useState(false)
  const copiedTimer = useRef(0)
  useEffect(() => () => clearTimeout(copiedTimer.current), [])
  // Interpolation space — the design's GEOMETRY control. OKLCH is its default
  // (D:1306, gSpace: 0). A saved gradient keeps the space it was saved in; one
  // saved before this control existed was drawn in sRGB, so it stays sRGB.
  const [space, setSpace] = useState(() => {
    const saved = design?.gradient
    if (saved?.space === 'oklch' || saved?.space === 'srgb') return saved.space
    return saved?.stops?.some?.((s) => s?.color) ? 'srgb' : 'oklch'
  })

  // A gradient carried in from the Discover gallery is free to preview + copy,
  // but reshaping it is a Pro tool. `fromLibrary` is set on the ?gs= hand-off
  // (below); every wholesale-replace action (Reset / Random / From palette /
  // Import / preset) clears it, so those act as free escape hatches to an
  // editable, from-scratch gradient. We seed it from the shared design's
  // `source` flag so the gate survives a remount or refresh — and stays in sync
  // with the parallel gradient editor in ColorStudio, which writes the same flag.
  // A palette carried in from the Palette Builder is the user's OWN work, so it
  // must never inherit the gallery gradient's Pro edit lock.
  const [fromLibrary, setFromLibrary] = useState(() => !carriedPalette && design?.gradient?.source === 'gallery')

  // The Random section says what Random may make. Locks say what it must keep: the
  // geometry locks (type, angle, interpolation) are session state here, and the
  // per-stop colour and position locks sit on the stop objects
  // (`.lockColour`, `.lockPosition`). A lock wins over a filter (spec §4.3).
  const [filters, setFilters] = useState(readFilters)
  useEffect(() => {
    try { sessionStorage.setItem(FILTER_KEY, JSON.stringify(filters)) } catch { /* private mode */ }
  }, [filters])
  const [locks, setLocks] = useState(readLocks)
  useEffect(() => {
    try { sessionStorage.setItem(LOCKS_KEY, JSON.stringify(locks)) } catch { /* private mode */ }
  }, [locks])
  const toggleGeometryLock = useCallback((kind) => setLocks((l) => ({ ...l, [kind]: !l[kind] })), [])

  // The stop currently being dragged (index, or null). Drives the live position
  // readout on the handle so a fine adjustment is read, not guessed.
  const [dragIdx, setDragIdx] = useState(null)

  const barRef = useRef(null)
  // Handle elements by stop index, so a stop added by pressing the rail can be
  // focused the moment it renders — that is what makes the arrow keys work on it
  // straight away instead of only after the user hunts it down and clicks it.
  const handleEls = useRef(new Map())
  const focusStopRef = useRef(null)
  const focusRemovedRowRef = useRef(null)
  const holdListRef = useRef(false)
  const rowPressRef = useRef(false) // true while a press on a row in Select mode is being handled

  // The name of the project this gradient was saved as, for the Spec card.
  const savedName = (projects || []).find((p) => p.id === design?.source?.projectId)?.name
  // Where the gradient is previewed and, on Fill, how the fill is drawn.
  const savedArt = !carriedPalette && design?.gradient?.artwork
  const [layouts, setLayouts] = useState(() => ({
    mesh: cleanMeshLayout(savedArt?.mesh),
    centre: cleanCentre(savedArt?.centre),
  }))
  const isMesh = type === 'Mesh'
  const caps = capabilitiesFor(type)
  const svgAvailable = caps.svg
  const fxOklch = supportsOklchGradients && space === 'oklch'
  const mesh = useMemo(() => isMesh ? {
    points: meshLayoutPoints(stops, fxOklch, layouts.mesh), ground: meshGround(stops),
  } : null, [isMesh, stops, fxOklch, layouts.mesh])
  const css = gradientCssIn(type, angle, stops, space, layouts.mesh, layouts.centre)
  const paintCss = supportsOklchGradients ? css : gradientCss(type, angle, stops, layouts.mesh, 'srgb', layouts.centre)
  const cssCode = gradientCssText(type, angle, stops, space, layouts.mesh, layouts.centre)
  const [fillStyle, setFillStyle] = useState(() => splitPreview(readSession(PREVIEW_KEY), readSession(FILL_KEY)).fill)
  // The Preview dialog: null when closed, else { mode, scene }. The scene is kept for the session.
  const { theme: siteTheme } = useTheme()
  const [preview, setPreview] = useState(null)
  const [lastScene, setLastScene] = useState('hero')
  const [strength, setStrength] = useState(() => {
    const saved = readSession('vs-gradient-finish-strength')
    const value = Number(saved)
    return saved && Number.isInteger(value) && value >= 0 && value <= 100 ? value : 100
  })
  function changeStrength(value) {
    setStrength(value)
    writeSession('vs-gradient-finish-strength', String(value))
  }
  const chooseFill = (fill) => {
    setFillStyle(fill)
    writeSession(FILL_KEY, fill)
  }
  const openPreview = () => setPreview({ mode: siteTheme, scene: lastScene })
  const stageRef = useRef(null)
  const runRef = useRef(null)
  const sheetOpenRef = useRef(false)
  // On a phone the stage fills the room between its top and the dock (less what sits under it), so the page never scrolls.
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el || !phoneBar) return undefined
    // Set on <html>, not on the page's own elements: an inline custom property on an element makes the
    // style snapshot treat everything under it as tinted. Inherited, so the CSS reads them as before.
    const root = document.documentElement
    const run = () => {
      const dock = document.querySelector('.tl-dock')
      const stageMin = window.innerWidth <= 340 ? 72 : 96
      // On a short phone the open sheet cannot leave the stage room under the type and preview bars, so
      // while the sheet is open those two bars step aside (the sheet has every other control) and the
      // stage moves up. The page behind a modal sheet is not interactive anyway; they return on close.
      let tight = root.classList.contains('grd-sheet-tight')
      if (tight && !sheetOpenRef.current) { root.classList.remove('grd-sheet-tight'); tight = false }
      if (!tight) {
        const dockT = dock ? dock.getBoundingClientRect().top : window.innerHeight
        const need = sheetOpenRef.current && dockT - el.getBoundingClientRect().top - stageMin < 200
        if (need) { root.classList.add('grd-sheet-tight'); tight = true }
      }
      const rect = el.getBoundingClientRect()
      let below = 0
      for (let n = el.nextElementSibling, last = rect.bottom; n; n = n.nextElementSibling) {
        const r = n.getBoundingClientRect()
        if (r.height) { below += r.bottom - last; last = r.bottom }
      }
      const room = (dock ? dock.getBoundingClientRect().top : window.innerHeight) - rect.top - below - 12
      // While the bars are away the stage keeps the height it had, so closing the sheet does not resize it.
      // The floor is low so the stop rail under it stays above the dock on a short phone. On a phone turned
      // sideways the dock is in the page's flow and the page scrolls, so the stage keeps a useful height.
      const least = window.innerHeight < 480 ? 160 : 96
      if (!tight) root.style.setProperty('--grd-phone-stage', `${Math.max(least, Math.round(room))}px`)
      // The open sheet leaves about 150px of the live stage showing above it. On short phones it shrinks
      // (its body scrolls) so at least stageMin px of stage stay visible, and it keeps a 200px floor where
      // that still fits.
      const dockTop = dock ? dock.getBoundingClientRect().top : window.innerHeight
      const avail = Math.round(dockTop - rect.top)
      const sheetMax = Math.max(200, Math.min(Math.round(window.innerHeight * 0.55), avail - 150))
      // Never below a usable height (a negative room would drop the cap and let the sheet grow past the screen),
      // and never so tall that its top rises above the site header.
      const headTop = 64
      const cap = Math.max(160, Math.round(dockTop - headTop))
      // The sheet stands on the bottom of the screen, over the dock and the tab bar, so it gains their height.
      const under = Math.max(0, Math.round(window.innerHeight - dockTop))
      root.style.setProperty('--grd-sheet-max', `${Math.min(cap, Math.max(160, Math.min(sheetMax, avail - stageMin))) + under}px`)
    }
    runRef.current = run
    run()
    window.addEventListener('resize', run)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(run) : null
    ro?.observe(document.body)
    return () => {
      window.removeEventListener('resize', run); ro?.disconnect()
      root.style.removeProperty('--grd-phone-stage'); root.style.removeProperty('--grd-sheet-max')
      root.classList.remove('grd-sheet-tight'); runRef.current = null
    }
  }, [phoneBar])
  const sheetBtn = useRef(null)
  const sheetRef = useRef(null)
  const sheetWas = useRef(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const closeSheet = useCallback(() => setSheetOpen(false), [])
  // Escape in a text or number field answers the field first (revert, keep focus) and the sheet stays
  // open; the field is then "armed", so the next Escape closes the sheet. While a field is focused and
  // not armed, the sheet is not an Escape layer, so the key reaches the field instead of the layer.
  const [inField, setInField] = useState(false)
  const [escArmed, setEscArmed] = useState(false)
  const escTarget = useRef(null)
  useEscapeLayer(sheetOpen && phoneBar && !(inField && !escArmed), closeSheet)
  useEffect(() => { if (!sheetOpen) { setInField(false); setEscArmed(false) } }, [sheetOpen])
  useToolSheet(sheetOpen && phoneBar, closeSheet, { ref: sheetRef, escape: false })
  // The sheet is modal, so the dock behind it is inert: dimmed, out of reach of taps and assistive tech,
  // and given back on close (before the effect below returns focus to the Controls pill).
  useLayoutEffect(() => {
    if (!(sheetOpen && phoneBar)) return undefined
    const dock = document.querySelector('.tl-dock')
    // Open: the sheet's height is re-fitted to the room before it first paints.
    sheetOpenRef.current = true; runRef.current?.()
    if (!dock) return () => { sheetOpenRef.current = false; runRef.current?.() }
    dock.setAttribute('inert', ''); dock.setAttribute('aria-hidden', 'true')
    return () => { sheetOpenRef.current = false; dock.removeAttribute('inert'); dock.removeAttribute('aria-hidden'); runRef.current?.() }
  }, [sheetOpen, phoneBar])
  useEffect(() => {
    if (sheetOpen) sheetRef.current?.querySelector('button')?.focus()
    else if (sheetWas.current) sheetBtn.current?.focus()
    sheetWas.current = sheetOpen
  }, [sheetOpen])
  const [drawingFill, setDrawingFill] = useState(false)
  const [fillShape, setFillShape] = useState('wide')
  const fillSize = fillPngSize(fillShape)
  // The one scene the stage draws: the place, or on Fill the fill style.
  const previewAs = previewId('fill', fillStyle)
  const styledFill = fillStyle !== 'plain'
  const previewAsLabel = FILL_STYLES.find((c) => c.id === fillStyle)
  // A fill style that draws its own shape ignores Type and Angle; Shape says so.
  const shapeMoot = FIXED_SHAPE_STYLES.includes(fillStyle) ? previewAsLabel?.label : null

  // Export code for the copy panel. SVG only applies to linear/radial, so a
  // conic gradient falls back to CSS even if SVG was the last-picked format.
  const effFmt = fmt === 'svg' && !svgAvailable ? 'css' : fmt
  const exportCode = useMemo(() => {
    if (effFmt === 'tailwind') return tailwindValue(css)
    if (effFmt === 'svg') return gradientSvg(type, angle, stops, space, layouts.centre)
    return cssCode
  }, [effFmt, cssCode, css, type, angle, stops, space, layouts.centre])

  // Persist to the shared design so the gradient follows the user across tools.
  // `source` travels with it so the Pro gate on gallery gradients survives a
  // remount/refresh and stays consistent with ColorStudio's gradient editor.
  useLayoutEffect(() => {
    // The stop locks travel with the design so they survive a trip to another tool;
    // the export and share paths drop them again (documentDesign, the gallery sanitiser).
    const hasCentre = caps.centre && !isDefaultCentre(layouts.centre)
    const artwork = layouts.mesh.length || hasCentre
      ? { ...(layouts.mesh.length && { mesh: layouts.mesh }), ...(hasCentre && { centre: layouts.centre }) }
      : null
    setGradient({
      stops: stops.map(s => ({ color: s.color, position: s.position, lockColour: !!s.lockColour, lockPosition: !!s.lockPosition })),
      angle, type, space, artwork, source: fromLibrary ? 'gallery' : 'own',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops, angle, type, space, fromLibrary, layouts])

  // Commit the Palette Builder hand-off. Effects only run for a committed tree,
  // so this empties the slot exactly once — a remount, a Back/Forward navigation
  // or a second visit inherits nothing.
  useEffect(() => {
    if (readGradientDraft()) toast?.('Gradient built from your palette')
    consumeGradientDraft()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A gallery gradient is free to view + copy; reshaping it — adding/moving/
  // recolouring stops, switching type or angle, flipping — is Pro. `editLocked`
  // drives the visual cues; `guardEdit` intercepts every edit action, raises the
  // Pro modal and returns false so the caller bails. Returns true (edit allowed)
  // for Pro users and for any gradient not sourced from the gallery.
  const editLocked = fromLibrary && !isPro
  const guardEdit = useCallback(() => {
    if (!fromLibrary || isPro) return true
    openProModal({
      gate: 'gradient-gallery-edit',
      eyebrow: 'Pro gradient tools',
      title: 'Make this gradient your own',
      subtitle: 'Pro lets you change its colours, stops, type and angle. Copying it is free.',
      features: [
        'Add, move & recolour stops on any gallery gradient',
        'Switch gradient type and fine-tune the angle',
        'Flip and randomise straight from your own palette',
        'Unlimited saved projects across every colour tool',
      ],
    })
    return false
  }, [fromLibrary, isPro, openProModal])

  // Back and Redo: the looks a roll, a preset, Reset or an edit replaced (utils/gradientHistory).
  // `lookRef` holds the look on screen, so the push needs no stale closure.
  const lookRef = useRef(null)
  useLayoutEffect(() => { lookRef.current = { stops, type, angle, space, layouts } })
  const historyRef = useRef(emptyHistory())
  const [canBack, setCanBack] = useState(false)
  const [canForward, setCanForward] = useState(false)
  const syncHistory = useCallback(() => {
    setCanBack(canUndo(historyRef.current))
    setCanForward(canRedo(historyRef.current))
  }, [])
  const pushHistory = useCallback(() => {
    historyRef.current = recordLook(historyRef.current, lookRef.current)
    syncHistory()
  }, [syncHistory])

  // One step per edit gesture. A discrete edit (a hex commit, add, remove, flip, type,
  // interpolation, a chip) passes `false` and always takes a step. A run of edits under
  // one key (a stop drag, the angle, a held arrow key, a colour picker drag) takes one
  // step: it continues while the pointer is down or the edits follow each other quickly,
  // and a new pointer press starts a new one.
  const burstRef = useRef({ key: null, at: 0, held: false })
  useEffect(() => {
    const down = () => { burstRef.current.held = true; burstRef.current.key = null }
    const up = () => { burstRef.current.held = false }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', up, true)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', up, true)
    }
  }, [])
  const beginEdit = useCallback((key) => {
    const burst = burstRef.current
    const now = Date.now()
    if (key === false || startsBurst(burst, key, now)) pushHistory()
    burst.key = key === false ? null : key
    burst.at = now
  }, [pushHistory])

  function editArtwork(index, patch, gesture) {
    if (!isMesh || !guardEdit()) return
    beginEdit(`mesh-${index}-${gesture}`)
    setLayouts(previous => {
      const points = [...previous.mesh]
      const defaults = meshLayoutPoints(stops, fxOklch, points)
      const { x, y, size } = defaults[index]
      while (points.length <= index) points.push(null)
      points[index] = { x, y, size, ...patch }
      return { ...previous, mesh: points }
    })
  }

  // The radial and conic centre, in percent of the box. One step per drag or held key.
  const setCentre = useCallback((patch) => {
    if (!guardEdit()) return
    beginEdit('centre')
    setLayouts(previous => ({ ...previous, centre: cleanCentre({ ...previous.centre, ...patch }) }))
  }, [guardEdit, beginEdit])

  const applyPreset = useCallback((p) => {
    // A preset replaces the stops, so stop locks clear; the geometry locks are the
    // person's settings and stay on (a locked angle keeps the one the preset set).
    pushHistory()
    setLayouts(previous => ({ ...previous, centre: { ...DEFAULT_CENTRE } }))
    setStops(clearStopLocks(normaliseStops(p.stops)))
    setType(p.type)
    setAngle(p.angle)
    if (p.space) setSpace(p.space)
    selectOnly(0)
    setFromLibrary(false)
  }, [selectOnly, pushHistory])

  // ── Hand-offs: gallery (?gs=…&gt=…&ga=…) and Discover (?preset=&tab=) ──
  useEffect(() => {
    const incoming = decodeGradientParams(searchParams)
    const presetSlug = searchParams.get('preset')
    if (!incoming && !presetSlug && searchParams.get('tab') !== 'gradient') return
    if (incoming) {
      // The stops are replaced, so no stop lock carries over.
      setStops(clearStopLocks(normaliseStops(incoming.stops)))
      setType(incoming.type)
      setAngle(incoming.angle)
      selectOnly(0)
      // A library gradient is drawn in sRGB there, so it opens in sRGB here —
      // the preview matches the card it came from until the person changes it.
      setSpace(incoming.space || 'srgb')
      // A link copied from the tool is someone's own gradient; only a library
      // hand-off (no src marker) opens locked.
      setFromLibrary(!incoming.link)
      const legacyStyle = searchParams.get('st')
      const fresh = { mesh: incoming.type === 'Mesh' ? meshLayoutFromParams(searchParams) : [], centre: cleanCentre(incoming.centre) }
      if (incoming.type === 'Mesh' || legacyStyle === 'orb') {
        // A mesh opens on the plain fill; the Preview dialog stays closed.
        setFillStyle('plain')
        writeSession(FILL_KEY, 'plain')
      }
      setLayouts(fresh)
      toast?.(`Loaded ${incoming.name || 'gradient'}`)
    } else {
      const preset = presetSlug ? PRESETS.find(p => slugify(p.n) === presetSlug) : null
      if (preset) applyPreset(preset)
      toast?.(preset ? `Loaded ${preset.n}` : 'Opened in Gradient Generator')
    }
    const next = new URLSearchParams(searchParams)
    ;['preset', 'tab', 'gs', 'gt', 'ga', 'gn', 'gi', 'gc', 'src', 'st', 'sp'].forEach(k => next.delete(k))
    setSearchParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const showLook = useCallback((look) => {
    setStops(look.stops.map((s) => ({ ...s })))
    setType(look.type)
    setAngle(look.angle)
    setSpace(look.space)
    setLayouts({ mesh: [], ...look.layouts, centre: cleanCentre(look.layouts?.centre) })
    selectOnly(0)
    setFromLibrary(false)
    burstRef.current.key = null
  }, [selectOnly])

  const goBack = useCallback(() => {
    const { look, history } = undoLook(historyRef.current, lookRef.current)
    historyRef.current = history
    syncHistory()
    if (!look) return
    showLook(look)
    toast?.('Back to the previous gradient')
  }, [showLook, syncHistory, toast])

  const goForward = useCallback(() => {
    const { look, history } = redoLook(historyRef.current, lookRef.current)
    historyRef.current = history
    syncHistory()
    if (!look) return
    showLook(look)
    toast?.('Change redone')
  }, [showLook, syncHistory, toast])

  // Ctrl or Cmd+Z goes back, Shift+Ctrl or Cmd+Z and Ctrl+Y redo. A text field keeps its
  // own undo, and anything open in front of the page (a dialog or menu) is left alone.
  const stepRef = useRef({ goBack, goForward })
  useLayoutEffect(() => { stepRef.current = { goBack, goForward } })
  useEffect(() => {
    const onKey = (e) => {
      const step = historyShortcut(e)
      if (!step || e.defaultPrevented || isTextEntry(e.target)) return
      if (e.target?.closest?.('[role="dialog"], [role="menu"]')) return
      e.preventDefault()
      if (step === 'undo') stepRef.current.goBack()
      else stepRef.current.goForward()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // The edits below record the look they replace first (beginEdit). An edit that
  // would change nothing records nothing.
  // `key` is the burst key (default: what is edited and which stop), or false for an
  // edit that always takes its own step.
  const updateStop = useCallback((idx, patch, key) => {
    if (!guardEdit()) return
    if (samePatch(lookRef.current?.stops[idx], patch)) return
    beginEdit(key === undefined ? `${Object.keys(patch).join('+')}:${idx}` : key)
    setStops(prev => prev.map((s, i) => i === idx ? { ...s, ...patch } : s))
  }, [guardEdit, beginEdit])

  // The same patch on several stops at once (the selection).
  const updateStops = useCallback((idxs, patch, key) => {
    if (!guardEdit()) return
    if (idxs.every((i) => samePatch(lookRef.current?.stops[i], patch))) return
    beginEdit(key === undefined ? `${Object.keys(patch).join('+')}:${idxs.join(',')}` : key)
    setStops(prev => prev.map((s, i) => idxs.includes(i) ? { ...s, ...patch } : s))
  }, [guardEdit, beginEdit])

  // Move the selection together; it stops as a group at 0 and 100.
  const moveStops = useCallback((idxs, delta) => {
    if (!guardEdit()) return
    const cur = lookRef.current?.stops || []
    const moved = shiftGroup(cur, idxs, delta)
    if (moved.every((s, i) => s.position === cur[i]?.position)) return
    beginEdit(`position:${idxs.join(',')}`)
    setStops(prev => shiftGroup(prev, idxs, delta))
  }, [guardEdit, beginEdit])

  // Toggling a stop's randomise-lock isn't reshaping the gradient — it's a
  // shuffle control, exactly like the ungated type / angle locks — so it
  // bypasses guardEdit and stays available on a gallery gradient. `kind` is
  // 'colour' or 'position'. On a selected row it flips every selected stop to the
  // opposite of that row.
  const toggleStopLock = useCallback((idx, kind = 'colour') => {
    const idxs = targetsFor(idx)
    const key = kind === 'position' ? 'lockPosition' : 'lockColour'
    const to = !stops[idx]?.[key]
    setStops(prev => setStopLock(prev, idxs, kind, to))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops, picked])

  // Insert a stop at a given position (0–100), blending the colour from the two
  // stops it lands between. Used by both the "+ Stop" button (midpoint) and a
  // press on the preview rail (exact position). Returns the new stop's index —
  // the rail hands it straight to a drag so one gesture creates AND positions
  // it — or null when nothing was added. Also queues focus onto the new handle
  // so the arrow keys nudge it without a hunt for it first.
  const addStopAt = useCallback((pct) => {
    if (!guardEdit()) return null
    if (stops.length >= MAX_STOPS) {
      toast?.(phoneBar ? `A gradient can contain up to ${MAX_STOPS} stops` : `${MAX_STOPS} stops is the most.`, 'error')
      return null
    }
    // The new row goes where its position puts it, so the list reads in the rail's order. Once stops
    // have been dragged past each other there is no such place, and it goes last.
    const at = Math.round(pct)
    const inOrder = stops.every((s, i) => !i || stops[i - 1].position <= s.position)
    const after = stops.findIndex(s => s.position > at)
    const idx = inOrder && after >= 0 ? after : stops.length
    // The rail draws in the space the canvas really uses, so the new stop is
    // sampled in that one and the gradient looks the same after the add.
    const railSpace = supportsOklchGradients ? space : 'srgb'
    beginEdit(false)
    setStops(prev => [...prev.slice(0, idx), { color: newStopColour(prev, pct, railSpace), position: at }, ...prev.slice(idx)])
    selectOnly(idx)
    focusStopRef.current = idx
    return idx
  }, [stops, space, guardEdit, toast, selectOnly, beginEdit, phoneBar])

  const addStop = useCallback(() => {
    const sorted = [...stops].sort((a, b) => a.position - b.position)
    // Drop the new stop into the widest gap so it doesn't stack on a neighbour.
    let gapMid = 50, widest = -1
    for (let i = 0; i < sorted.length - 1; i++) {
      const gap = sorted[i + 1].position - sorted[i].position
      if (gap > widest) { widest = gap; gapMid = (sorted[i].position + sorted[i + 1].position) / 2 }
    }
    if (addStopAt(gapMid) == null) return null
    return sorted.filter(s => s.position <= Math.round(gapMid)).length
  }, [stops, addStopAt])

  // The selection follows the rows: removing a row above the active one moves
  // it up with them, and removing the active one hands it to the row that slides
  // into its place (or the new last row), so the list does not jump back to row 1.
  // `keyRow` is the row the keyboard pressed Remove on: the rows are keyed by index,
  // so the pressed button can unmount, and focus is handed on below to the row that
  // moved into its place (or the new last row).
  // A selection goes together, but never below two stops: it removes as many as
  // it can and says why the rest stayed.
  // `holdList` is set when Remove was pressed in the list: the list then stays put,
  // so the next press is on the row that moved up, not wherever the selected stop is.
  const removeStops = useCallback((idxs, keyRow = null, holdList = false) => {
    if (!guardEdit()) return
    const { remove, blocked } = removable(stops.length, idxs, MIN_STOPS)
    if (!remove.length) {
      toast?.('A gradient needs at least two stops', 'error')
      say('A gradient needs at least two stops.')
      return
    }
    if (keyRow != null) focusRemovedRowRef.current = Math.min(keyRow - remove.filter((r) => r < keyRow).length, stops.length - remove.length - 1)
    holdListRef.current = holdList
    beginEdit(false)
    setStops(prev => prev.length - remove.length >= MIN_STOPS ? prev.filter((_, i) => !remove.includes(i)) : prev)
    const shift = remove.filter((r) => r < activeStop).length
    const next = remove.includes(activeStop) ? Math.min(activeStop - shift, stops.length - remove.length - 1) : activeStop - shift
    setActiveStop(next)
    // A later Shift-click ranges from the stop that is active now, not from an
    // index the delete moved.
    anchorRef.current = next
    setPicked([])
    setSelMode(false)
    if (blocked) say('A gradient needs at least two stops.')
    else if (remove.length > 1) say(`${remove.length} stops removed`)
  }, [guardEdit, stops.length, activeStop, toast, say, beginEdit])

  const flip = useCallback(() => {
    if (!guardEdit()) return
    beginEdit(false)
    setStops(prev => prev.map(s => ({ ...s, position: 100 - s.position })))
  }, [guardEdit, beginEdit])

  // The tints menu for a stop: opened by right-click on a stop (its row or its
  // handle), the menu key, or the Tints button. Applying a tint is a Pro tool; a
  // free account sees the ramp locked and the Pro modal on a press.
  const [tintMenu, setTintMenu] = useState(null)
  const [paintTab, setPaintTab] = useState('colours')
  // The last applied tint: the colour its ramp was built from, and where it went.
  const [tinted, setTinted] = useState(null)
  const closeTintMenu = useCallback(() => setTintMenu(null), [])
  const openTintMenu = useCallback((e, idx, returnTo, fromButton = false) => {
    e.preventDefault()
    const box = e.currentTarget.getBoundingClientRect()
    // The Tints button, the menu key and Shift+F10 have no pointer position:
    // hang the menu off the control and land focus on its first row.
    const fromKeys = fromButton || (!e.clientX && !e.clientY)
    selectOnly(idx)
    setTintMenu({
      idx,
      x: fromKeys ? box.left : e.clientX,
      y: fromKeys ? box.bottom + 4 : e.clientY,
      focusFirst: fromKeys,
      fromButton,
      // Keyboard and button opens hang off the control, which the menu must not cover.
      anchor: fromKeys ? e.currentTarget : null,
      returnTo: returnTo || e.currentTarget,
    })
  }, [selectOnly])
  const applyTint = useCallback((hex, label, base) => {
    if (!tintMenu) return
    updateStop(tintMenu.idx, { color: hex }, false)
    setTinted({ base, hex, label, idx: tintMenu.idx })
    toast?.(`Tint ${label} applied to stop ${tintMenu.idx + 1}`)
  }, [tintMenu, updateStop, toast])
  const gateTints = useCallback(() => {
    openProModal({
      gate: 'gradient-stop-tints',
      eyebrow: 'Pro gradient tools',
      title: 'Use this tint in your gradient',
      subtitle: 'Pro puts any of its eleven tints on the stop in one press.',
      features: [
        'Eleven tints of any stop colour, light to dark',
        'Put one on the stop in a single press',
        'Open the ramp from the Tints button or a right-click on a stop',
      ],
    })
  }, [openProModal])

  // The last ten results of Random and of Shuffle from palette, kept for this visit
  // only. The roll scores a candidate down for sitting close to any of them.
  const recentRolls = useRef({ random: [], palette: [] })
  // The type deck: with Type on Any, Random deals its types from it so all three show
  // within twenty presses (utils/gradientRandom drawFromDeck).
  const typeDeck = useRef([])

  // The options for one roll: the Shuffle filters, with the person's locks laid
  // over them (a type lock replaces the Type filter, a stop lock fixes the count).
  // The roll also gets the stops, because it lays the stop locks over each of its
  // candidates before scoring them (utils/gradientRandom), and the recent results.
  const rollOptions = useCallback(
    (kind) => ({ ...lockedRollOptions(engineFilters(filters, isPro), locks, { type, angle, space }, stops), stops, recent: recentRolls.current[kind], deck: typeDeck.current }),
    [filters, isPro, locks, type, angle, space, stops],
  )

  // Put a rolled gradient on the page. The roll's stops already honour the stop
  // locks, and its type, angle and space already honour the geometry locks.
  const applyRoll = useCallback((g, kind) => {
    pushHistory()
    setStops(g.stops)
    setType(g.type)
    setAngle(g.angle)
    setSpace(g.space)
    recentRolls.current[kind] = pushRecent(recentRolls.current[kind], g)
    selectOnly(0)
    setFromLibrary(false)
  }, [selectOnly, pushHistory])

  // Random: eight candidates are rolled in OKLCH under the quality rules in
  // utils/gradientRandom and scored in utils/gradientScore; one of the best three
  // is shown. Locked geometry comes back from the roll as it was (a locked Radial
  // is re-rolled in colour, never turned into a Linear).
  const randomise = useCallback(() => {
    applyRoll(rollGradient(Math.random, rollOptions('random')), 'random')
    if (allColoursLocked(stops)) toast?.(EVERY_COLOUR_LOCKED, 'info')
  }, [applyRoll, rollOptions, stops, toast])

  // ── Palette row colours ──
  // The palette's colours (de-duplicated without regard to case, in palette
  // order), each with the role it holds, and the active colour's shades when the
  // project's ramp is current. The palette cannot change while this page is
  // open, so both are settled by the first paint and the section's height does
  // not move during a session.
  const roleDesign = useMemo(() => ({ palette: design?.palette, tints: design?.tints }), [design?.palette, design?.tints])
  const chips = useMemo(() => paletteChips(roleDesign), [roleDesign])
  const shades = useMemo(() => activeShades(roleDesign), [roleDesign])

  // Valid hex colours in the live Palette Builder palette — feeds the
  // "From palette" button (needs 2+ to build a gradient).
  const paletteHexes = useMemo(() => chips.map((c) => c.hex), [chips])
  // The Random pool lives in the Random section (filters.pool). The colours on offer
  // there are the palette's, or the ten starter colours while there is no palette.
  // The pool counts from two colours up: one tick is just a mark.
  const poolColours = useMemo(() => (chips.length >= 2 ? chips : STARTER_COLOURS.map((c) => ({ hex: c.hex, label: c.name }))), [chips])
  const livePicks = useMemo(() => livePool(filters.pool, poolColours), [filters.pool, poolColours])
  // Colours: Palette draws from the whole palette, Picked from the ticked colours (two or
  // more). Any ignores both and rolls fresh colours.
  const usingPicks = filters.source === 'picked' && livePicks.length >= 2
  const pool = usingPicks ? livePicks : paletteHexes
  const canRandomFromPalette = pool.length >= 2
  const fromPool = filters.source !== 'any' && (filters.source === 'picked' ? usingPicks : canRandomFromPalette)
  // Like Random, but samples the user's OWN palette instead of random hex, so
  // the result always sits inside their brand colours. Fisher–Yates shuffle →
  // take 2–3 → spread evenly → random type/angle. Falls back to fully-random
  // if the palette can't make a gradient (guarded by canRandomFromPalette).
  const randomiseFromPalette = useCallback(() => {
    if (pool.length < 2) { randomise(); return }
    const everyColourKept = allColoursLocked(stops)
    // The type, count and angle come from the same roll as Random, and the same
    // scorer picks the best of eight palette draws; only the colours differ. A
    // two-colour pick has to differ in lightness or hue, the pool cycles if there
    // are more stops than colours, and the radial gate runs on the palette colours
    // (a locked Radial keeps the best of its draws rather than becoming Linear).
    // A Hue or Tone narrows the pool first; with fewer than two matches the whole pool
    // stands and the toast says so.
    const mood = poolMatching(pool, filters.hue, filters.tone)
    applyRoll(rollGradient(Math.random, { ...rollOptions('palette'), palette: mood.pool }), 'palette')
    toast?.(everyColourKept ? EVERY_COLOUR_LOCKED : mood.note || (usingPicks ? `Random gradient from ${pool.length} picked colours` : 'Random gradient from your palette'),
      everyColourKept || mood.note ? 'info' : 'success')
  }, [pool, filters.hue, filters.tone, usingPicks, randomise, applyRoll, rollOptions, toast, stops])

  // The toolbar's Random: it follows the Colours row.
  const pressRandom = useCallback(() => (fromPool ? randomiseFromPalette() : randomise()), [fromPool, randomiseFromPalette, randomise])

  // The summary the Random button's title and the section's live region speak.
  const lockedTypeNow = locks.type ? type : null
  const lockedStopsNow = hasStopLock(stops) ? stops.length : 0
  const typeSay = lockedTypeNow ? [lockedTypeNow] : filters.types.filter((t) => t !== ANY).length ? filters.types : ['any type']
  const countSay = lockedStopsNow ? [`${lockedStopsNow} stops`] : filters.counts.filter((c) => c !== ANY).length ? filters.counts.map((c) => `${c} stops`) : ['any number of stops']
  const mood = moodWords(isPro ? filters : { ...filters, use: null, base: null })
  const narrowed = isNarrowed(filters, poolColours)
  const randomTitle = mood.length ? `Random makes ${sentence(mood)} gradients` : 'Random gradient'
  const randomSummary = `Random makes ${mood.length ? `${sentence(mood)} gradients: ` : ''}${sentence(typeSay)}, ${sentence(countSay)}`


  // A chip paints the selected stops, or the target stop; then the target moves on
  // to the next stop whose colour is not locked, so two presses make a whole
  // gradient. A selection stays where it is. Pressing a colour a stop already has
  // changes nothing but still moves the target, so pressing through a palette in
  // order never stalls.
  const pickColour = useCallback((hex, name) => {
    if (!guardEdit()) return
    if (allColoursLocked(stops)) {
      setPaintNote({ text: 'Every colour is locked.', key: paintKey(targets, stops), n: ++paintCount.current })
      return
    }
    const upper = hex.toUpperCase()
    const same = targets.every((i) => stops[i]?.color?.toUpperCase() === upper)
    const painted = same ? stops : stops.map((st, i) => (targets.includes(i) ? { ...st, color: hex } : st))
    if (!same) { beginEdit(false); setStops(painted) }
    const next = multi ? activeStop : nextPaintTarget(painted, activeStop)
    if (next !== activeStop) { setActiveStop(next); anchorRef.current = next }
    // The panel names stops as its list does; phones keep the numbers.
    const who = (i) => (phoneBar ? `Stop ${i + 1}` : panelName(labelFor(painted[i].color, roleDesign), painted, i, type === 'Mesh'))
    const then = (i) => (phoneBar ? `stop ${i + 1}` : who(i))
    let text
    if (multi) text = `${targets.length} selected stops ${same ? 'are already' : 'set to'} ${name}.`
    else if (same) text = `${who(activeStop)} is already ${name}.`
    else text = `${who(activeStop)} set to ${name}.${next !== activeStop ? ` Next: ${then(next)}.` : ''}`
    setPaintNote({ text, key: paintKey(multi ? targets : [next], painted), n: ++paintCount.current })
  }, [guardEdit, targets, stops, multi, activeStop, beginEdit, phoneBar, roleDesign, type])


  // Reset clears every lock: the stops are replaced and the geometry locks go too.
  const reset = useCallback(() => { applyPreset(OPENING_GRADIENT); setActiveStop(1); setLayouts({ mesh: [], centre: { ...DEFAULT_CENTRE } }); setLocks(NO_GEOMETRY_LOCKS) }, [applyPreset])

  // ── Import colours: the live Palette Builder palette + saved projects ──
  // A source needs 2+ real hex colours to make a gradient; capped at 5 stops so
  // an imported ramp stays readable.
  const importSources = useMemo(() => {
    const list = []
    const current = (design?.palette?.colors || []).filter(isValidHex)
    if (current.length >= 2) {
      list.push({ key: 'palette', name: 'Current palette', meta: 'Palette', colors: current.slice(0, 5) })
    }
    for (const p of projects || []) {
      const colors = (p?.design?.palette?.colors || []).filter(isValidHex)
      if (colors.length >= 2) {
        list.push({ key: `proj-${p.id}`, name: p.name || 'Untitled project', meta: 'Saved project', colors: colors.slice(0, 5) })
      }
    }
    return list
  }, [design?.palette?.colors, projects])

  // Saved projects offered in the palette row's source menu (the current palette is
  // listed separately).
  const projectSources = useMemo(() => importSources.filter((s) => s.key.startsWith('proj-')), [importSources])
  // The palette row's source: 'palette', 'starter' or a project key. The choice lasts the session.
  const [paintSrc, setPaintSrc] = useState('palette')

  // ── Presets built from the user's own palettes/projects ──
  // Each import source becomes a ready-made gradient (colours spread evenly
  // across a linear ramp) so a saved palette is a one-tap gradient. These lead
  // the Presets grid, ahead of the built-in starters. Angles rotate through a
  // small set so consecutive palette presets don't all look identical.
  const palettePresets = useMemo(() => {
    const angles = [135, 90, 160, 45]
    return importSources.map((src, i) => ({
      n: src.name,
      type: 'Linear',
      angle: angles[i % angles.length],
      mine: true,
      stops: src.colors.map((color, j) => ({
        color: color.toUpperCase(),
        position: Math.round((j / (src.colors.length - 1)) * 100),
      })),
    }))
  }, [importSources])

  // ── Save or share ──
  // The name the field opens with. No generated name exists yet, so the type
  // stands in; the naming step swaps this one line.
  const defaultSaveName = `${type} gradient`

  const closeSave = useCallback((reason) => {
    setSaveOpen(false)
    setSaveNote('')
    setSaveNameError('')
    setPendingSave(null)
    // A closed menu has nothing to reopen on a remount.
    clearPendingSave()
    // Keyboard and the row actions hand focus back to the button; a press outside
    // is already somewhere else.
    if (reason !== 'outside') saveTriggerRef.current?.focus()
  }, [])
  const toggleSave = () => {
    if (saveOpen) { closeSave('button'); return }
    setSaveName(defaultSaveName)
    setSaveNameError('')
    setSaveError('')
    setSaveNote('')
    setSaveOpen(true)
  }
  // Back from onboarding after signing up to save: reopen the menu with the name
  // typed before, and let the person press Save. Decided once per mount, when
  // the account is first known.
  const restoreCheckedRef = useRef(false)
  useEffect(() => {
    if (authLoading || restoreCheckedRef.current) return
    restoreCheckedRef.current = true
    if (!user) return
    const stashed = takePendingSave('gradient')
    if (stashed == null) return
    setSaveName(stashed || defaultSaveName)
    setSaveNote('You’re signed in. Press Save to finish.')
    setSaveOpen(true)
  }, [authLoading, user, defaultSaveName])

  // Copy CSS and Copy Tailwind class go through onExport so the activation count
  // is unchanged; it writes the clipboard and toasts.
  // The one export call: every copy and download path runs through it.
  const sendExport = useCallback((value, options) => onExport?.(value, options), [onExport])
  const copyExport = useCallback((value) => {
    closeSave('item')
    return sendExport(value)
  }, [sendExport, closeSave])

  // The code well's Copy button and Ctrl/Cmd+C. Straight to onExport, the same
  // path as the menu rows, so activation counting is unchanged. It does not go
  // through copyExport: that hands focus back to the Save button, which would
  // pull a keyboard user out of the well. Only a refused clipboard (false) skips
  // the "Copied" swap; the toast carries that error. `quiet`: the button says
  // "Copied", so no success toast repeats it; `copiedNote` speaks it instead.
  const copyCode = useCallback(async () => {
    const ok = await sendExport(exportCode, { quiet: true })
    if (ok === false) return
    clearTimeout(copiedTimer.current)
    setCopied(true)
    copiedTimer.current = setTimeout(() => setCopied(false), 1400)
  }, [sendExport, exportCode])
  const onCodeKeyDown = (e) => {
    // Ctrl/Cmd+C with nothing selected copies the whole snippet. With a text
    // selection the browser's own copy runs untouched.
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.repeat || e.key.toLowerCase() !== 'c') return
    if (window.getSelection()?.toString()) return
    e.preventDefault()
    copyCode()
  }

  // Free, no account. Written to the clipboard here rather than through onExport:
  // a link is not an export.
  const copyLink = async () => {
    closeSave('item')
    // No name yet (it comes with the generated name), so `gn` is left off. A
    // gradient of the person's own carries src=link so it opens editable; one still
    // sourced from the library stays a library hand-off and opens locked.
    const url = `${window.location.origin}${gradientToolUrl({ type, angle, stops, gi: space, centre: caps.centre ? layouts.centre : undefined, sp: isMesh && layouts.mesh.length ? JSON.stringify(layouts.mesh) : undefined, src: fromLibrary ? undefined : 'link' })}`
    try {
      await navigator.clipboard.writeText(url)
      toast?.('Link copied')
    } catch {
      toast?.('Couldn’t copy the link', 'error')
    }
  }

  // A file, so it needs a free account (useExportGate). Conic has no SVG form.
  const downloadSvg = async () => {
    if (!svgAvailable) return
    if (!(await requireExportAccount('download this gradient as an SVG'))) return
    closeSave('item')
    const blob = new Blob([gradientSvg(type, angle, stops, space, layouts.centre)], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName(design?.name, 'gradient', 'svg')
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  }

  const downloadFill = async () => {
    if (drawingFill) return
    if (!isPro) {
      openProModal({
        gate: 'gradient-fill-image',
        title: 'Save it as a PNG with Pro',
        subtitle: 'Ready for layouts, slides or print. Copying the code is free.',
      })
      return
    }
    const artwork = stageRef.current?.querySelector('.grd-fx') ||
      stageRef.current?.querySelector('.grd-canvas')
    if (!artwork) return
    setDrawingFill(true)
    try {
      const { saveFillPng } = await import('../utils/gradientFillImage')
      const exportStyle = isMesh && fillStyle === 'plain' ? 'mesh' : fillStyle
      await saveFillPng(artwork, exportStyle, fileName(savedName || design?.name, `gradient-${exportStyle}`, 'png'), fillShape)
      closeSave('item')
    } catch {
      toast?.('Couldn’t create the fill image. Try the download again.', 'error')
    } finally {
      setDrawingFill(false)
    }
  }

  // The account is asked for BEFORE the name, as on the palette: a signed-out
  // visitor pressing Save with an empty name meets the sign-in, not a refusal
  // about the name.
  const doSave = async () => {
    if (!canSaveProjects) {
      // A new account is sent to onboarding, which unmounts this page; the stash
      // lets the page reopen the menu with the name when it comes back.
      stashPendingSave('gradient', saveName.trim())
      const signedIn = await requireLogin('save this gradient to your account', { free: true, signup: true })
      // Unmounted: a new account was sent to onboarding. The stash stays for the
      // remount to find. It is cleared only once the save has run, or when the
      // sign-in is cancelled or the menu closed (closeSave).
      if (!mountedRef.current) return
      if (!signedIn) { clearPendingSave(); setPendingSave(null); return }
      // Closed while the sign-in was open: nothing to finish.
      if (!saveOpenRef.current) { clearPendingSave(); return }
    }
    const name = saveName.trim()
    // Refused here with the page still open: nothing is waiting to be reopened.
    if (!name) { clearPendingSave(); setSaveNameError('Name the project to save it.'); return }
    // The save runs in the effect below. Right after the sign-in resolves this
    // closure still holds the signed-out `saveProject`, which throws "Sign in to
    // save projects"; the effect re-runs with the fresh one once the account has
    // reached ProjectContext.
    setPendingSave(name)
  }
  useEffect(() => {
    if (pendingSave == null || !canSaveProjects || projectCountPending) return
    setPendingSave(null)
    // The save is being attempted, so a remount has nothing left to reopen.
    clearPendingSave()
    try {
      saveProject(pendingSave)
      closeSave('item')
      sayProjectKept(toast, 'Project saved')
    } catch (err) {
      // The free cap's refusal stays under the field, with the way forward as a link.
      setSaveError(err?.message || 'Couldn’t save')
    }
  }, [pendingSave, canSaveProjects, projectCountPending, saveProject, closeSave, toast, sayProjectKept])
  const overwriteWith = (project) => saveOver(project, { onDone: (result) => { if (result !== 'undone') closeSave('item') } })

  // ── Submit to the community ──
  // The one write is the account's review queue (communityQueueApi.publishToQueue,
  // a pending document under the signer's uid). Nothing is kept in this browser:
  // a submission that lives in one browser can never reach a reviewer. The form
  // stays as it was when the write fails, and "submitted" is only ever shown once
  // the queue has accepted it.
  const [submitOpen, setSubmitOpen] = useState(false)
  const [submitName, setSubmitName] = useState('')
  const [submitErr, setSubmitErr] = useState('')
  const [submitBusy, setSubmitBusy] = useState(false)
  const [submitDone, setSubmitDone] = useState(false)
  const submitOpenRef = useRef(false)
  // The document id for the submission in flight; kept until it is accepted.
  const submitAttemptRef = useRef(null)
  useEffect(() => { submitOpenRef.current = submitOpen }, [submitOpen])
  // Stable, because useModalDialog re-focuses the dialog whenever onClose changes.
  const closeSubmit = useCallback(() => setSubmitOpen(false), [])
  const openSubmitForm = useCallback(() => {
    if (saveOpenRef.current) closeSave('item')
    setSubmitErr('')
    setSubmitDone(false)
    setSubmitName(n => n.trim() || defaultSaveName)
    setSubmitOpen(true)
  }, [closeSave, defaultSaveName])
  const submitGate = useCommunitySubmitGate({ surface: 'gradient', what: 'gradient', onOpen: openSubmitForm })

  const submitToCommunity = async (author) => {
    if (submitBusy) return
    const name = submitName.trim()
    if (!name) { setSubmitErr('Give the gradient a name first.'); return }
    // Defence in depth: the form is only mounted for a signed-in person, but a
    // sign-out mid-flow must not slip a submission through.
    if (!user?.uid) { setSubmitOpen(false); return }
    const payload = buildGradientPayload({ type, angle, stops, author, mesh: layouts.mesh, space })
    const queued = payload && buildQueueRecord({ kind: 'gradient', name, user, authorName: author, payload })
    if (!queued) { setSubmitErr('This gradient can’t be submitted. Check that every stop has a colour.'); return }
    setSubmitErr('')
    setSubmitBusy(true)
    // Offline, Firestore queues the write and never rejects, so the wait is
    // bounded. One document id per form, so a retry after a timeout cannot post
    // a second copy if the first write lands late.
    if (!submitAttemptRef.current) submitAttemptRef.current = newSubmissionId()
    const id = submitAttemptRef.current
    const write = loadCommunityQueue().then(({ publishToQueueOnce }) => publishToQueueOnce(queued, { id }))
    const succeeded = () => {
      // An earlier write for this form already finished it.
      if (submitAttemptRef.current !== id) return
      submitAttemptRef.current = null
      if (!mountedRef.current) return
      // A fresh form reopens with the default name, not one already sent.
      setSubmitName('')
      setSubmitErr('')
      if (submitOpenRef.current) setSubmitDone(true)
      else toast?.('Gradient submitted for review')
    }
    try {
      let timer
      const outcome = await Promise.race([
        write.then(() => 'sent'),
        new Promise((resolve) => { timer = setTimeout(() => resolve('timeout'), SUBMIT_TIMEOUT_MS) }),
      ])
      clearTimeout(timer)
      if (outcome === 'timeout') {
        // The form stays as it was. If the write lands later it replaces this
        // message with the confirmation instead of leaving a false failure.
        write.then(succeeded, () => {})
        if (!mountedRef.current) return
        const offline = 'This is taking too long, so you may be offline. Your gradient is still here. Check your connection and try again.'
        if (submitOpenRef.current) setSubmitErr(offline)
        else toast?.(offline, 'error')
        return
      }
      succeeded()
    } catch (err) {
      if (!mountedRef.current) return
      const message = isPostLimit(err)
        ? err.message
        : err?.code === 'permission-denied'
          ? 'The community wouldn’t accept that from this account. Sign in again and retry.'
          : 'Couldn’t reach the review queue. Check your connection and try again.'
      if (submitOpenRef.current) setSubmitErr(message)
      else toast?.(message, 'error')
    } finally {
      if (mountedRef.current) setSubmitBusy(false)
    }
  }

  // A stop taken past its neighbour takes its new place in the list once it is let go. It is part of
  // the same edit, so it records no step of its own.
  const settleRef = useRef(false)
  const refocusRef = useRef(null)
  useLayoutEffect(() => {
    if (!settleRef.current) return
    settleRef.current = false
    const want = refocusRef.current
    refocusRef.current = null
    const settled = multi || isMesh ? null : settleOrder(stops, activeStop)
    const at = settled ? settled.active : activeStop
    if (settled) {
      setStops(settled.stops)
      selectOnly(at)
    }
    if (!want) return
    requestAnimationFrame(() => {
      if (want === 'rail') handleEls.current.get(at)?.focus({ preventScroll: true })
      else stageRef.current?.querySelector(`[data-disc="${at}"]`)?.focus({ preventScroll: true })
    })
  })
  const [, setSettleTick] = useState(0)
  const settle = useCallback((focus = null) => {
    settleRef.current = true
    refocusRef.current = focus
    setSettleTick((n) => n + 1)
  }, [])

  // ── Drag: stop handles on the preview rail ──
  // One drag session, shared by "grab an existing handle" and "press the rail to
  // create one", so a newly added stop is immediately draggable in the SAME
  // gesture. Pointer events are bound to the window, so the drag survives the
  // pointer leaving the rail; `dragIdx` state keeps the handle marked live so
  // its position readout stays on screen for the whole drag.
  const beginStopDrag = useCallback((idx) => {
    selectOnly(idx)
    setDragIdx(idx)
    const move = (ev) => {
      const rect = barRef.current?.getBoundingClientRect()
      if (!rect || !rect.width) return
      if (ev.cancelable) ev.preventDefault() // no text selection / touch scroll mid-drag
      const pct = Math.max(0, Math.min(100, ((ev.clientX - rect.left) / rect.width) * 100))
      updateStop(idx, { position: Math.round(pct) })
    }
    const up = () => {
      setDragIdx(null)
      settle()
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }, [updateStop, selectOnly, settle])

  // A press on a stop (its row, or its handle on the rail) with the modifier
  // keys a pointer has, or the long-press mode a finger has. A plain press
  // selects only that stop; Shift selects the run from the anchor along the
  // rail; Ctrl/Cmd, or any press in touch selection mode, adds or removes one.
  // Selecting is not an edit, so it never meets guardEdit.
  const pressStop = useCallback((i, e) => {
    if (e?.shiftKey && !coarse) {
      const run = rangeOf(stops, anchorRef.current, i)
      setActiveStop(i)
      setPicked(run.length >= 2 ? run : [])
      if (run.length >= 2) {
        say(`${run.length} stops selected`)
        // The window shows three rows: bring the run's first row into it, so a
        // Shift-click from the rail does not select rows the list never shows.
        const list = stopListRef.current
        const row = list?.querySelector(`.grd-stop-select[data-stop="${Math.min(...run)}"]`)?.closest('.grd-stop')
        if (list && row) {
          const l = list.getBoundingClientRect()
          const r = row.getBoundingClientRect()
          if (r.top < l.top) list.scrollTop += r.top - l.top
          else if (r.bottom > l.bottom) list.scrollTop += r.bottom - l.bottom
        }
      }
      return
    }
    if (e?.ctrlKey || e?.metaKey || selMode) {
      const next = toggleIn(multi ? picked : [activeStop], i)
      if (!next.length) return
      anchorRef.current = i
      setActiveStop(next.includes(i) ? i : next[next.length - 1])
      setPicked(next.length >= 2 ? next : [])
      say(next.length >= 2 ? `${next.length} stops selected` : '1 stop selected')
      return
    }
    selectOnly(i)
  }, [coarse, selMode, multi, picked, activeStop, stops, say, selectOnly])

  // Touch: press and hold a row for 450ms to start selecting. The click that
  // ends the hold is swallowed, and the long-press menu is kept off (the Tints
  // button is how a finger opens that).
  const holdRef = useRef({ timer: 0, fired: false })
  const holdStart = useCallback((i, e) => {
    holdRef.current.fired = false
    if (e.pointerType !== 'touch') return
    clearTimeout(holdRef.current.timer)
    holdRef.current.timer = setTimeout(() => {
      holdRef.current.fired = true
      setSelMode(true)
      setActiveStop(i)
      setPicked([])
      anchorRef.current = i
      say('Selecting stops. Tap a stop to add or remove it.')
    }, 450)
  }, [say])
  const holdEnd = useCallback(() => clearTimeout(holdRef.current.timer), [])
  useEffect(() => holdEnd, [holdEnd])
  // The Select button in the Stops head: the same mode a long press starts,
  // for a finger that has not found the long press. The active stop is the first
  // one in it.
  // Clear and Done leave the head row once pressed: focus goes to the active
  // stop's row (the first row when there is none), not to the page.
  const endSelection = useCallback(() => {
    clearSelection()
    requestAnimationFrame(() => {
      const list = stopListRef.current
      const to = list?.querySelector(`.grd-stop-select[data-stop="${activeStop}"]`) || list?.querySelector('.grd-stop-select')
      to?.focus({ preventScroll: true })
      // The list may have stayed with another row while selecting.
      if (to) {
        showStopRow(Number(to.dataset.stop), false)
        // In the phone sheet the list itself can sit past the sheet's edge. The page behind is locked.
        if (sheetRef.current?.contains(to)) to.scrollIntoView({ block: 'nearest' })
      }
    })
  }, [clearSelection, activeStop, showStopRow])
  const startSelecting = useCallback(() => {
    setSelMode(true)
    setPicked([])
    anchorRef.current = activeStop
    say('Selecting stops. Tap a stop to add or remove it.')
  }, [activeStop, say])
  // The row's click: the end of a long press selects nothing more.
  const clickStop = useCallback((i, e) => {
    if (holdRef.current.fired) { holdRef.current.fired = false; return }
    if (selMode) {
      rowPressRef.current = true
      setTimeout(() => { rowPressRef.current = false }, 0)
    }
    pressStop(i, e)
  }, [pressStop, selMode])

  const dragStop = useCallback((e, idx) => {
    if (e.button != null && e.button > 0) return // a right-click opens the tints menu, not a drag
    e.preventDefault()
    e.stopPropagation()
    // Modifier presses and touch selection mode select instead of dragging.
    if (e.shiftKey || e.ctrlKey || e.metaKey || selMode) { pressStop(idx, e); return }
    if (!guardEdit()) return
    beginStopDrag(idx)
  }, [beginStopDrag, guardEdit, pressStop, selMode])

  // Press empty rail to drop a stop right where you press — on POINTERDOWN, not
  // on the click that ends the gesture. That is the whole fix: the handle exists
  // and is visible from the first frame, and the same press continues straight
  // into a drag, so fine-tuning is one gesture instead of click-then-find-it.
  // Presses that land on a handle are the handle's own gesture (it stops
  // propagation), so they never reach here.
  const railPointerDown = useCallback((e) => {
    if (e.button != null && e.button > 0) return
    if (e.target.closest?.('.grd-handle')) return
    const rect = barRef.current?.getBoundingClientRect()
    if (!rect || !rect.width) return
    if (e.cancelable) e.preventDefault()
    const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100))
    const idx = addStopAt(pct)
    if (idx == null) return
    // The add took the step; the drag that places the new stop belongs to it.
    burstRef.current.key = `position:${idx}`
    beginStopDrag(idx)
  }, [addStopAt, beginStopDrag])

  const tabletStage = useMediaQuery('(min-width: 768px) and (max-width: 1099px)')
  const changeAngle = useCallback((v) => {
    if (v === lookRef.current?.angle || !guardEdit()) return
    beginEdit('angle')
    setAngle(v)
  }, [guardEdit, beginEdit])

  // A press on a stop: modifier keys and touch selection select it, anything else may drag it.
  const stopDown = useCallback((i, e) => {
    if (e.shiftKey || e.ctrlKey || e.metaKey || selMode) { pressStop(i, e); return false }
    if (!guardEdit()) return false
    selectOnly(i)
    return true
  }, [selMode, pressStop, guardEdit, selectOnly])

  // Keys on a stop, on the picture or on the bar. A selected one moves the whole selection.
  const stopKey = (i, e, from) => {
    const group = multi && picked.includes(i)
    const s = stops[i]
    const step = e.shiftKey ? 10 : 1
    const delta = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, Home: -100, End: 100 }[e.key]
    if (delta != null && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault()
      if (group) { moveStops(picked, delta); return }
      updateStop(i, { position: Math.max(0, Math.min(100, Math.round(s.position) + delta)) })
      settle(from)
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && stops.length > 2) {
      e.preventDefault()
      removeStops(targetsFor(i))
    } else if (e.key === 'Escape' && (multi || selMode)) {
      e.preventDefault()
      clearSelection()
    }
  }

  const addFromPicture = (pct) => {
    const idx = addStopAt(pct)
    // The add took the step; the drag that places the new stop belongs to it.
    if (idx != null) burstRef.current.key = `position:${idx}`
    return idx
  }
  const selectFromStage = (i) => (picked.includes(i) ? setActiveStop(i) : selectOnly(i))

  // The angle row is drawn only for a mode that has an angle (linear, and conic's
  // start angle); the capability table decides.
  const angleActive = !!caps.angle

  // Focus a freshly added handle once it exists in the DOM. Keyed on the stop
  // count so it fires exactly on the render that added one.
  useEffect(() => {
    const idx = focusStopRef.current
    if (idx == null) return
    focusStopRef.current = null
    handleEls.current.get(idx)?.focus({ preventScroll: true })
  }, [stops.length])

  // The stop list is a fixed window that scrolls inside itself, so the panel
  // (and the page) is the same height at 2 stops and at 12. `stopScroll` says
  // which edges have more rows past them (the CSS fades and rules that edge) and
  // `first`, the top visible row, for the "1–3 of 12" count in the header.
  // After a keyboard remove, focus lands on the × of the row that moved up, or on its label
  // button when the × has just gone inert at two stops. A pointer remove leaves
  // focus alone.
  useEffect(() => {
    const at = focusRemovedRowRef.current
    if (at == null) return
    focusRemovedRowRef.current = null
    const row = stopListRef.current?.children[at]
    const x = row?.querySelector('.grd-stop-x')
    const target = x && x.getAttribute('aria-disabled') !== 'true' ? x : row?.querySelector('.grd-stop-select')
    target?.focus()
    // Focusing the × that already has focus scrolls nothing, so bring it into view too.
    target?.scrollIntoView({ block: 'nearest' })
  }, [stops.length])
  const [stopScroll, setStopScroll] = useState({ above: false, below: false, first: 1 })
  const syncStopScroll = useCallback(() => {
    const el = stopListRef.current
    if (!el) return
    const above = el.scrollTop > 0
    const below = el.scrollTop + el.clientHeight < el.scrollHeight - 1
    const rows = el.children
    const pitch = rows.length > 1 ? rows[1].offsetTop - rows[0].offsetTop : 0
    const first = pitch > 0 ? Math.max(1, Math.min(rows.length - 2, Math.round(el.scrollTop / pitch) + 1)) : 1
    setStopScroll((prev) => (prev.above === above && prev.below === below && prev.first === first ? prev : { above, below, first }))
  }, [])
  useLayoutEffect(() => { syncStopScroll() }, [stops.length, syncStopScroll])
  // The window changes height when the pointer type does (56px rows on touch),
  // and on a resize that re-lays the panel: measure again rather than trust the
  // last scroll event.
  useEffect(() => {
    const el = stopListRef.current
    if (!el) return undefined
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => syncStopScroll()) : null
    ro?.observe(el)
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null
    mq?.addEventListener?.('change', syncStopScroll)
    return () => {
      ro?.disconnect()
      mq?.removeEventListener?.('change', syncStopScroll)
    }
  }, [syncStopScroll])
  // Bring the active stop's row into the window (a stop just added, or one picked
  // on the rail) by scrolling the window alone: scrollIntoView would also move
  // the page. Instant under reduced motion. Not after Remove was pressed in the list (see removeStops).
  useEffect(() => {
    if (holdListRef.current) { holdListRef.current = false; return }
    // Deselecting a row in Select mode makes another stop the active one: the list stays with the row just pressed.
    if (rowPressRef.current) return
    showStopRow(activeStop, true)
  }, [activeStop, stops.length, showStopRow])
  // The phone sheet draws the list afresh each time it opens, at its top.
  useLayoutEffect(() => {
    if (!sheetOpen) return
    showStopRow(activeStop, false)
    const row = stopListRef.current?.children[activeStop]
    if (activeStop > 0 && sheetRef.current?.contains(row)) row.scrollIntoView({ block: 'nearest' })
  }, [sheetOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  const selected = stops[activeStop] || stops[0]
  // A chip is on when any stop uses its colour; the ringed dot on the ramp, not the
  // chip, says where the next press lands.
  const usedHexes = new Set(stops.map((st) => st.color.toUpperCase()))
  const allLocked = allColoursLocked(stops)
  // What the Random section says has overruled its Type and Stops rows.
  const lockedType = lockedTypeNow
  const lockedStops = lockedStopsNow
  // The palette row: the colours it offers (the palette, the starters, or a saved
  // project's), and the line above them. With fewer than two palette colours the
  // starters stand in.
  const sparse = chips.length < 2
  const srcKey = paintSrc === 'palette' && sparse ? 'starter' : paintSrc
  const fromProject = projectSources.find((s) => s.key === srcKey) || null
  // With one palette colour the row is that colour, then the starters that fill the rest of a row.
  const starters = STARTER_COLOURS.map((c) => ({ hex: c.hex, label: c.name }))
  // The palette every new project starts with is not the visitor's own colour: show the ten starters.
  const stockPalette = !phoneBar && chips[0]?.hex.toUpperCase() === DEFAULT_DESIGN.palette.colors[0]
  const starterRow = chips.length === 1 && !stockPalette
    ? [...chips, ...starters.filter((c) => c.hex.toUpperCase() !== chips[0].hex.toUpperCase()).slice(0, MAX_CHIPS - 1)]
    : starters
  const rowColours = fromProject
    ? fromProject.colors.map((hex, i) => ({ hex: hex.toUpperCase(), label: `${fromProject.name} colour ${i + 1}` }))
    : srcKey === 'starter' ? starterRow : chips
  const chipCap = coarse ? MAX_CHIPS_COARSE : MAX_CHIPS
  const shownRow = rowColours.length > chipCap ? rowColours.slice(0, chipCap - 1) : rowColours
  const hiddenRow = rowColours.length - shownRow.length
  const noteNow = paintNote && paintNote.key === paintKey(targets, stops) ? paintNote : null
  const paintLine = allLocked ? 'Every colour is locked' : multi ? `Paints ${targets.length} selected stops` : `Paints stop ${activeStop + 1}`
  const sourceOptions = [
    { value: 'palette', label: 'Current palette' },
    { value: 'starter', label: 'Starter colours' },
    ...projectSources.map((s) => ({ value: s.key, label: s.name })),
  ]
  // Free accounts see Use and Base colour, locked; a press goes to the Pro modal.
  const gateGuided = () => openProModal({
    gate: 'gradient-guided',
    eyebrow: 'Pro gradient tools',
    title: 'Gradients made for where they go',
    subtitle: 'Choose Hero, Button, Card or Background and Random makes gradients to fit.',
    features: [
      'Gradients shaped for heroes, buttons, cards and backgrounds',
      'Built round a base colour you choose',
      'Button gradients that keep text readable',
    ],
  })
  const [geometryOpen, setGeometryOpen] = useState(false)
  // The presets and the way into the library live in a dialog opened from the toolbar, so
  // nothing sits under the tool.
  const [presetsOpen, setPresetsOpen] = useState(false)
  const closePresets = useCallback(() => setPresetsOpen(false), [])
  const [tuneOpen, setTuneOpen] = useState(() => readSession('vs-gradient-tune-open') === '1')
  function toggleTune() {
    writeSession('vs-gradient-tune-open', tuneOpen ? '0' : '1')
    setTuneOpen(!tuneOpen)
  }
  const tuneRef = useRef(null)
  const tuneTrigger = useRef(null)
  useEffect(() => {
    // preventScroll: on a short phone, focusing the tray would nudge the page.
    if (tuneOpen) tuneRef.current?.focus({ preventScroll: true })
  }, [tuneOpen])
  const closeTune = () => {
    writeSession('vs-gradient-tune-open', '0')
    setTuneOpen(false)
    const trigger = tuneTrigger.current || document.querySelector('.grd [data-tl-more] button')
    trigger?.focus()
  }
  const [moreChoice, setMoreChoice] = useState(() => readSession('vs-gradient-gen-more'))
  // Closed until asked for, unless something inside it is already set.
  const [moreSet] = useState(() => !filters.types.includes(ANY) || !filters.counts.includes(ANY) || !!(isPro && (filters.use || filters.base)))
  const moreOpen = moreChoice ? moreChoice === '1' : moreSet
  const toggleMore = () => { const next = moreOpen ? '0' : '1'; writeSession('vs-gradient-gen-more', next); setMoreChoice(next) }
  // The rail reads the stops left to right, so it is always a 90deg ramp in the
  // chosen space whatever the gradient's type — the design paints the gradient
  // itself there, which for a radial or conic would put no stop where its
  // handle sits.
  const sortedForBar = [...stops.map((s, i) => ({ ...s, i }))].sort((a, b) => a.position - b.position)
  const railCss = gradientCssIn('Linear', 90, stops, supportsOklchGradients ? space : 'srgb')
  const presetOn = (p) => presetMatches(p, { type, angle, space, stops })
  const presetPaint = (p) => gradientCssIn(p.type, p.angle, p.stops, supportsOklchGradients ? p.space : 'srgb')
  // One tile. The user's own palettes and the twelve starters share it but sit in
  // separate grids, so the starter grid always holds exactly its twelve.
  const renderPreset = (p, key) => {
    const on = presetOn(p)
    return (
      <button
        key={key}
        type="button"
        className={`grd-preset${p.mine ? ' grd-preset--mine' : ''}${on ? ' is-on' : ''}`}
        aria-pressed={on}
        onClick={() => { applyPreset(p); setPresetsOpen(false) }}
        title={p.mine ? `Gradient from ${p.n}` : undefined}
      >
        <span className="grd-preset-swatch" style={{ background: presetPaint(p) }} aria-hidden="true" />
        <span className="grd-preset-row">
          <span className="grd-preset-name">{p.n}</span>
          <span className="grd-preset-meta">{p.mine ? `${p.stops.length} stops` : p.type}</span>
        </span>
        <span className="grd-preset-use">{p.mine ? 'From your palettes' : p.use}</span>
      </button>
    )
  }
  const fmtLabel = EXPORT_FORMATS.find((f) => f.id === effFmt)?.label || 'CSS'

  // Escape anywhere in the controls panel (stop list, hex input, chips) clears
  // the selection. Something open in front of it closes first: a popover or menu
  // the key came from, or a picker whose button holds focus. The picker's popover
  // is a portal, and React events bubble out of it, so the target must also sit
  // inside the panel's own DOM.
  const onPanelKey = (e) => {
    if (e.key !== 'Escape' || !(multi || selMode)) return
    if (!e.currentTarget.contains(e.target)) return
    if (e.target.closest?.('[role="dialog"], [role="menu"], [aria-expanded="true"]')) return
    e.preventDefault()
    clearSelection()
  }

  // Keys inside the stop list. Ctrl/Cmd+A selects every stop; Shift+Up/Down on a
  // row moves to the next row and extends the run to it; Delete/Backspace
  // removes a selection.
  const onStopListKey = (e) => {
    // The colour picker's popover is a portal, and React events bubble out of it.
    if (!stopListRef.current?.contains(e.target)) return
    const row = e.target.closest?.('.grd-stop-select')
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) {
      e.preventDefault()
      if (stops.length < 2) return
      setPicked(stops.map((_, i) => i))
      say(`All ${stops.length} stops selected`)
    } else if (row && e.shiftKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      const from = Number(row.dataset.stop)
      const to = Math.max(0, Math.min(stops.length - 1, from + (e.key === 'ArrowDown' ? 1 : -1)))
      if (to === from) return
      if (!multi) anchorRef.current = from
      const run = rangeOf(stops, anchorRef.current, to)
      setActiveStop(to)
      setPicked(run.length >= 2 ? run : [])
      say(run.length >= 2 ? `${run.length} stops selected` : '1 stop selected')
      stopListRef.current?.querySelector(`.grd-stop-select[data-stop="${to}"]`)?.focus()
    } else if (row && multi && picked.includes(Number(row.dataset.stop)) && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault()
      removeStops(picked, Number(row.dataset.stop), true)
    }
  }

  // What a screen reader hears on a copy. The code well carries it; with the well not mounted (a
  // phone with the sheet closed) the page does, so it is always one region and never outside the modal.
  const copiedNote = <span className="sr-only grd-copy-note" role="status">{copied ? 'Copied' : ''}</span>

  // The code well sits under the rail; on a phone it moves into the sheet (the dock still copies it).
  const codeEl = (
          <div className="grd-code" onKeyDown={onCodeKeyDown}>
            {copiedNote}
            <div className="grd-fmt">
              <div className="grd-fmt-tabs" role="tablist" aria-label="Export format">
                {EXPORT_FORMATS.filter(f => caps.exports.includes(f.id)).map(f => (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={effFmt === f.id}
                    className={`tl-pill grd-fmt-btn${effFmt === f.id ? ' is-on' : ''}`}
                    onClick={() => { setFmt(f.id); clearTimeout(copiedTimer.current); setCopied(false) }}
                  >{f.label}</button>
                ))}
              </div>
              {/* Seam: the "+ finishes" toggle (spec 11.2) goes here, just left of
                  Copy. Copy's margin-left:auto keeps it at the right edge either way. */}
              <button
                type="button"
                className={`grd-copy ui-ring${copied ? ' is-copied' : ''}`}
                onClick={copyCode}
                aria-label={copied ? 'Copied' : `Copy ${fmtLabel}`}
              >
                <span className="grd-copy-stack" aria-hidden="true">
                  <CopyFace icon="copy" className="grd-copy-idle">Copy<span className="grd-copy-fmt"> {fmtLabel}</span></CopyFace>
                  <CopyFace icon="check" className="grd-copy-done">Copied</CopyFace>
                  {/* Hidden faces that hold the width at the widest label. */}
                  {EXPORT_FORMATS.map((f) => (
                    <CopyFace key={f.id} icon="copy" className="grd-copy-size">Copy<span className="grd-copy-fmt"> {f.label}</span></CopyFace>
                  ))}
                  <CopyFace icon="check" className="grd-copy-size">Copied</CopyFace>
                </span>
              </button>
            </div>
            <pre className={`grd-code-text${effFmt === 'svg' ? ' grd-code-text--block' : ''}${effFmt === 'css' ? ' grd-code-text--wrap' : ''}`} tabIndex={0} aria-label={`${fmtLabel} code`}><code>{effFmt === 'css' && !phoneBar ? <CssLines code={exportCode} /> : exportCode}</code></pre>
          </div>
  )

  // On a phone the controls panel sits in a bottom sheet, opened from the Controls pill in the dock.
  const panelEl = (
        <ToolPanel label="Gradient controls" className="grd-panel" onKeyDown={onPanelKey}>
          {/* Two columns at tablet width;
              everywhere else the wrappers dissolve and the sections stack. */}
          <div className="grd-col">




          <ToolSection
            label="Stops"
            aside={(
              <span className="grd-sec-tools">
                {multi || selMode ? (
                  <>
                    <span className="grd-sel-count">{targets.length} selected</span>
                    <button type="button" className="grd-sel-clear" onClick={endSelection}>{selMode ? 'Done' : 'Clear'}</button>
                  </>
                ) : (
                  <>
                    {stops.length > 3 && (
                      <span className="grd-stops-count">{`${stopScroll.first}–${Math.min(stops.length, stopScroll.first + 2)} of ${stops.length}`}</span>
                    )}
                    {/* A finger has no Shift or Ctrl and may not find the long
                        press, so selecting stops gets a button of its own. */}
                    {coarse && <button type="button" className="grd-sel-clear" onClick={startSelecting} aria-label="Select stops">Select</button>}
                  </>
                )}
                <button
                  type="button"
                  className="grd-iconbtn grd-add"
                  onClick={addStop}
                  aria-label="Add a stop"
                  aria-disabled={stops.length >= MAX_STOPS || undefined}
                  data-tip={stops.length >= MAX_STOPS ? `${MAX_STOPS} stops is the most` : 'Add a stop'}
                >
                  <ToolIcon name="plus" size={13} />
                </button>
              </span>
            )}
          >
            {/* The page's one spoken region for stop edits and selections. The palette
                row has only its own visible status line, so no press is said twice. */}
            <div className="sr-only" role="status">{pickNote}</div>
            <div
              ref={stopListRef}
              className={`grd-stops${stopScroll.above ? ' is-above' : ''}${stopScroll.below ? ' is-below' : ''}`}
              role="group"
              aria-label="Stop list"
              aria-describedby="grd-stops-hint"
              onScroll={syncStopScroll}
              onKeyDown={onStopListKey}
            >
            {stops.map((s, i) => {
              const role = labelFor(s.color, roleDesign)
              const inSel = multi ? picked.includes(i) : activeStop === i
              return (
              <div
                key={i}
                className={`grd-stop${inSel ? ' is-on' : ''}${multi && inSel ? ' is-multi' : ''}`}
                onContextMenu={(e) => {
                  if (isOnLink(e.target)) return
                  // A finger's long press selects; the Tints button opens the menu there.
                  if (coarse) { e.preventDefault(); return }
                  openTintMenu(e, i, e.currentTarget.querySelector('.grd-stop-select'))
                }}
              >
                {/* The swatch opens this stop's colour picker. Selecting the
                    stop is the colour/position label beside it. */}
                <span className="grd-stop-pick" onClick={() => { if (!(multi && picked.includes(i))) selectOnly(i) }}>
                  <ColorPickerPop
                    value={s.color}
                    onChange={(hex) => updateStops(targetsFor(i), { color: hex.toUpperCase() })}
                    ariaLabel={`Pick stop ${i + 1} colour`}
                    triggerClassName="grd-stop-swatch"
                    triggerChildren={<span className="grd-stop-chip" style={{ background: s.color }} aria-hidden="true" />}
                    popClassName="grd-cpk-pop"
                    disabled={editLocked}
                    onDisabledClick={guardEdit}
                    portal
                    beside
                  />
                </span>
                <button
                  type="button"
                  className="grd-stop-select"
                  data-stop={i}
                  onClick={(e) => clickStop(i, e)}
                  onPointerDown={(e) => holdStart(i, e)}
                  onPointerUp={holdEnd}
                  onPointerCancel={holdEnd}
                  onPointerLeave={holdEnd}
                  aria-pressed={inSel}
                  aria-label={`Select stop ${i + 1}, ${s.color.toUpperCase()}`}
                  aria-describedby={`grd-stop-role-${i}`}
                  title={`${role.label}, ${s.color.toUpperCase()}, ${Math.round(s.position)}%${coarse ? '' : '. Shift-click to select more'}`}
                >
                  {/* The role and shade ("Primary 500"), or "Custom" when the
                      colour is not one of the palette's. The accessible name
                      stays "Select stop N, #HEX"; this is its description. */}
                  <span id={`grd-stop-role-${i}`} className={`grd-stop-role${role.custom ? ' is-custom' : ''}`}>{role.custom ? (i === sortedForBar[0].i ? 'Start' : i === sortedForBar.at(-1).i ? 'End' : 'Mid') : role.label}</span>
                  <span className="grd-stop-hex">{s.color.toUpperCase()}</span>
                  <span className="grd-stop-pos">{Math.round(s.position)}%</span>
                </button>
                <LockBtn
                  on={!!s.lockColour}
                  onClick={() => toggleStopLock(i, 'colour')}
                  className="grd-stop-lock"
                  label={multi && inSel ? keepLabel(!!s.lockColour, `the ${picked.length} selected stops' colours`, true) : keepLabel(!!s.lockColour, `stop ${i + 1}'s colour`)}
                />
                {/* Always drawn, so the row keeps its columns; it only works
                    while there are more than two stops. */}
                <button
                  type="button"
                  className="grd-iconbtn grd-stop-x"
                  onClick={(e) => removeStops(targetsFor(i), e.detail === 0 ? i : null, true)}
                  aria-disabled={stops.length <= MIN_STOPS || undefined}
                  aria-describedby={stops.length <= MIN_STOPS ? 'grd-stop-min-hint' : undefined}
                  aria-label={multi && inSel ? `Remove the ${picked.length} selected stops` : `Remove stop ${i + 1}`}
                  data-tip={stops.length <= MIN_STOPS ? 'Needs two stops' : multi && inSel ? 'Remove selected stops' : 'Remove this stop'}
                >
                  <ToolIcon name="x" size={12} />
                </button>
              </div>
              )
            })}
            </div>
            <p className="grd-lock-legend">
              <ToolIcon name="lock-simple" size={12} /> A lock keeps that value when you press Random.
            </p>
            {/* The reason the × is inert at two stops. A press also says it in a
                toast, which is how a finger or the keyboard sees it. */}
            {stops.length <= MIN_STOPS && <span id="grd-stop-min-hint" className="sr-only">A gradient needs at least two stops</span>}
            <span id="grd-stops-hint" className="sr-only">Shift-click selects a run of stops. Ctrl-click adds or removes one. From the keyboard, Shift with Enter or Space does the same as Shift-click. On a touch screen, use the Select button or press and hold. Shift with the up or down arrow extends the selection, Control A selects all, Escape clears it.</span>
            {/* THE PALETTE ROW. Every colour on offer, one press from the highlighted
                stop; the line above says which stop a press paints, and after a press
                what it did. The shades are an extra and sit at the foot. */}
            <div className="grd-paint" ref={chipsRef} {...chipRoving}>
              <div className="grd-paint-head">
                <p id="grd-paint-status" className="grd-paint-label" role="status" aria-live="polite" aria-atomic="true">
                  {noteNow ? noteNow.text + (noteNow.n % 2 ? '​' : '') : paintLine}
                </p>
                {sparse && srcKey === 'starter' && <Link to="/create/palette" className="grd-paint-link">Make a palette</Link>}
                <MenuSelect
                  className="grd-paint-src"
                  ariaLabel="Colour source"
                  value={srcKey}
                  options={sourceOptions}
                  onChange={setPaintSrc}
                />
              </div>
              {allLocked && <span id="grd-paint-locked" className="sr-only">Every colour is locked.</span>}
              <div className="grd-chips" role="group" aria-label="Palette colours">
                {shownRow.map((c) => (
                  <ColourChip key={c.hex} hex={c.hex} label={c.label} on={usedHexes.has(c.hex.toUpperCase())} unavailable={allLocked} onPick={pickColour} />
                ))}
                {hiddenRow > 0 && (
                  <Link to="/create/palette" className="grd-chips-more">
                    +{hiddenRow}<span className="grd-chips-more-w"> more</span><span className="sr-only">{hiddenRow === 1 ? ' colour' : ' colours'} in Palette</span>
                  </Link>
                )}
              </div>
              {shades && (
                <div className="grd-shades">
                  <span className="grd-paint-sub" id="grd-shades-label">{shades.role} shades</span>
                  <div className="grd-chips grd-chips--shades" role="group" aria-labelledby="grd-shades-label">
                    {shades.items.map((c) => (
                      <ColourChip key={c.hex} hex={c.hex} label={c.label} on={usedHexes.has(c.hex.toUpperCase())} unavailable={allLocked} onPick={pickColour} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ToolSection>
          </div>

          <div className="grd-col">
          <ToolSection className="grd-selected-stop" label={multi ? `${targets.length} stops` : `Stop ${activeStop + 1}`} aside={<span className="grd-selected-chip" style={{ background: selected?.color }} aria-hidden="true" />}>
            {selected && (
              <div className="grd-pick">
                <StopHexInput
                  color={selected.color}
                  label={multi ? `Hex for the ${picked.length} selected stops` : `Stop ${activeStop + 1} hex`}
                  onCommit={(v) => updateStops(targets, { color: v }, false)}
                />
                <button
                  type="button"
                  className="grd-iconbtn grd-tints-btn"
                  onClick={(e) => {
                    // A second press closes the menu it opened. The menu leaves a
                    // press on this button alone (ignoreDownOn), so this click is
                    // what sees it.
                    if (tintMenu?.fromButton && tintMenu.idx === activeStop) { closeTintMenu(); return }
                    openTintMenu(e, activeStop, e.currentTarget, true)
                  }}
                  aria-haspopup="menu"
                  aria-expanded={tintMenu?.idx === activeStop}
                  aria-label={isPro ? `Tints of stop ${activeStop + 1}` : `Tints of stop ${activeStop + 1} (Pro)`}
                  title={isPro ? 'Tints of this stop' : 'Tints of this stop (Pro)'}
                >
                  <ToolIcon name="swatches" size={14} />
                  <span className="grd-tints-label">Tints</span>
                  {!isPro && <span className="grd-pro-tag">Pro</span>}
                </button>
              </div>
            )}
            <div className="grd-row grd-row--pos">
              <ToolSlider
                label="Position"
                value={Math.round(selected?.position ?? 0)}
                min={0}
                max={100}
                step={1}
                onChange={(v) => updateStop(activeStop, { position: v })}
                display={multi ? 'Mixed' : `${Math.round(selected?.position ?? 0)}%`}
                track={railCss}
                ariaLabel="Stop position"
                ariaValueText={multi ? 'Mixed' : `${Math.round(selected?.position ?? 0)}%`}
                disabled={editLocked || multi}
              />
              <LockBtn
                on={!!selected?.lockPosition}
                onClick={() => toggleStopLock(activeStop, 'position')}
                className="grd-pos-lock"
                label={multi ? keepLabel(!!selected?.lockPosition, `the ${picked.length} selected stops' positions`, true) : keepLabel(!!selected?.lockPosition, `stop ${activeStop + 1}'s position`)}
              />
            </div>
          </ToolSection>

          {isMesh && <GradientArtworkEditor paint={paintCss} layout={layouts.mesh}
            stops={stops} oklch={fxOklch} onEdit={editArtwork} onAddPoint={addStop} onColour={updateStop} locked={editLocked} />}
          </div>
        </ToolPanel>
  )
  const sheetPill = phoneBar && (
    <button ref={sheetBtn} type="button" className="grd-sheet-pill" aria-haspopup="dialog" aria-expanded={sheetOpen} onClick={() => { if (!sheetOpen && tuneOpen) { writeSession('vs-gradient-tune-open', '0'); setTuneOpen(false) } setSheetOpen(!sheetOpen) }}>
      <ToolIcon name="sliders-horizontal" size={18} />Controls
    </button>
  )

  const roleOf = (i) => panelName(labelFor(stops[i].color, roleDesign), stops, i, isMesh)
  const ownName = (i) => !!stops[i] && !labelFor(stops[i].color, roleDesign).custom
  const meshPoints = meshLayoutPoints(stops, fxOklch, layouts.mesh)
  const meshIndex = Math.min(activeStop, meshPoints.length - 1)
  // What the picker in the side panel offers, beside its own recent colours.
  const swatch = (hex) => ({ hex, label: `Use ${hex.toUpperCase()}` })
  const pickGroups = [
    { label: fromProject ? fromProject.name : 'In this gradient', order: 1, items: (fromProject ? rowColours.map((c) => c.hex) : stops.map((st) => st.color)).slice(0, 8).map(swatch) },
    ...buildPickerPresets({ palette: design?.palette?.colors, states: design?.states }),
    { label: 'Starter colours', order: 3, items: STARTER_COLOURS.map((c) => swatch(c.hex)) },
  ]
  const openPick = (i, key) => {
    if (!guardEdit()) return
    if (!(multi && picked.includes(i))) selectOnly(i)
    setInner(key)
  }
  const frameCap = STARTER_COLOURS.length
  const chipRow = rowColours.length > frameCap ? rowColours.slice(0, frameCap - 1) : rowColours
  const chip = (c) => <ColourChip key={c.hex} hex={c.hex} label={c.label} on={usedHexes.has(c.hex.toUpperCase())} unavailable={allLocked} onPick={pickColour} />
  const genEl = (
    <GenSection
      filters={filters}
      setFilters={setFilters}
      isPro={isPro}
      onPro={gateGuided}
      moreOpen={moreOpen}
      onMore={toggleMore}
      coarse={coarse}
      chips={chips}
      poolColours={poolColours}
      toast={toast}
      summary={randomSummary}
      lockedType={lockedType}
      lockedStops={lockedStops}
      panel={!phoneBar}
      onFreeType={() => toggleGeometryLock('type')}
    />
  )
  const widePanel = !phoneBar && (
    <GradientPanel
      type={type}
      onType={(t) => { if (t !== type && guardEdit()) { beginEdit(false); setType(t) } }}
      onKeyDown={onPanelKey}
      shape={{
        angle: Math.round(angle),
        onAngle: (v) => { if (v !== angle && guardEdit()) { beginEdit('angle'); setAngle(v) } },
        centre: cleanCentre(layouts.centre),
        onCentre: setCentre,
        mesh: isMesh ? { point: meshPoints[meshIndex], index: meshIndex, sampled: stops.length > meshPoints.length ? stops.length : 0, onEdit: editArtwork } : null,
        blend: space,
        onBlend: (v) => { if (v !== space) { beginEdit(false); setSpace(v) } },
        keeps: [
          { label: 'Type', checked: !!locks.type, onSelect: () => toggleGeometryLock('type') },
          ...(angleActive && !isMesh ? [{ label: 'Angle', checked: !!locks.angle, onSelect: () => toggleGeometryLock('angle') }] : []),
          ...(RANDOM_DRAWS_SPACE ? [{ label: 'Colour blend', checked: !!locks.interp, onSelect: () => toggleGeometryLock('interp') }] : []),
        ],
        locked: editLocked,
        onLockedPress: guardEdit,
        moot: shapeMoot,
      }}
      stops={{
        stops, points: isMesh && stops.length < 6 ? meshPoints : null, message: !!messages.message, roleOf, ownName, targets, active: activeStop, picked, multi, selecting: selMode, full: stops.length >= MAX_STOPS,
        locked: editLocked, onLockedPress: guardEdit, listRef: stopListRef, onListKey: onStopListKey, note: pickNote,
        HexInput: StopHexInput,
        onHex: (i, v) => updateStops(targetsFor(i), { color: v }, false),
        onPick: (i) => openPick(i, `pick-${i}`),
        onPos: (i, position) => updateStop(i, { position }),
        onSelectRow: clickStop,
        onHold: holdStart,
        onHoldEnd: holdEnd,
        onRowMenu: (e, i) => {
          if (isOnLink(e.target)) return
          if (coarse) { e.preventDefault(); return }
          openTintMenu(e, i, e.currentTarget.querySelector('.grd-stop-select'))
        },
        onRemove: (i, e) => removeStops(targetsFor(i), e.detail === 0 ? i : null, true),
        onAdd: addStop,
        onStartSelect: startSelecting,
        onEndSelect: endSelection,
        onLock: toggleStopLock,
      }}
      paint={{
        line: paintTab === 'tints'
          ? tinted && tinted.idx === activeStop && tinted.hex === (stops[activeStop] || stops[0]).color.toUpperCase()
            ? `${roleOf(activeStop)} set to tint ${tinted.label}`
            : multi ? `Paints ${targets.length} selected` : `Paints ${roleOf(activeStop)}`
          : noteNow ? noteNow.text + (noteNow.n % 2 ? '\u200b' : '') : allLocked ? 'Every colour is kept. Free one to paint it.' : multi ? `Paints ${targets.length} selected` : `Paints ${roleOf(activeStop) || 'Mid'}`,
        isPro,
        tab: paintTab,
        onTab: setPaintTab,
        tints: paintTab === 'tints' && (
          <TintStrip
            color={(stops[activeStop] || stops[0]).color}
            base={tinted?.base}
            isPro={isPro}
            onApply={(hex, label, base) => {
              updateStops(targetsFor(activeStop), { color: hex }, false)
              setTinted({ base, hex, label, idx: activeStop })
            }}
            onGate={gateTints}
          />
        ),
        source: srcKey,
        sourceOptions,
        onSource: setPaintSrc,
        makePalette: sparse && srcKey === 'starter' && !allLocked,
        chips: allLocked ? null : chipRow.map(chip),
        hidden: allLocked ? 0 : rowColours.length - chipRow.length,
        shades: shades && !allLocked && (
          <div className="grd-shades">
            <span className="grd-paint-sub" id="grd-shades-label">{shades.role} shades</span>
            <div className="grd-chips" role="group" aria-labelledby="grd-shades-label">{shades.items.map(chip)}</div>
          </div>
        ),
        rootRef: chipsRef,
        roving: chipRoving,
      }}
      fill={(
        <div className="grd-fillrow">
          <span className="grd-fillrow-face" aria-hidden="true">
            <span className="grd-fillrow-thumb" style={{ background: paintCss }}>
              {isPreviewStyle(previewAs) && <GradientFx strength={styledFill ? strength : 100} id={previewAs} stops={stops} paint={paintCss} oklch={fxOklch} name="" />}
            </span>
            <span className="grd-fillrow-words"><b>Fill style</b><small>{styledFill ? `${previewAsLabel.label}, ${strength}%` : 'Plain'}</small></span>
            <ToolIcon name="caret-right" size={16} />
          </span>
          {/* This button lies over the row, unseen, and opens the panel. */}
          <button type="button" className="grd-fill-trigger" data-opens="fill" aria-label={`Fill style: ${styledFill ? previewAsLabel.label : 'Plain'}`} onClick={() => setInner('fill')} />
        </div>
      )}
      drill={inner?.startsWith('pick') ? {
        key: inner,
        body: <GradientPickPanel title={multi && !(isMesh && stops.length < 6) ? 'Selected colours' : `${panelName(labelFor((stops[activeStop] || stops[0]).color, roleDesign), stops, activeStop, isMesh)} colour`}
          value={(stops[activeStop] || stops[0]).color} groups={pickGroups} onClose={() => setInner(null)}
          onChange={(hex) => updateStops(targetsFor(activeStop), { color: hex })} />,
      } : inner === 'fill' ? {
        key: 'fill',
        body: <GradientFillPanel strength={strength} onStrength={changeStrength} styles={FILL_STYLES} value={fillStyle} onChange={chooseFill} stops={stops} paint={paintCss} oklch={fxOklch} onClose={() => setInner(null)} />,
      } : presetsOpen ? {
        key: 'presets',
        body: <GradientPresetPanel mine={palettePresets} starters={PRESETS} isOn={presetOn} paintOf={presetPaint} onPick={applyPreset} moods={exploreTaste.map((g) => g.mood)} onClose={closePresets} />,
      } : tuneOpen ? {
        key: 'random',
        body: <GradientRandomPanel onClose={closeTune}>{genEl}</GradientRandomPanel>,
      } : null}
      onCloseDrill={() => { if (inner) setInner(null); else if (presetsOpen) closePresets(); else closeTune() }}
      code={codeEl}
      messages={<GradientMessages message={messages.message} onDismiss={messages.dismiss} older={keepGradients} />}
    />
  )

  return (
    <ToolLayout
      className="grd"
      title={phoneBar ? 'Gradient' : null}
      titleId={phoneBar ? 'grd-title' : undefined}
      {...(phoneBar ? {} : { back: false, feedback: false })}
      items={!phoneBar ? [] : [
        // THE TOOL'S OWN ACTIONS. The drawn toolbar carries only the name, the
        // stop count and Copy CSS; these four are the previous build's header
        // actions, kept (the tool's actions live in the toolbar)
        // in its quiet-button shape. What does not fit goes to More.
        {
          id: 'random', priority: 3,
          // A dot on the icon says a filter narrows what Random makes.
          render: () => <ToolButton icon="shuffle" className={narrowed ? 'grd-random is-narrowed' : 'grd-random'} onClick={pressRandom} title={randomTitle}>Random</ToolButton>,
          menu: { label: 'Random', icon: 'shuffle', onSelect: pressRandom, title: randomTitle },
        },
        {
          id: 'tune', priority: 3,
          render: () => <ToolButton ref={tuneTrigger} icon="dice" collapse aria-label="Random settings" aria-expanded={tuneOpen}
            aria-controls={tuneOpen ? 'grd-random-settings' : undefined} onClick={toggleTune}>Random settings</ToolButton>,
          menu: { label: 'Random settings', icon: 'dice', pressed: tuneOpen, onSelect: toggleTune },
        },
        {
          id: 'presets', priority: 3,
          render: () => <ToolButton icon="swatches" aria-haspopup="dialog" aria-expanded={presetsOpen} onClick={() => setPresetsOpen(true)}>Presets</ToolButton>,
          menu: { label: 'Presets', icon: 'swatches', onSelect: () => setPresetsOpen(true) },
        },
        {
          id: 'reverse', priority: 2,
          render: () => <ToolButton icon="arrows-left-right" collapse onClick={flip} aria-label="Flip the stops">Reverse</ToolButton>,
          menu: { label: 'Flip the stops', icon: 'arrows-left-right', onSelect: flip },
        },
        {
          id: 'back', priority: 2, inline: !phoneBar,
          render: () => (
            <ToolButton
              variant="square"
              icon="arrow-u-up-left"
              className="grd-back"
              onClick={canBack ? goBack : undefined}
              aria-disabled={!canBack || undefined}
              aria-label="Back to the previous gradient"
              title={canBack ? 'Back to the previous gradient' : 'Nothing to go back to yet'}
            />
          ),
          menu: { label: 'Back', icon: 'arrow-u-up-left', ariaDisabled: !canBack, title: canBack ? 'Back to the previous gradient' : 'Nothing to go back to yet', onSelect: goBack },
        },
        {
          id: 'redo', priority: 1, inline: !phoneBar,
          render: () => (
            <ToolButton
              variant="square"
              icon="arrow-u-up-right"
              className="grd-redo"
              onClick={canForward ? goForward : undefined}
              aria-disabled={!canForward || undefined}
              aria-label="Redo"
              title={canForward ? 'Redo the change' : 'Nothing to redo yet'}
            />
          ),
          menu: { label: 'Redo', icon: 'arrow-u-up-right', ariaDisabled: !canForward, title: canForward ? 'Redo the change' : 'Nothing to redo yet', onSelect: goForward },
        },
        {
          id: 'reset', priority: 1, inline: !phoneBar,
          render: () => <ToolButton icon="arrow-counter-clockwise" onClick={reset} title="Reset to the starting gradient">Reset</ToolButton>,
          menu: { label: 'Reset', icon: 'arrow-counter-clockwise', onSelect: reset },
        },
        {
          id: 'count', priority: 2, align: 'end', menu: false, inline: !phoneBar,
          render: () => <span className="tl-meta grd-count">{stops.length} {stops.length === 1 ? 'stop' : 'stops'}</span>,
        },
      ]}
      primary={phoneBar && (
        <>
          {sheetPill}
          {/* On a phone the dock's own action is the tool's: copy the code. Save or
              share stays one press away as the icon beside it. */}
          <ToolButton
            ref={saveTriggerRef}
            variant={phoneBar ? 'square' : 'accent'}
            className={phoneBar ? 'grd-dock-save' : undefined}
            icon="bookmark-simple"
            iconSize={phoneBar ? 20 : 14}
            aria-haspopup="dialog"
            aria-expanded={saveOpen}
            aria-label={phoneBar ? 'Save or share' : undefined}
            onClick={toggleSave}
          >
            {phoneBar ? null : 'Save or share'}
          </ToolButton>
          {/* With the sheet open its own button says "Copied"; the dock behind does not repeat it. */}
          {phoneBar && (
            <ToolButton variant="accent" icon={copied && !sheetOpen ? 'check' : 'copy'} iconSize={14} className="grd-dock-copy" onClick={copyCode}>
              {copied && !sheetOpen ? 'Copied' : `Copy ${fmtLabel}`}
            </ToolButton>
          )}
        </>
      )}
    >
      {!phoneBar && (
        <GradientToolbar
          tablet={tabletStage}
          randomTitle={randomTitle}
          narrowed={narrowed}
          onRandom={pressRandom}
          tuneOpen={tuneOpen}
          tuneRef={tuneTrigger}
          onTune={() => { setInner(null); setPresetsOpen(false); toggleTune() }}
          presetsOpen={presetsOpen}
          onPresets={() => { setInner(null); if (tuneOpen) toggleTune(); setPresetsOpen(!presetsOpen) }}
          onReverse={flip}
          canBack={canBack}
          canForward={canForward}
          onBack={goBack}
          onForward={goForward}
          saveRef={saveTriggerRef}
          saveOpen={saveOpen}
          onSave={toggleSave}
          onReset={reset}
          handlesHidden={handlesHidden}
          onToggleHandles={() => setHandlesHidden((v) => !v)}
          previewOpen={!!preview}
          previewProps={warmPreview}
          onPreview={openPreview}
          copied={copied}
          copyLabel={fmtLabel}
          onCopy={copyCode}
        />
      )}
      {saveOpen && (
        <SaveShareMenu
          label="Save, share and export this gradient"
          name={saveName}
          onNameChange={(v) => { setSaveName(v); setSaveNameError('') }}
          onSave={doSave}
          busy={authLoading}
          nameError={saveNameError}
          note={saveNote}
          sheetBelow={768}
          saveError={saveError}
          refusalTestId="gradient-save-refusal"
          projects={projects}
          current={openProject}
          onOverwrite={overwriteWith}
          onClose={closeSave}
          dismiss
          triggerRef={saveTriggerRef}
          focusOnOpen={!openProject}
          selectOnFocus
          share={(
            <SaveShareItem onClick={copyLink}>Copy link to this gradient</SaveShareItem>
          )}
          exports={(
            <>
              <div className="grd-shape-row">
                <span aria-hidden="true">Shape</span>
                <ToolPills label="PNG shape" options={FILL_SHAPES} value={fillShape} onChange={setFillShape} />
              </div>
              <SaveShareItem icon="download" onClick={downloadFill} disabled={drawingFill} busy={drawingFill} hint={isPro ? `${fillSize.width} × ${fillSize.height}` : 'Pro'}>
                {drawingFill ? 'Rendering fill…' : `Download ${isMesh && fillStyle === 'plain' ? 'Mesh' : previewAsLabel.label} PNG`}
              </SaveShareItem>
              <SaveShareItem onClick={() => copyExport(cssCode)}>{styledFill ? 'Copy base gradient CSS' : 'Copy CSS'}</SaveShareItem>
              <SaveShareItem onClick={() => copyExport(tailwindValue(css))}>{styledFill ? 'Copy base Tailwind class' : 'Copy Tailwind class'}</SaveShareItem>
              {svgAvailable && (
                <SaveShareItem
                  icon="download"
                  onClick={downloadSvg}
                  hint={user || authLoading ? undefined : 'Free account'}
                >
                  {styledFill ? 'Download base gradient SVG' : 'Download SVG'}
                </SaveShareItem>
              )}
            </>
          )}
          after={(
            <>
              <div className="plb-menu-sub">Community</div>
              <SaveShareItem
                icon="users"
                onClick={submitGate.request}
                disabled={authLoading}
                busy={authLoading}
                title={authLoading ? 'Checking your account…' : undefined}
              >
                Submit to the community…
              </SaveShareItem>
            </>
          )}
        />
      )}
      {submitOpen && user?.uid && (
        <CommunitySubmitDialog
          noun="gradient"
          ownerHandle={getOwnerHandle(user.email)}
          name={submitName}
          onNameChange={(v) => { setSubmitName(v); setSubmitErr('') }}
          onSubmit={submitToCommunity}
          onClose={closeSubmit}
          error={submitErr}
          busy={submitBusy}
          done={submitDone ? {
            message: 'Thanks. A reviewer checks it before it appears. Until then it is listed as pending under Your submissions in the Gradient Library, where you can also withdraw it.',
            to: '/discover/gradients#your-submissions',
            toLabel: 'See your submissions',
          } : null}
        >
          <span className="plb-submit-sw" style={{ background: paintCss }} />
        </CommunitySubmitDialog>
      )}
      {phoneBar && <div className={`grd-geometry-bar${geometryOpen ? ' is-expanded' : ''}`}>
          <ToolSection label="Shape" className="grd-geo" aside={LOCK_CAPTION}>
            {/* Always drawn so a screen reader hears the line when it appears. */}
            <div className="grd-geo-live" aria-live="polite">
              {shapeMoot && <p className="grd-geo-why" id="grd-geo-why">{shapeMoot} sets its own shape, so Type and Angle don&rsquo;t change this preview. The CSS export uses the underlying gradient.</p>}
            </div>
            <div className={`grd-row${shapeMoot ? ' is-moot' : ''}`}>
              <ToolPills
                label="Gradient type"
                describedBy={shapeMoot ? 'grd-geo-why' : undefined}
                options={GRAD_TYPES}
                value={type}
                onChange={(t) => { if (t !== type && guardEdit()) { beginEdit(false); setType(t) } }}
              />
              <LockBtn on={locks.type} onClick={() => toggleGeometryLock('type')} className="grd-geo-lock" label={keepLabel(locks.type, 'the type')} />
            </div>
            <button type="button" className="grd-geom-more" aria-expanded={geometryOpen}
              aria-label="Angle and interpolation" onClick={() => setGeometryOpen(open => !open)}>
              {/* An angle mark, so it never reads as a second Controls button. */}
              <svg className="tl-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="M17 4.5 4.5 19.5h15" />
                <path d="M11.5 11.1c2.3 1.9 3.6 5 3.6 8.4" />
              </svg>
            </button>
            {angleActive && (
              <div className={`grd-row grd-row--angle${shapeMoot ? ' is-moot' : ''}`} role={shapeMoot ? 'group' : undefined} aria-label={shapeMoot ? 'Angle' : undefined} aria-describedby={shapeMoot ? 'grd-geo-why' : undefined}>
                <AngleWheel
                  label={caps.angleLabel}
                  ariaLabel="Gradient angle"
                  numberLabel="Gradient angle in degrees"
                  value={angle}
                  onChange={(v) => { if (v !== angle && guardEdit()) { beginEdit('angle'); setAngle(v) } }}
                  locked={editLocked}
                  onLockedPress={guardEdit}
                />
                <LockBtn on={locks.angle} onClick={() => toggleGeometryLock('angle')} className="grd-geo-lock grd-angle-lock" label={keepLabel(locks.angle, `the angle (${Math.round(angle)}°)`)} />
                {/* A conic gradient has both. On a phone its centre shares the angle's row, so every type
                    draws one row; wider, the centre takes its own row beside Interpolation (see gradient.css). */}
                {caps.centre && <div className="grd-centre-in-angle"><CentreFields centre={layouts.centre} onChange={setCentre} locked={editLocked} onLockedPress={guardEdit} /></div>}
              </div>
            )}
            {caps.centre && (
              <div className={`grd-row grd-row--centre${angleActive ? ' is-with-angle' : ''}${shapeMoot ? ' is-moot' : ''}`}>
                <CentreFields centre={layouts.centre} onChange={setCentre} locked={editLocked} onLockedPress={guardEdit} />
              </div>
            )}
            <div className="grd-interp">
              <span className="grd-interp-k" id="grd-interp-label">Interpolation</span>
              <div className="grd-interp-ctl">
                <ToolPills labelledBy="grd-interp-label" describedBy="grd-interp-hint" options={SPACES} value={space} onChange={(v) => { if (v !== space) { beginEdit(false); setSpace(v) } }} />
                {RANDOM_DRAWS_SPACE && <LockBtn on={locks.interp} onClick={() => toggleGeometryLock('interp')} className="grd-geo-lock" label={keepLabel(locks.interp, 'the interpolation')} />}
              </div>
              {/* Both hints sit in one grid cell, the idle one hidden, so the
                  cell is as tall as the longer hint whichever is showing. */}
              <div className="grd-interp-hints">
                {SPACES.map((o) => (
                  o.value === space
                    ? <p key={o.value} className="grd-interp-hint" id="grd-interp-hint">{o.hint}</p>
                    : <p key={o.value} className="grd-interp-hint is-idle" aria-hidden="true">{o.hint}</p>
                ))}
              </div>
            </div>
          </ToolSection>
      </div>}
      {phoneBar && tuneOpen && (
        <section className="grd-tune-tray" id="grd-random-settings" aria-label="Random settings"
          ref={tuneRef} tabIndex={-1} onKeyDown={event => {
            if (event.key === 'Escape' && !event.defaultPrevented && !event.target.closest('[role="dialog"]')) closeTune()
          }}>
          {genEl}
          <button type="button" className="grd-tune-close" onClick={closeTune}>Done</button>
        </section>
      )}
      <ToolGrid>
        <ToolMain>
          {phoneBar && editLocked && (
            <p className="grd-note">
              <ToolIcon name="lock-simple" size={13} />
              <span>Free to preview and copy. Press Random to make your own, or edit this one with Pro.</span>
            </p>
          )}
          {phoneBar && <div className="grd-preview-bar">
            <FillStylePicker strength={strength} onStrength={changeStrength} styles={FILL_STYLES} value={fillStyle} onChange={chooseFill} stops={stops} paint={paintCss} oklch={fxOklch} />
            <ToolButton icon="eye" className="grd-preview-btn" {...warmPreview} onClick={openPreview} title="See your gradient as a hero, a social card, an app icon and a spec card" aria-haspopup="dialog" aria-expanded={!!preview}>Preview</ToolButton>
          </div>}
          <GradientStage
            ref={stageRef}
            handlesHidden={handlesHidden}
            onHandlesHidden={setHandlesHidden}
            previewAs={previewAs}
            type={type}
            angle={Math.round(angle)}
            centre={cleanCentre(layouts.centre)}
            stops={stops}
            points={meshLayoutPoints(stops, fxOklch, layouts.mesh)}
            active={activeStop}
            picked={picked}
            multi={multi}
            bare={!!preview || presetsOpen || (!phoneBar && (tuneOpen || inner === 'fill')) || (!!shapeMoot && !isMesh)}
            locked={editLocked}
            phone={phoneBar}
            tablet={tabletStage}
            railDrag={dragIdx != null}
            nameOf={(i) => stopName(labelFor(stops[i].color, roleDesign), stops, i)}
            onStopDown={stopDown}
            onStopKey={stopKey}
            onRelease={(what) => { if (what === 'stop') settle() }}
            onSelect={selectFromStage}
            onAdd={addFromPicture}
            onStop={(i, position) => updateStop(i, { position })}
            onCentre={setCentre}
            onAngle={changeAngle}
            onPoint={(i, patch) => editArtwork(i, patch, 'position')}
            onSpread={(i, size) => editArtwork(i, { size }, 'size')}
            renderTag={(i, children) => (!phoneBar ? (
              <button type="button" className="grd-stag" data-opens="pick-tag" aria-expanded={inner === 'pick-tag'}
                aria-label={`${stopName(labelFor(stops[i].color, roleDesign), stops, i)}, ${stops[i].color.toUpperCase()} at ${Math.round(stops[i].position)}%. Change colour`}
                onClick={() => openPick(i, 'pick-tag')}>{children}</button>
            ) : (
              <ColorPickerPop
                value={stops[i].color}
                ariaLabel={`${stopName(labelFor(stops[i].color, roleDesign), stops, i)}, ${stops[i].color.toUpperCase()} at ${Math.round(stops[i].position)}%. Change colour`}
                onChange={(hex) => updateStop(i, { color: hex.toUpperCase() })}
                triggerClassName="grd-stag"
                triggerChildren={children}
                triggerProps={{ title: 'Change colour' }}
                portal
                popClassName="grd-cpk-pop"
              />
            ))}
          >
            <div className="grd-canvas" style={{ background: paintCss }} role="img" aria-label={`${type} gradient preview${previewAsLabel?.as || ''}`} />
            {isPreviewStyle(previewAs) && <GradientFx strength={styledFill ? strength : 100} id={previewAs} stops={stops} paint={paintCss} oklch={fxOklch} name={specName(savedName || presetNameFor(stops), type)} />}
          </GradientStage>
          {!phoneBar && editLocked && (
            <div className="grd-libnote" role="note">
              <span>From the library. Free to copy and preview.</span>
              <button type="button" onClick={pressRandom}>Make my own</button>
              <button type="button" onClick={guardEdit}>Edit it with Pro</button>
            </div>
          )}

          <GradientRail
            barRef={barRef}
            handleRef={(i, el) => { if (el) handleEls.current.set(i, el); else handleEls.current.delete(i) }}
            type={type}
            background={railCss}
            stops={stops}
            points={meshLayoutPoints(stops, fxOklch, layouts.mesh)}
            active={activeStop}
            picked={picked}
            multi={multi}
            locked={editLocked}
            full={stops.length >= MAX_STOPS}
            dragIdx={dragIdx}
            nameOf={(i) => stopName(labelFor(stops[i].color, roleDesign), stops, i)}
            onRailDown={railPointerDown}
            onHandleDown={dragStop}
            onSelect={selectFromStage}
            onPress={pressStop}
            onStopKey={stopKey}
            onTints={openTintMenu}
            onEscape={(e) => { if (multi || selMode) { e.preventDefault(); clearSelection() } }}
          />

        </ToolMain>
        {widePanel}
      </ToolGrid>
      {phoneBar && !sheetOpen && copiedNote}
      {phoneBar && sheetOpen && (
        <div className="tl-sheet-scrim grd-scrim" aria-hidden="true" />
      )}
      {phoneBar && sheetOpen && (
        <div ref={sheetRef} className="grd-sheet" role="dialog" aria-modal="true" aria-label="Gradient controls" tabIndex={-1}
          onFocus={(e) => { const f = isEditingField(e.target); setInField(f); if (e.target !== escTarget.current) setEscArmed(false); escTarget.current = f ? e.target : null }}
          onBlur={() => setInField(false)}
          onInput={() => setEscArmed(false)}
          onKeyDown={(e) => { if (e.key === 'Escape' && isEditingField(e.target)) setEscArmed(true) }}>
          <button type="button" className="grd-sheet-x" aria-label="Close controls" onClick={closeSheet}><ToolIcon name="x" size={20} /></button>
          <p className="grd-sheet-t">Controls</p>
          {/* Tapping a stop row brings its editor into view in the sheet; focus stays on the row. Remove does not:
              the list would scroll out from under the finger, and the next tap would land on something else. Nor does a lock,
              nor a key press, which would scroll the focused row out of sight, nor a tap in Select mode, which adds or removes the row. */}
          <div className="grd-sheet-body" ref={scrollCue} onClick={(e) => {
            if (e.detail === 0 || selMode || !(e.target instanceof Element) || !e.target.closest('.grd-stop-select, .grd-stop-pick')) return
            // Scroll the sheet's own scroller, never the window (scrollIntoView would also move the page behind).
            const body = e.currentTarget
            requestAnimationFrame(() => {
              const row = sheetRef.current?.querySelector('.grd-selected-stop')
              let box = body
              while (box && box !== sheetRef.current && box.scrollHeight <= box.clientHeight) box = box.parentElement
              if (!row || !box) return
              const r = row.getBoundingClientRect()
              const b = box.getBoundingClientRect()
              const dy = r.bottom > b.bottom ? r.bottom - b.bottom : r.top < b.top ? r.top - b.top : 0
              if (dy) box.scrollBy({ top: dy, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
            })
          }}>
            {panelEl}
            {codeEl}
          </div>
        </div>
      )}

      {/* The question about gradients this browser holds comes last in the editor,
          after the code well and the controls: it mounts once the account is known,
          so anywhere above would push the canvas or the panel down mid-edit. */}
      {phoneBar && keepGradients.waiting > 0 && (
        <div className="grd-keep">
          <LegacyGradientsPrompt
            count={keepGradients.waiting}
            busy={keepGradients.busy}
            onKeep={keepGradients.keep}
            onDismiss={keepGradients.notMine}
          />
        </div>
      )}

      {phoneBar && presetsOpen && (
        <PresetsDialog onClose={closePresets}>
          {/* START FROM A PRESET. The person's own palettes come first (one-tap
              gradients of their saved colours), then the curated set. */}
          <section className="grd-presets" aria-labelledby="grd-presets-title">
            <div className="grd-presets-head">
              <div className="grd-presets-title">
                <h2 id="grd-presets-title">Start from a preset</h2>
                <p>Ready-to-use gradients. Pick one to edit it.</p>
              </div>
            </div>
            {palettePresets.length > 0 && (
              <>
                <h3 className="grd-presets-sub">Your palettes</h3>
                <div className="grd-mine-grid">{palettePresets.map((p, i) => renderPreset(p, `mine-${i}`))}</div>
                <h3 className="grd-presets-sub">Starters</h3>
              </>
            )}
            <div className="grd-preset-grid">{PRESETS.map((p, i) => renderPreset(p, `p-${i}`))}</div>
          </section>

          {/* The way into the full library, with a few of its gradients as a taste. */}
          <section className="grd-explore" aria-labelledby="grd-explore-title">
            <div className="grd-explore-copy">
              <h2 id="grd-explore-title">Explore the library</h2>
              <p>Browse by mood, then open any gradient here to adjust it.</p>
              <ToolButton as={Link} to="/discover/gradients" variant="accent" icon="caret-right" iconSize={13} className="grd-explore-cta">
                Browse all gradients
              </ToolButton>
            </div>
            <ul className="grd-explore-taste" aria-label="Browse the library by mood">
              {exploreTaste.map((g) => (
                <li key={g.id}>
                  <Link className="grd-explore-chip" to={`/discover/gradients?mood=${g.mood}`} aria-label={`${g.mood[0].toUpperCase()}${g.mood.slice(1)} gradients in the library`}>
                    <span className="grd-explore-swatch" style={{ background: gradientCss(g.type, g.angle, g.stops) }} aria-hidden="true" />
                    <span className="grd-explore-mood">{g.mood}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </PresetsDialog>
      )}

      {tintMenu && stops[tintMenu.idx] && (
        <TintPop
          title={`Tints of ${roleOf(tintMenu.idx)}`}
          color={stops[tintMenu.idx].color}
          base={tinted?.base}
          isPro={isPro}
          x={tintMenu.x}
          y={tintMenu.y}
          focusFirst={tintMenu.focusFirst}
          returnTo={tintMenu.returnTo}
          ignoreDownOn={tintMenu.fromButton ? tintMenu.returnTo : null}
          anchor={tintMenu.anchor}
          onApply={applyTint}
          onGate={gateTints}
          onClose={closeTintMenu}
        />
      )}
      {preview && (
        <Suspense fallback={null}>
          <GradientPreviewDialog
            preview={preview}
            onChange={(patch) => { if (patch.scene) setLastScene(patch.scene); setPreview((p) => (p ? { ...p, ...patch } : p)) }}
            onClose={() => setPreview(null)}
            g={{ paint: paintCss, stops, type, angle, oklch: fxOklch, mesh, cssCode }}
            name={specName(savedName, type)}
            onCopy={sendExport}
          />
        </Suspense>
      )}
    </ToolLayout>
  )
}

// The presets dialog: the shared modal frame (focus trap, Escape, scroll lock). The tool's own
// class scope (.grd) is kept on the card so the preset tiles keep their rules.
function PresetsDialog({ onClose, children }) {
  const ref = useModalDialog(onClose)
  return (
    <div className="plb-modal grd" role="dialog" aria-modal="true" aria-label="Presets" tabIndex={-1} ref={ref}
      onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="plb-modal-card grd-presets-card">
        <div className="plb-modal-head">
          <span className="plb-pop-title">Presets</span>
          <button type="button" className="plb-pop-x" aria-label="Close" onClick={onClose}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
