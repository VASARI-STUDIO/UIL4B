import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import KitPageSheet from '../components/export/KitPageSheet'
import { exportProjectName } from '../utils/projectFileName'
import ColorPickerPop from '../components/ColorPickerPop'
import ExportMenu from '../components/tool/ExportMenu'
import SaveToProjectDialog from '../components/tool/SaveToProjectDialog'
import TintPreview from '../components/tool/TintPreview'
import useTabletPageSize from '../hooks/useTabletPageSize'
import PreviewStage from '../components/tool-previews/PreviewStage.jsx'
import { useEscapeLayer } from '../components/palette/escapeLayer'
import useToolSheet from '../hooks/useToolSheet'
import useMediaQuery from '../hooks/useMediaQuery'
import { useTheme } from '../contexts/ThemeContext'
import { tintFlag } from '../utils/tintPreview'
import { useGatedDownload } from '../components/converter/shared'
import { useLoginPrompt } from '../contexts/LoginPromptContext'
import {
  ToolLayout, ToolButton, ToolGrid, ToolMain, ToolPanel, ToolSection, ToolPills, ToolSlider, ToolIcon,
} from '../components/tool/ToolLayout'
import MenuSelect from '../components/tool/MenuSelect'
import { hexToOklchRaw, oklchToHex } from '../components/tool/oklch'
import { useProject } from '../contexts/ProjectContext'
import { useAuth } from '../contexts/AuthContext'
import { fileName } from '../utils/exportFileName'
import { textColorForBg } from '../utils/colors'
import { bestPole, contrastNotes, GRADE_WORDS, GRADE_MARKS } from '../utils/tintContrast'
import { getLenis } from '../hooks/useSmoothScroll'
import { refreshScrollLimit } from '../utils/hashLanding'
import { consumeTintDraft, readTintDraft } from '../utils/colorHandoff'
import { partsPresent } from '../utils/userHome'
import { parseTintWorking, tintBasis, TINT_WORKING_KEY } from '../utils/tintWorking'
import { activeColour, openedRamp, tintsFor, tintPageDesign, tintSavePatch, tintsNeedWrite } from '../utils/projectTints'
// The ramp is shared with the Palette Builder's swatch tints.
import { curveIconPath, LIGHTNESS_RANGE, SATURATION_MAX, SOURCE_STEP, sourceStep, TINT_LABELS, tintRampForHex } from '../utils/tintRamp'
// The page's own sheet; every rule is scoped under `.tt`, the page root.
import '../styles/pages/tint.css'

// Tint — /create/tint, rebuilt to the design (UIL4B
// App.dc.html, `isTint`, D:793-869, view model D:1432-1444 and D:1936-1975).
// A sticky tool toolbar with the accent "Copy or save" menu; the scale
// as full-height step columns over a LIGHTNESS PER STEP chart; and one side
// card of LIGHTNESS AND SATURATION sliders and STEPS / CURVE / SPACING pills.
// CONTRAST NOTES are a grid card under the chart (a list in the side card made
// the page taller than a laptop screen); below 901px everything stacks and they
// follow the controls. Each note is a tint value; hovering, focusing or tapping
// it opens its contrast against white and black.
//
// THE GENERATOR IS THE DESIGN'S: an OKLCH lightness curve from 0.97 down, one
// hue, and a chroma that peaks mid-scale (D:1436-1442), with 9 / 11 / 13 steps
// and Even / Soft ends / High contrast curves.
//
// MULTI-SCALE, FOLDED IN (the previous build's up-to-eight source colours).
// The drawn card is ONE scale; ours can hold several. So the card gains a
// SOURCES section above the drawn one: each source is a row (swatch picker, hex, select,
// copy, remove — the same row shape as the gradient's STOPS), the selected
// source drives the columns, the chart, the sliders and the notes, and the "Copy or save"
// menu (Copy CSS, Save to project, Download) takes every scale (`--tint-<step>` for one,
// `--tint-<n>-<step>` for several — the previous build's names). Hue and chroma
// come from the source colour (its picker and hex field); the Lightness and
// Saturation sliders and the Spacing pills shape every scale, the way Steps and
// Curve do, and sit at their neutral values (0, 100%, Perceived) on open.


const MAX_SOURCES = 8
const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i
function normaliseHex(raw) {
  const m = HEX_RE.exec((raw || '').trim())
  if (!m) return null
  let hex = m[1]
  if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('')
  return `#${hex.toUpperCase()}`
}

const CURVES = ['Even', 'Soft ends', 'High contrast']
// Each curve option's icon, plotted from the ramp's own lightness function.
const CURVE_ICONS = CURVES.map((_, i) => curveIconPath(i))
// The preview is one scene on the shared frame, so the frame hides its tabs and scene list.
const TINT_SCENES = [{ id: 'page', name: 'Page' }]
const noop = () => {}
// The longest Save waits for the account to load before asking for one.
const ACCOUNT_WAIT_MS = 8000
// The page lays out at the stage's own width: 1046 at 1440 (smaller screens scale it down by width) and 360 on a phone. The height is
// a floor: the stage grows it to fill, so the scene and stage are one block and the label reads "actual size".
const TINT_VIEWPORT = { wide: { width: 1046, height: 200 }, phone: { width: 360, height: 200 } }
const VIEWS = [{ value: 'ramp', label: 'Ramp' }, { value: 'preview', label: 'Preview' }]
const SPACINGS = [
  { value: 'perceived', label: 'Perceived', title: 'Steps look even on each side of your colour (OKLCH lightness)' },
  { value: 'linear', label: 'Linear', title: 'Even steps of light on each side of your colour (linear sRGB)' },
]
// The widest a contrast tooltip gets; tint.css reads the same number.
const TIP_WIDTH = 280
// The tallest the floating tooltip gets (its card and the 6px bridge), so a
// note knows whether it fits below itself.
const TIP_HEIGHT = 244
// The card without the long help paragraph (the head and both rows), border
// and padding included. A squeezed card drops to this before anything else.
const TIP_COMPACT_HEIGHT = 136
// The narrowest a card gets when it sits beside a note with less room than TIP_WIDTH.
const TIP_MIN_WIDTH = 224
// The 6px bridge between a note and its card, and the gap the card keeps from
// the window's bottom edge.
const TIP_BRIDGE = 6
const TIP_EDGE = 12
// The space between the notes card and a card parked past its right edge.
const TIP_GAP = 8
// How long the pointer must go without nearing a card before a note it is over
// takes the hover from that card (see the hold in TintTool).
const TIP_HOLD_MS = 300

let seq = 0
// `at` is the step the person's colour sits on.
const mkSource = (hex) => ({ id: ++seq, hex, input: hex, at: SOURCE_STEP })

function cellRef(color) {
  return (el) => {
    if (!el) return
    el.style.setProperty('--tt-c', color)
    el.style.setProperty('--tt-ink', textColorForBg(color))
  }
}
function barRef(color, pct) {
  return (el) => {
    if (!el) return
    el.style.setProperty('--tt-c', color)
    el.style.setProperty('--tt-h', pct)
  }
}

// What a tint's contrast against white and black means, in the words a person
// without the vocabulary can use. Always in the page (hidden until open). The
// note's description is the tooltip body (the head and the rows); the long help
// paragraph sits in the card but outside it, so a screen reader is not read it
// again on every note.
// A card that follows hover or focus is drawn through a portal into the page's
// tooltip host and placed with `pos` (fixed offsets), so the notes list, which
// scrolls, cannot clip it. A pinned card (a tap) is not: it sits inline, under its note.
function ContrastTip({ id, step, open, above, inline, maxHeight, compact, side, pos, ghost, host }) {
  const notes = contrastNotes(step.hex)
  const cls = ['tt-tip', above && 'tt-tip--above', inline && 'tt-tip--inline', compact && 'tt-tip--compact', side && `tt-tip--${side}`, ghost && 'tt-tip--ghost'].filter(Boolean).join(' ')
  const tip = (
    <span className={cls} data-open={open ? 'true' : undefined} style={pos}>
      {/* tabIndex -1: a card that scrolls would otherwise be a Tab stop of its own. */}
      <span className="tt-tip-card" tabIndex={-1} style={maxHeight ? { maxHeight } : undefined}>
        <span id={id} role="tooltip" className="tt-tip-body">
          <span className="tt-tip-top">
            {/* The tint's own chip, so a card parked away from its note is still tied to it. */}
            <span className="tt-tip-sw" style={{ '--tt-c': step.hex }} aria-hidden="true" />
            <span className="tt-tip-head">{step.label} · <span className="tt-tip-hex">{step.hex}</span></span>
          </span>
          {notes.map((n) => (
            <span key={n.key} className="tt-tip-row" data-pass={n.pass ? 'true' : 'false'} data-grade={n.grade}>
              <span className="tt-tip-mark" aria-hidden="true"><ToolIcon name={GRADE_MARKS[n.grade]} size={n.grade === 'large' ? 14 : 12} /></span>
              <span className="tt-tip-who">{n.label}</span>
              <span className="tt-tip-ratio">{n.text}</span>
              <span className="tt-tip-grade">{GRADE_WORDS[n.grade]}</span>
            </span>
          ))}
        </span>
        <span className="tt-tip-help">
          Contrast is how far apart two colours are in lightness, from 1:1 (the same) to 21:1 (black on white). Body text needs 4.5:1 to pass AA and 7:1 to pass AAA. Large text (24px, or about 18.7px bold) needs only 3:1 for AA.
        </span>
      </span>
    </span>
  )
  if (inline) return tip
  return host ? createPortal(tip, host) : null
}

// Where a hover card sits: fixed offsets from its note's rect and the placement
// openTip chose. The card's box includes the 6px bridge padding, so it starts at
// the note's edge. Inline (below / above) it stays inside the window's side margins.
function tipPlacement(place, rect, end) {
  const s = place.sideStyle
  if (place.side === 'right') {
    if (place.far) return { top: rect.top + s.top, left: rect.left + s.left, width: s.width, paddingLeft: s.paddingLeft }
    return { top: rect.top + s.top, left: rect.right, width: s.width }
  }
  if (place.side === 'left') return { top: rect.top + s.top, right: window.innerWidth - rect.left, width: s.width }
  const width = Math.min(TIP_WIDTH, window.innerWidth - 24)
  const left = Math.max(12, Math.min(end ? rect.right - width : rect.left, window.innerWidth - 12 - width))
  return place.above ? { bottom: window.innerHeight - rect.top, left, width } : { top: rect.bottom, left, width }
}

// A note's tooltip box: its card and the padding that bridges the card to the note.
const tipBox = (label) => document.getElementById(`tt-tip-${label}`)?.closest('.tt-tip')
// The note's wrapper. The card is in a portal, so it is found by label, not by ancestry.
const noteWrap = (label) => document.querySelector(`.tt .tt-note-wrap[data-tip-for="${label}"]`)

// The click-through card beside its note stays while the pointer is on the note
// or anywhere in the card's box (the bridge included); the pointer on another
// note under the card opens that note's card instead.
function pointerHolds(e, label) {
  const tip = tipBox(label)
  const rects = [tip?.querySelector('.tt-tip-card'), tip, noteWrap(label)].filter(Boolean).map((n) => n.getBoundingClientRect())
  return rects.some((r) => e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom)
}

// How far a point is from a note's tooltip box (0 inside it).
function distToTip(label, x, y) {
  const r = tipBox(label)?.getBoundingClientRect()
  if (!r) return Infinity
  return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
}

// A field where Escape means "leave my edit": text-like inputs and textareas, not buttons, boxes or sliders.
function isEditingField(el) {
  if (!el || !el.tagName) return false
  if (el.tagName === 'TEXTAREA' || el.isContentEditable) return true
  return el.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color', 'file'].includes(el.type)
}

// onCopy only: Tint has no row in src/config/activationExports.js, so it must
// not call the export hook (tests/unit/activation-exports.test.js).
export default function TintTool({ onCopy, toast }) {
  const { design, setTints, saveProject, canSaveProjects, projects, sayProjectKept } = useProject()
  const { requireLogin } = useLoginPrompt()
  const { loading: authLoading } = useAuth()
  const gatedDownload = useGatedDownload()
  // The project's own ramp as last opened or saved: typing another colour writes over the working copy.
  const ownTintsRef = useRef(design?.tints)
  const [carried] = useState(readTintDraft)
  // With no hand-off, a project that already has colours is tinted from its own
  // active colour; the blue below is only the example a blank project opens on.
  const [projectHex] = useState(() => {
    if (!partsPresent(design).palette) return null
    return normaliseHex(activeColour(design))
  })
  // That colour's saved ramp, when it is current, reopens on its own step count and step.
  const [opened] = useState(() => (projectHex && !carried ? openedRamp(design) : null))
  // Reload and Back: this tab's own settings come first, unless a colour was just handed over.
  const [working] = useState(() => {
    if (carried) return null
    try { return parseTintWorking(sessionStorage.getItem(TINT_WORKING_KEY), tintBasis(design, projectHex)) } catch { return null }
  })
  const [sources, setSources] = useState(() => (working ? working.sources.map((s) => ({ ...mkSource(s.hex), at: s.at })) : carried ? carried.colors.map(mkSource) : [{ ...mkSource(opened?.from || projectHex || '#2563EB'), ...(opened && { at: opened.at }) }]))
  const [selectedId, setSelectedId] = useState(() => sources[working?.selected || 0].id)
  const [steps, setSteps] = useState(working?.steps || opened?.steps || 11)
  const [curve, setCurve] = useState(working ? working.curve : opened?.curve || 0)
  const [spacing, setSpacing] = useState(working?.spacing || opened?.tune?.spacing || 'perceived')
  const [lightness, setLightness] = useState(working ? working.lightness : opened?.tune?.lightness || 0)
  const [saturation, setSaturation] = useState(working ? working.saturation : opened?.tune?.saturation ?? 100)
  // The contrast tooltip: which tint is open, whether a tap pinned it (shown
  // inline under the note), whether it opens leftward (a note near the right
  // edge) and whether it opens above the note (it opens below by default).
  const [tip, setTip] = useState(null)
  const pointerTypeRef = useRef('mouse')
  const pointerDownRef = useRef(false)
  const refocusRef = useRef(false)
  // The hover-intent hold. A card that is far from its note (past the notes card)
  // or lies over the next notes (click-through) can only be reached by crossing
  // other notes, which would each take the hover. So while the pointer is heading
  // for such a card, the notes it crosses wait: `held` is the note whose card is
  // being reached, `pending` the note the pointer is over meanwhile, and `timer`
  // runs out TIP_HOLD_MS after the pointer last got nearer the card. Then a
  // pointer that stays over a note opens it, and one over none lets the card go.
  const holdRef = useRef({ held: null, pending: null, timer: 0, inside: null, last: null })
  // Ramp or Preview, in the toolbar. Not kept.
  // `swapped` turns the fade-in on once the person has changed it (not on open).
  const [view, setView] = useState('ramp')
  const [swapped, setSwapped] = useState(false)
  // The preview is one scene on the shared frame: its theme follows the site until flipped, and
  // "Show steps" (the step tags) starts on.
  const { theme: siteTheme } = useTheme()
  const [sceneTheme, setSceneTheme] = useState(null)
  const previewTheme = sceneTheme || (siteTheme === 'dark' ? 'dark' : 'light')
  const [showSteps, setShowSteps] = useState(true)
  // On a phone the chart, the contrast notes and the controls live in one bottom sheet.
  const phone = useMediaQuery('(max-width: 767px)')
  const [sheetOpen, setSheetOpen] = useState(false)
  // On a phone the stage fills the room between its top and the dock, so the page never scrolls.
  const stageRef = useRef(null)
  const tabletPage = useTabletPageSize(stageRef, view)
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el || !phone) return undefined
    const run = () => {
      const dock = document.querySelector('.tl-dock')
      const room = (dock ? dock.getBoundingClientRect().top : window.innerHeight) - el.getBoundingClientRect().top - 12
      el.style.setProperty('--tt-phone-frame', `${Math.max(320, Math.round(room))}px`)
    }
    run()
    window.addEventListener('resize', run)
    return () => window.removeEventListener('resize', run)
  }, [phone, view])
  const sheetBtn = useRef(null)
  const sheetRef = useRef(null)
  const sheetWas = useRef(false)
  const closeSheet = useCallback(() => setSheetOpen(false), [])
  // Escape in a text or number field answers the field first and the sheet stays open; the field is
  // then "armed", so the next Escape closes the sheet. While a field is focused and not armed, the
  // sheet is not an Escape layer, so the key reaches the field instead of the layer (same as Gradient).
  const [inField, setInField] = useState(false)
  const [escArmed, setEscArmed] = useState(false)
  const escTarget = useRef(null)
  useEscapeLayer(sheetOpen && phone && !(inField && !escArmed), closeSheet)
  useEffect(() => { if (!sheetOpen) { setInField(false); setEscArmed(false) } }, [sheetOpen])
  useToolSheet(sheetOpen && phone, closeSheet, { ref: sheetRef, escape: false })
  useEffect(() => {
    if (sheetOpen) sheetRef.current?.querySelector('button')?.focus()
    else if (sheetWas.current) sheetBtn.current?.focus()
    sheetWas.current = sheetOpen
  }, [sheetOpen])
  // Where hover cards are drawn (see ContrastTip): a node inside `.tt`.
  const [tipHost, setTipHost] = useState(null)
  const listRef = useRef(null)
  const [copiedHex, setCopiedHex] = useState('')
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveWaiting, setSaveWaiting] = useState(false)
  const [pngSheet, setPngSheet] = useState(null) // the tool PNG sheet: { design, projectName }

  // Commit the Palette Builder hand-off exactly once (effects only run for a
  // committed tree).
  useEffect(() => {
    const draft = readTintDraft()
    if (draft) toast?.(`Opened with ${draft.colors[0]}`)
    consumeTintDraft()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Lenis re-measures on a debounce, so a wheel in the first moments after the
  // route mounts would stop at the previous page's limit.
  useEffect(() => { refreshScrollLimit(getLenis) }, [])

  const selIndex = Math.max(0, sources.findIndex((s) => s.id === selectedId))
  const selected = sources[selIndex] || sources[0]
  const multi = sources.length > 1

  // A saved ramp does not record its sliders, so its own hexes stay on screen until the person changes its colour, step or a control.
  const settings = [sources[0].hex, sources[0].at, steps, curve, spacing, lightness, saturation].join('|')
  const [held, setHeld] = useState(() => {
    const own = working ? working.saved : opened?.scale
    return own?.length === steps ? { id: sources[0].id, scale: own, settings } : null
  })
  if (held && held.settings !== settings) setHeld(null)

  const scales = useMemo(() => sources.map((s) => {
    const [, C, H] = hexToOklchRaw(s.hex)
    const drawn = tintRampForHex(s.hex, steps, curve, { spacing, lightness, saturation, at: s.at })
    const kept = held?.id === s.id && held.settings === settings ? held.scale : null
    return { id: s.id, hue: H, chroma: C, steps: kept ? drawn.map((t, i) => ({ ...t, hex: kept[i].toUpperCase(), L: hexToOklchRaw(kept[i])[0] })) : drawn }
  }), [sources, steps, curve, spacing, lightness, saturation, held, settings])
  const scale = scales[selIndex] || scales[0]
  const at = sourceStep(steps, selected.at)
  // Pure white and pure black (and colours a shade off them) leave no room on
  // one side, so neighbouring steps come out the same. Say so.
  const sameAt = scale.steps.findIndex((t, i) => i > 0 && t.hex === scale.steps[i - 1].hex)
  const cramped = sameAt < 0 ? null : (sameAt <= scale.steps.findIndex((t) => t.label === at) ? 'light' : 'dark')

  // THE PROJECT'S TINTS PART. The ramp the project keeps is eleven stops (the
  // shape every reader of design.tints.scale labels by index) of the selected
  // source, made by the project's own generator (`tintsFor`, the one the Colour
  // Studio uses): the ramp this tool opens with. That is the WORKING design's
  // ramp, written as the source colour changes. "Save to project" is different:
  // it keeps the ramp on screen (steps and curve included, see saveTints). Only
  // `tints` is written: this tool reads the palette and never writes it. A
  // project with colours and no ramp gets one as soon as this opens, and so
  // does one recorded as made from another colour than the project's own;
  // otherwise it is written when the person changes the source colour. `from`
  // is the colour the ramp was made from.
  // A project with no colours of its own writes nothing at all: the blue it
  // opens on is an example, and a ramp kept from it would mark Tints done for a
  // project that has not chosen a colour yet.
  const keptRamp = useMemo(() => tintsFor(selected.hex).scale, [selected.hex])
  const keptKey = `${selected.hex}|${keptRamp.join(',')}`
  // The same key again is the effect re-run on mount (StrictMode), not a change of colour.
  const seenKeyRef = useRef(null)
  const ownColours = partsPresent(design).palette
  useEffect(() => {
    const first = seenKeyRef.current === null || seenKeyRef.current === keptKey
    seenKeyRef.current = keptKey
    if (!ownColours) return undefined
    if (first && !(projectHex && !carried && !opened?.from && tintsNeedWrite(design?.tints, projectHex))) return undefined
    const from = selected?.hex
    // Back on the first colour while it still shows its saved ramp: that ramp, not a plain one.
    const own = selIndex === 0 && held ? { scale: held.scale.map((h) => h.toLowerCase()), curve } : { scale: keptRamp, curve: 0 }
    const t = setTimeout(() => setTints({ ...own, from }), first ? 0 : 200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keptKey])

  // Keep the settings for this tab once the person has changed one (or arrived with a handed-over colour).
  const everything = JSON.stringify({ sources: sources.map(({ hex, at: step }) => ({ hex, at: step })), selected: selIndex, steps, curve, spacing, lightness, saturation })
  const openedWith = useRef(everything)
  const keeping = useRef(!!working || !!carried)
  const lastKept = useRef(working ? everything : null)
  const basis = tintBasis(design, partsPresent(design).palette ? normaliseHex(activeColour(design)) : null)
  const saved = held ? held.scale : null
  useEffect(() => {
    if (everything !== openedWith.current) keeping.current = true
    if (!keeping.current) return
    try {
      // The project changed but nothing here did, and the record is gone: a sign-out cleared it. Leave it cleared,
      // or the next person in this tab would get these colours.
      if (everything === lastKept.current && !sessionStorage.getItem(TINT_WORKING_KEY)) {
        keeping.current = false
        openedWith.current = everything
        return
      }
      sessionStorage.setItem(TINT_WORKING_KEY, JSON.stringify({ basis, saved, ...JSON.parse(everything) }))
      lastKept.current = everything
    } catch { /* storage blocked: the tool still works */ }
  }, [everything, basis, saved])

  // The notes list scrolls inside its card when the window is short: a fade at the
  // edge that has more says so. data-fade is "top", "bottom", "top bottom" or absent.
  const stepCount = steps
  useEffect(() => {
    const el = listRef.current
    if (!el) return undefined
    const update = () => {
      const more = el.scrollHeight - el.clientHeight > 1
      const top = more && el.scrollTop > 1
      const bottom = more && el.scrollTop + el.clientHeight < el.scrollHeight - 1
      const v = top && bottom ? 'top bottom' : bottom ? 'bottom' : top ? 'top' : ''
      if (v) el.setAttribute('data-fade', v)
      else el.removeAttribute('data-fade')
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null
    ro?.observe(el)
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      ro?.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [stepCount])

  const varName = (ri, label) => (multi ? `--tint-${ri + 1}-${label}` : `--tint-${label}`)
  const cssFor = (ri) => `:root {\n${scales[ri].steps.map((t) => `  ${varName(ri, t.label)}: ${t.hex};`).join('\n')}\n}`
  const allCss = `:root {\n${scales.flatMap((sc, ri) => sc.steps.map((t) => `  ${varName(ri, t.label)}: ${t.hex};`)).join('\n')}\n}`

  const setSourceInput = (id, raw) => setSources((prev) => prev.map((s) => {
    if (s.id !== id) return s
    const norm = normaliseHex(raw)
    return { ...s, input: raw, hex: norm || s.hex }
  }))
  const setSourceHex = (id, hex) => setSources((prev) => prev.map((s) => (s.id === id ? { ...s, hex, input: hex } : s)))
  const blurSource = (id) => setSources((prev) => prev.map((s) => (s.id === id ? { ...s, input: s.hex } : s)))

  // A pinned tooltip (opened by a tap) closes on Escape or a press anywhere
  // outside the note that holds it. One that follows hover or focus closes
  // itself when the pointer or focus leaves.
  const tipOpen = tip != null
  // An Escape layer, so on a phone Escape closes the card and leaves the Controls sheet open.
  const dropTip = useCallback(() => setTip(null), [])
  useEscapeLayer(tipOpen, dropTip)
  useEffect(() => {
    if (!tipOpen) return undefined
    const onDown = (e) => { if (!e.target.closest?.('.tt-note-wrap')) setTip((cur) => (cur?.pinned ? null : cur)) }
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('pointerdown', onDown)
    }
  }, [tipOpen])
  const clearHold = () => {
    const h = holdRef.current
    clearTimeout(h.timer)
    h.held = null
    h.pending = null
    h.timer = 0
  }
  const openTip = (label, el, pinned = false, byPointer = false) => {
    clearHold()
    const rect = el.getBoundingClientRect()
    const end = rect.left + TIP_WIDTH > window.innerWidth - 12
    // The card opens below the note, where the page has room. It flips above
    // only when the window leaves no room below AND there is room above that
    // clears both the sticky bars and the notes header, so it never meets it.
    // When neither side holds the whole card (a short window, the notes near its
    // foot), it drops the help paragraph (the head and both rows stay) and takes
    // the side that holds that. When not even that fits above or below, it sits
    // beside the notes: past the right edge of the notes card where that is clear
    // of the controls panel (no note is under it, so the pointer can walk along
    // the notes), else right beside its note, click-through so the next note
    // still gets the hover. Kept inside the window and under the sticky bars and
    // the header. With no room beside either (a very narrow window), it takes the
    // side with more room, cut to fit and scrolling. It never reaches past the
    // window, so the page does not grow.
    const bar = document.querySelector('.tt .tl-toolbar')
    const barBottom = bar
      ? Math.max(bar.getBoundingClientRect().bottom, (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight)
      : 0
    const head = el.closest('.tt-notes')?.querySelector('.tt-notes-head')
    const clearTop = Math.max(barBottom, head ? head.getBoundingClientRect().bottom : 0)
    const roomBelow = window.innerHeight - TIP_EDGE - rect.bottom - TIP_BRIDGE
    const roomAbove = rect.top - TIP_BRIDGE - clearTop
    const full = TIP_HEIGHT - TIP_BRIDGE
    const place = { above: false, compact: false, side: undefined, sideStyle: undefined, maxHeight: undefined, ghost: false, far: false }
    if (roomBelow >= full) {
      // Below, whole.
    } else if (roomAbove >= full) {
      place.above = true
    } else if (roomBelow >= TIP_COMPACT_HEIGHT) {
      place.compact = true
    } else if (roomAbove >= TIP_COMPACT_HEIGHT) {
      place.above = true
      place.compact = true
    } else {
      const wide = TIP_WIDTH + TIP_BRIDGE
      const roomRight = window.innerWidth - TIP_EDGE - rect.right
      const roomLeft = rect.left - TIP_EDGE
      const roomTall = window.innerHeight - TIP_EDGE - clearTop
      // Past the notes card's right edge, if the controls panel is not in the way.
      // For the last note of a row the tip's box runs from the note to the card (a
      // bridge the pointer crosses); for the rest it starts at the card, so it
      // never lies over a note.
      const notesCard = el.closest('.tt-notes')?.getBoundingClientRect()
      const panel = document.querySelector('.tt .tt-panel')?.getBoundingClientRect()
      const roomPast = notesCard ? window.innerWidth - TIP_EDGE - notesCard.right - TIP_GAP : 0
      let clear = null
      if (notesCard && roomPast >= TIP_MIN_WIDTH) {
        let cw = Math.min(TIP_WIDTH, Math.floor(roomPast))
        let left = notesCard.right + TIP_GAP
        // The controls panel's column, when the panel starts clear of the notes card
        // and is wide enough: the card takes its left edge and width, so it reads as
        // part of that column.
        if (panel && panel.left >= left && panel.width >= TIP_MIN_WIDTH && panel.right <= window.innerWidth - TIP_EDGE) {
          left = Math.round(panel.left)
          cw = Math.floor(panel.width)
        }
        const compact = roomTall < full || cw < TIP_WIDTH
        const h = compact ? TIP_COMPACT_HEIGHT : full
        const top = Math.max(clearTop, Math.min(rect.top, window.innerHeight - TIP_EDGE - h))
        const hitsPanel = !!panel && left < panel.right && left + cw > panel.left && top < panel.bottom && top + h > panel.top
        if (!hitsPanel) clear = { cw, compact, h, top, left }
      }
      // Else right beside the note: the wide card where either side holds it; else
      // the side with more room if the card can narrow to it (it never goes under
      // TIP_MIN_WIDTH).
      const sideRoom = roomRight >= wide ? roomRight : roomLeft >= wide ? roomLeft : Math.max(roomRight, roomLeft)
      if (clear) {
        const lastInRow = ![...el.parentElement.children].some((n) => {
          const r = n.getBoundingClientRect()
          return n !== el && Math.abs(r.top - rect.top) < 2 && r.left > rect.left
        })
        const bridge = lastInRow ? clear.left - rect.right : 0
        place.side = 'right'
        place.far = true
        place.compact = clear.compact
        place.sideStyle = { top: Math.round(clear.top - rect.top), left: Math.round(clear.left - bridge - rect.left), width: clear.cw + bridge, paddingLeft: bridge }
        if (roomTall < clear.h) place.maxHeight = Math.max(0, Math.floor(roomTall))
      } else if (sideRoom >= TIP_MIN_WIDTH + TIP_BRIDGE) {
        place.side = roomRight >= wide || (roomLeft < wide && roomRight >= roomLeft) ? 'right' : 'left'
        const width = Math.min(wide, Math.floor(sideRoom))
        place.compact = roomTall < full || width < wide
        const h = place.compact ? TIP_COMPACT_HEIGHT : full
        const top = Math.max(clearTop, Math.min(rect.top, window.innerHeight - TIP_EDGE - h))
        place.sideStyle = { top: Math.round(top - rect.top), width }
        // Right beside its note the card lies over the next ones, so it takes no
        // pointer: the pointer walking on still reaches them.
        place.ghost = true
        if (roomTall < h) place.maxHeight = Math.max(0, Math.floor(roomTall))
      } else {
        place.above = roomAbove > roomBelow
        place.compact = true
        const room = place.above ? roomAbove : roomBelow
        if (room < TIP_COMPACT_HEIGHT) place.maxHeight = Math.max(0, Math.floor(room))
      }
    }
    setTip({ label, pinned, pointer: byPointer, ...place, pos: tipPlacement(place, rect, end) })
  }
  // The hold ends TIP_HOLD_MS after the pointer last got nearer the card: the note
  // the pointer is over takes the hover, or, over no note, the card goes.
  const expireHold = () => {
    const { held, pending, inside } = holdRef.current
    clearHold()
    if (pending?.el.isConnected) {
      openTip(pending.label, pending.el, false, true)
    } else if (held && inside !== held) {
      setTip((cur) => (cur?.label === held && !cur.pinned ? null : cur))
    }
  }
  const armHold = () => {
    const h = holdRef.current
    clearTimeout(h.timer)
    h.timer = setTimeout(expireHold, TIP_HOLD_MS)
  }
  const startHold = (label) => {
    holdRef.current.held = label
    holdRef.current.pending = null
    armHold()
  }
  // Whether a pointer event is on its way to a note's card: inside the card's box,
  // or nearer to it than the pointer was at its last move.
  const nearer = (label, e) => {
    const prev = holdRef.current.last
    const d = distToTip(label, e.clientX, e.clientY)
    return d === 0 || (!!prev && d < distToTip(label, prev.x, prev.y) - 0.5)
  }
  useEffect(() => {
    const h = holdRef.current
    const onMove = (e) => {
      if (e.pointerType === 'touch') return
      const prev = h.last
      h.last = { x: e.clientX, y: e.clientY }
      if (h.held && prev && distToTip(h.held, e.clientX, e.clientY) < distToTip(h.held, prev.x, prev.y) - 0.5) armHold()
    }
    document.addEventListener('pointermove', onMove)
    return () => {
      document.removeEventListener('pointermove', onMove)
      clearTimeout(h.timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // A hover card is fixed to the window, so a scroll (the notes list, or the page)
  // would leave it behind its note. It follows the note while that is still in
  // the list's visible rect, and closes when it is not.
  const hoverLabel = tip && !tip.pinned ? tip.label : null
  const hoverPointer = !!tip?.pointer
  useEffect(() => {
    if (!hoverLabel) return undefined
    let raf = 0
    const onScroll = (e) => {
      if (e.target?.closest?.('.tt-tip')) return
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const wrap = noteWrap(hoverLabel)
        const list = wrap?.parentElement
        if (!wrap || !list) { setTip(null); return }
        const r = wrap.getBoundingClientRect()
        const v = list.getBoundingClientRect()
        if (r.bottom <= v.top + 4 || r.top >= v.bottom - 4) setTip(null)
        else openTip(hoverLabel, wrap, false, hoverPointer)
      })
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('scroll', onScroll, { capture: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoverLabel, hoverPointer])
  const ghostHeld = tip?.ghost && tip.pointer && !tip.pinned
  useEffect(() => {
    if (!ghostHeld) return undefined
    // The card it was opened for, not whichever is open by the time the move lands.
    const label = tip.label
    const onMove = (e) => { if (!pointerHolds(e, label)) setTip((cur) => (cur?.label === label && !cur.pinned ? null : cur)) }
    document.addEventListener('pointermove', onMove)
    return () => document.removeEventListener('pointermove', onMove)
  }, [ghostHeld, tip?.label])
  const closeTip = (label) => {
    if (holdRef.current.held === label) clearHold()
    setTip((cur) => (cur && cur.label === label && !cur.pinned ? null : cur))
  }
  // A mouse click or a key press copies. A tap has no hover, so it pins the
  // detail inline under the note instead (a second tap on the same note closes
  // it); copying from there is the Copy button, so one tap never does both.
  const pressNote = (t, el) => {
    if (pointerTypeRef.current === 'touch') {
      if (tip?.label === t.label && tip.pinned) {
        setTip(null)
        return
      }
      openTip(t.label, el, true)
      // The card grows the note downward; bring it into view once it has drawn.
      requestAnimationFrame(() => el.scrollIntoView?.({ block: 'nearest' }))
      return
    }
    copyHex(t.hex)
  }
  // The pinned card's Close button: the card goes and focus returns to the note,
  // without that focus reopening the hover tooltip.
  const closePinned = (e) => {
    const noteBtn = e.currentTarget.closest('.tt-note-wrap')?.querySelector('.tt-note')
    setTip(null)
    if (noteBtn) {
      refocusRef.current = true
      noteBtn.focus()
      refocusRef.current = false
    }
  }

  const setSourceStep = (at) => setSources((prev) => prev.map((s) => (s.id === selected.id ? { ...s, at } : s)))
  // A step the new count does not have goes back to 500.
  const pickSteps = (n) => {
    setSteps(n)
    setSources((prev) => prev.map((s) => ({ ...s, at: sourceStep(n, s.at) })))
  }

  const addSource = () => {
    if (sources.length >= MAX_SOURCES) return
    const last = sources[sources.length - 1]?.hex || '#2563EB'
    const [L, C, H] = hexToOklchRaw(last)
    const next = mkSource(oklchToHex(L, C, (H + 47) % 360))
    setSources([...sources, next])
    setSelectedId(next.id)
  }
  const removeSource = (id) => {
    if (sources.length <= 1) return
    const next = sources.filter((s) => s.id !== id)
    setSources(next)
    if (selectedId === id) setSelectedId(next[0].id)
  }

  const importPalette = () => {
    const seen = new Set()
    const cols = (design?.palette?.colors || [])
      .map(normaliseHex)
      .filter((c) => c && !seen.has(c) && seen.add(c))
      .slice(0, MAX_SOURCES)
    if (!cols.length) { toast?.('No palette to import yet. Build one in the Palette tool first.', 'error'); return }
    const next = cols.map(mkSource)
    setSources(next)
    setSelectedId(next[0].id)
    toast?.(`Imported ${cols.length} colour${cols.length > 1 ? 's' : ''} from your palette`)
  }

  const copyHex = (hex) => {
    onCopy?.(hex)
    setCopiedHex(hex)
    setTimeout(() => setCopiedHex((h) => (h === hex ? '' : h)), 1000)
  }

  // The Copy or save menu. Copying is free; keeping the tints in a project and taking
  // a file away both need an account, asked for through the shared gates.
  const copyCss = () => { onCopy?.(allCss) }
  const downloadCss = () => {
    const stem = `tint-${selected.hex.replace('#', '').toLowerCase()}${multi ? `-plus-${sources.length - 1}` : ''}`
    return gatedDownload(new Blob([`${allCss}\n`], { type: 'text/css' }), fileName(design?.name, stem, 'css'), 'download these tints')
  }
  const askToSave = async () => {
    if (!canSaveProjects) {
      const user = await requireLogin('save these tints', { free: true, signup: true })
      if (!user) return
    }
    setSaveOpen(true)
  }
  // Pressed before the account has loaded, Save waits for the answer: someone signed in is not asked to sign up.
  const startSave = () => {
    if (!canSaveProjects && authLoading) setSaveWaiting(true)
    else askToSave()
  }
  useEffect(() => {
    if (!saveWaiting) return undefined
    const go = () => { setSaveWaiting(false); askToSave() }
    if (!authLoading) { go(); return undefined }
    const t = setTimeout(go, ACCOUNT_WAIT_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveWaiting, authLoading])
  // The selected source's ramp AS DRAWN (its steps, curve, hue and chroma) is
  // saved, so the project keeps exactly what is on screen and copied. Where it
  // goes depends on whose colour it is (see tintSavePatch).
  const saveTints = (name) => {
    const { kind, patch } = tintSavePatch(design, { hex: selected.hex, scale: scale.steps.map((t) => t.hex), curve, tune: { spacing, lightness, saturation }, hasPalette: ownColours, ownTints: ownTintsRef.current })
    saveProject(name, { patch })
    ownTintsRef.current = patch.tints
    setSaveOpen(false)
    sayProjectKept(toast, {
      first: `Saved to ${name}. ${selected.hex} is its first colour, with these tints.`,
      own: `Saved to ${name}. Tints included.`,
      kept: `Saved to ${name}. Tints of ${selected.hex} kept; the palette is unchanged.`,
    }[kind])
  }
  // Signed out, the two rows that need an account say so before they are pressed.
  const accountHint = canSaveProjects ? undefined : 'Free account'
  const exportItems = [
    { id: 'copy-css', label: 'Copy CSS', icon: 'copy', onSelect: copyCss },
    { id: 'save', label: 'Save to project', icon: 'bookmark-simple', hint: accountHint, onSelect: startSave },
    { id: 'download', label: 'Download', icon: 'download-simple', hint: accountHint, onSelect: downloadCss },
    // `mark` is the step the page opens
    { id: 'tints-page', label: 'Download tints page', icon: 'swatches', onSelect: () => setPngSheet({ design: tintPageDesign(design, selected.hex, scale.steps.map((t) => t.hex), selected.hex), projectName: exportProjectName({ projects, design }) }) },
  ]

  const lightnessLabel = lightness === 0 ? '0' : `${lightness > 0 ? '+' : '\u2212'}${Math.abs(lightness)}`
  const trackChroma = Math.min(0.12, scale.chroma)
  const lightnessTrack = `linear-gradient(90deg,${oklchToHex(0.3, trackChroma, scale.hue)},${oklchToHex(0.93, trackChroma, scale.hue)})`
  const saturationTrack = `linear-gradient(90deg,${oklchToHex(0.62, 0, scale.hue)},${oklchToHex(0.62, Math.max(0.04, scale.chroma * 1.5), scale.hue)})`

  const chartEl = (
          <div className="tt-chart">
            <span className="tl-sec-label" id="tt-chart-label">Lightness per step</span>
            <div className="tt-bars" role="img" aria-labelledby="tt-chart-label" aria-describedby="tt-chart-desc">
              {scale.steps.map((t) => (
                <span key={t.label} className="tt-bar-slot">
                  <span className={t.label === at ? 'tt-bar tt-bar--yours' : 'tt-bar'} ref={barRef(t.hex, `${Math.round(t.L * 100)}%`)} />
                </span>
              ))}
            </div>
            <span id="tt-chart-desc" className="sr-only">
              {scale.steps.map((t) => `${t.label} ${Math.round(t.L * 100)}%`).join(', ')}
              . Your colour: {at}
            </span>
          </div>
  )
  const notesEl = (
        <div className="tt-notes" role="group" aria-labelledby="tt-notes-label">
          <div className="tt-notes-head">
            <span className="tl-sec-label" id="tt-notes-label">Contrast notes</span>
            <span className="tt-notes-hint">
              <span className="tt-hint-fine">Hover a tint for its contrast. Click to copy.</span>
              <span className="tt-hint-coarse">Tap a tint to see its contrast</span>
            </span>
          </div>
          <div className="tt-notes-list" ref={listRef}>
            {scale.steps.map((t) => {
              const open = tip?.label === t.label
              const pinned = open && tip.pinned
              const tipId = `tt-tip-${t.label}`
              const best = bestPole(t.hex)
              return (
                <div
                  key={t.label}
                  data-tip-for={t.label}
                  className={pinned ? 'tt-note-wrap tt-note-wrap--pinned' : 'tt-note-wrap'}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'touch' || tip?.pinned) return
                    const h = holdRef.current
                    h.inside = t.label
                    // Heading for another note's far or click-through card: this note waits.
                    if (h.held && h.held !== t.label && nearer(h.held, e)) {
                      h.pending = { label: t.label, el: e.currentTarget }
                      return
                    }
                    openTip(t.label, e.currentTarget, false, true)
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === 'touch') return
                    const h = holdRef.current
                    if (h.inside === t.label) h.inside = null
                    if (h.pending?.label === t.label) h.pending = null
                    // A far or click-through card holds the hover while the pointer is in its box or heading for it.
                    if (open && tip.pointer && (tip.ghost || tip.far) && (pointerHolds(e, t.label) || nearer(t.label, e))) {
                      startHold(t.label)
                      return
                    }
                    closeTip(t.label)
                  }}
                  onFocus={(e) => {
                    // A tap focuses the button too, but opens the detail on its click; only a keyboard focus opens it here.
                    if (refocusRef.current || !e.target.matches(':focus-visible')) return
                    if (!tip?.pinned || tip.label !== t.label) openTip(t.label, e.currentTarget)
                  }}
                  onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) closeTip(t.label) }}
                >
                  <button
                    type="button"
                    className="tt-note"
                    onPointerDown={(e) => { pointerTypeRef.current = e.pointerType; pointerDownRef.current = true }}
                    onPointerCancel={() => { pointerDownRef.current = false }}
                    onKeyDown={() => { pointerTypeRef.current = 'keyboard'; pointerDownRef.current = false }}
                    onClick={(e) => {
                      // A click with no press before it (a screen reader's virtual click) is not a tap, whatever pointer last touched a note.
                      if (!pointerDownRef.current || e.detail === 0) pointerTypeRef.current = 'mouse'
                      pointerDownRef.current = false
                      pressNote(t, e.currentTarget.parentElement)
                    }}
                    aria-label={`Copy ${t.label} ${t.hex}`}
                    aria-describedby={tipId}
                  >
                    <span className="tt-note-sw" ref={cellRef(t.hex)} aria-hidden="true" />
                    <span className="tt-note-step">{t.label}</span>
                    <span className="tt-note-hex">{copiedHex === t.hex ? 'Copied' : t.hex}</span>
                    <span className="tt-note-best" data-grade={best.grade} aria-hidden="true">{best.word}</span>
                  </button>
                  <ContrastTip id={tipId} step={t} open={open} above={open && !pinned && tip.above} maxHeight={open && !pinned ? tip.maxHeight : undefined} compact={open && !pinned && tip.compact} side={open && !pinned ? tip.side : undefined} pos={open && !pinned ? tip.pos : undefined} ghost={open && !pinned ? tip.ghost : undefined} inline={pinned} host={tipHost} />
                  {pinned && (
                    <div className="tt-tip-actions">
                      <button type="button" className="tt-tip-copy" onClick={() => copyHex(t.hex)}>
                        {copiedHex === t.hex ? 'Copied' : `Copy ${t.hex}`}
                      </button>
                      <button type="button" className="tt-tip-close" onClick={closePinned}>Close</button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
  )
  const panelEl = (
        <ToolPanel label="Tint controls" className="tt-panel">
          {/* The step sits in the section's heading row, so it costs the panel no height. */}
          <ToolSection
            label={multi ? 'Sources' : 'Source'}
            aside={(
              <MenuSelect
                className="tt-yours-select"
                ariaLabel="Your colour"
                triggerLabel={`Your colour: ${at}`}
                value={at}
                options={scale.steps.map((t) => ({ value: t.label, label: t.label }))}
                onChange={setSourceStep}
              />
            )}
          >
            <div className="tt-srcs" role="radiogroup" aria-label="Select the scale to show">
              {sources.map((s, i) => {
                const on = s.id === selected.id
                const valid = normaliseHex(s.input) != null
                return (
                  <div key={s.id} className={on ? 'tt-src is-on' : 'tt-src'}>
                    <ColorPickerPop
                      portal
                      beside
                      value={s.hex}
                      onChange={(hex) => setSourceHex(s.id, hex.toUpperCase())}
                      ariaLabel={`Pick base colour ${i + 1}`}
                      triggerClassName="tt-picker"
                    />
                    <input
                      type="text"
                      className={valid ? 'tt-hex-input' : 'tt-hex-input tt-hex-input--bad'}
                      value={s.input}
                      maxLength={7}
                      onChange={(e) => setSourceInput(s.id, e.target.value)}
                      onFocus={() => setSelectedId(s.id)}
                      onBlur={() => blurSource(s.id)}
                      spellCheck="false"
                      autoComplete="off"
                      aria-invalid={!valid}
                      aria-label={`Base colour ${i + 1} hex`}
                    />
                    {multi && (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        className="tt-iconbtn tt-src-pick"
                        onClick={() => setSelectedId(s.id)}
                        aria-label={`Show scale ${i + 1}`}
                        title={`Show scale ${i + 1}`}
                      >
                        <span className="tt-dot" aria-hidden="true" />
                      </button>
                    )}
                    <button type="button" className="tt-iconbtn" onClick={() => onCopy?.(cssFor(i))} aria-label={`Copy scale ${i + 1} as CSS`} title="Copy this scale as CSS variables">
                      <ToolIcon name="copy" size={13} />
                    </button>
                    {multi && (
                      <button type="button" className="tt-iconbtn" onClick={() => removeSource(s.id)} aria-label={`Remove base colour ${i + 1}`} title="Remove this source">
                        <ToolIcon name="x" size={12} />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            <span className="sr-only" role="status">{`Your colour: ${at}`}</span>
            {cramped && (
              <p className="tt-spacing-note">
                {cramped === 'light'
                  ? 'Too light for every step to differ. Put your colour on a lighter step.'
                  : 'Too dark for every step to differ. Put your colour on a darker step.'}
              </p>
            )}
            {sources.some(s => normaliseHex(s.input) == null) && (
              <p className="tt-hex-msg" role="alert">Enter a hex colour, such as #3366FF or 36F.</p>
            )}
            {sources.length < MAX_SOURCES && (
              <ToolButton variant="dashed" icon="plus" iconSize={13} className="tt-add" onClick={addSource}>Add a colour</ToolButton>
            )}
            {/* Importing replaces the sources, so it sits with them. */}
            <ToolButton icon="swatches" iconSize={13} className="tt-import" onClick={importPalette} title="Replace the sources with your palette's colours">Import from palette</ToolButton>
          </ToolSection>

          <ToolSection label="Lightness and saturation" className="tt-ls">
            <ToolSlider
              wide
              label="Lightness"
              min={-LIGHTNESS_RANGE}
              max={LIGHTNESS_RANGE}
              step={1}
              value={lightness}
              onChange={setLightness}
              display={lightnessLabel}
              track={lightnessTrack}
              defaultValue={0}
              ariaLabel="Lightness"
              ariaValueText={lightness === 0 ? 'Unchanged' : `${Math.abs(lightness)} ${lightness > 0 ? 'lighter' : 'darker'}`}
            />
            <ToolSlider
              wide
              label="Saturation"
              min={0}
              max={SATURATION_MAX}
              step={1}
              value={saturation}
              onChange={setSaturation}
              display={`${saturation}%`}
              track={saturationTrack}
              defaultValue={100}
              ariaLabel="Saturation"
              ariaValueText={`${saturation} percent of the source colour`}
            />
          </ToolSection>

          <ToolSection label="Steps" className="tt-shape">
            <ToolPills
              label="Steps"
              options={[9, 11, 13].map((n) => ({ value: n, label: `${n} steps` }))}
              value={steps}
              onChange={pickSteps}
            />
            <span className="tl-sec-label" id="tt-curve-label">Curve</span>
            <ToolPills
              labelledBy="tt-curve-label"
              className="tt-curve"
              options={CURVES.map((c, i) => ({
                value: i,
                label: (
                  <>
                    <svg className="tt-curve-ic" viewBox="0 0 20 16" width="18" height="14" aria-hidden="true" focusable="false">
                      <path d={CURVE_ICONS[i]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {c}
                  </>
                ),
              }))}
              value={curve}
              onChange={setCurve}
            />
            <span className="tl-sec-label" id="tt-spacing-label">Spacing</span>
            <ToolPills
              labelledBy="tt-spacing-label"
              describedBy="tt-spacing-desc"
              options={SPACINGS}
              value={spacing}
              onChange={setSpacing}
            />
            <span id="tt-spacing-desc" className="tt-spacing-note">
              {spacing === 'linear' ? 'Linear: even steps of light on each side of your colour.' : 'Perceived: steps look even on each side of your colour.'}
            </span>
          </ToolSection>
        </ToolPanel>
  )
  const flag = tintFlag(scale.steps, steps, previewTheme === 'dark')
  const sheetPill = phone && (
    <button ref={sheetBtn} type="button" className="tt-sheet-pill" aria-haspopup="dialog" aria-expanded={sheetOpen} onClick={() => setSheetOpen(!sheetOpen)}>
      <ToolIcon name="sliders-horizontal" size={18} /><span className="tt-sheet-label">Controls</span>
    </button>
  )

  const pickView = (v) => { setSwapped(true); setView(v) }
  const viewPills = (onPick) => <ToolPills label="View" className="tt-view" options={VIEWS} value={view} onChange={onPick} />

  return (
    <ToolLayout
      className="tt"
      title="Tint"
      titleId="tt-title"
      items={[{
        id: 'tt-view',
        render: () => viewPills(pickView),
        menu: (close) => viewPills((v) => { pickView(v); close() }),
        priority: 10,
      }]}
      primary={sheetPill ? <>{sheetPill}<ExportMenu items={exportItems} busy={saveWaiting ? 'Checking your account…' : undefined} /></> : <ExportMenu items={exportItems} busy={saveWaiting ? 'Checking your account…' : undefined} />}
    >
      {saveOpen && (
        <SaveToProjectDialog
          title="Save tints to a project"
          summary={`The project keeps the ${steps}-step ramp of ${selected.hex}${multi ? ` (scale ${selIndex + 1} of ${sources.length})` : ''}.`}
          defaultName={`Tint ${selected.hex}`}
          onSave={saveTints}
          onClose={() => setSaveOpen(false)}
        />
      )}
      {pngSheet && <KitPageSheet tool="tints" design={pngSheet.design} projectName={pngSheet.projectName} onClose={() => setPngSheet(null)} />}
      <ToolGrid>
        <ToolMain>
          <div className="tt-stage" ref={stageRef} data-view={view} data-swapped={swapped ? 'true' : undefined}>
            {view === 'preview' ? (
              <PreviewStage
                inline
                layout={phone ? 'phone' : 'tabs'}
                scenes={TINT_SCENES}
                sceneId="page"
                sceneName="Page"
                onScene={noop}
                theme={previewTheme}
                siteTheme={siteTheme === 'dark' ? 'dark' : 'light'}
                onTheme={setSceneTheme}
                checkLabel="Show steps"
                check={showSteps}
                onCheckChange={setShowSteps}
                flag={flag}
                fill
                viewport={phone ? TINT_VIEWPORT.phone : tabletPage || TINT_VIEWPORT.wide}
                panes={[{
                  key: 'page',
                  node: (
                    <TintPreview
                      ramp={scale.steps}
                      count={steps}
                      source={selIndex + 1}
                      sourceCount={sources.length}
                      sourceHex={selected.hex}
                      dark={previewTheme === 'dark'}
                      showSteps={showSteps}
                    />
                  ),
                }]}
              />
            ) : (
              <div className="tt-cols" data-steps={steps} role="group" aria-label={`${multi ? `Scale ${selIndex + 1}, ` : ''}${steps} steps`}>
                {scale.steps.map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    className="tt-cell"
                    ref={cellRef(t.hex)}
                    onClick={() => copyHex(t.hex)}
                    title={`${t.label} · ${t.hex}`}
                    aria-label={`Copy ${t.label} swatch ${t.hex}${t.label === at ? ', your colour' : ''}`}
                    data-yours={t.label === at ? 'true' : undefined}
                  >
                    {t.label === at && <span className="tt-cell-yours" aria-hidden="true">Yours</span>}
                    <span className="tt-cell-step">{t.label}</span>
                    <span className="tt-cell-l" aria-hidden="true">L {Math.round(t.L * 100)}%</span>
                  </button>
                ))}
              </div>
            )}
          </div>
{!phone && chartEl}
        </ToolMain>

{!phone && notesEl}
{!phone && panelEl}
        <div ref={setTipHost} className="tt-tips" />
      </ToolGrid>
      {phone && sheetOpen && (
        <div ref={sheetRef} className="tt-sheet" role="dialog" aria-modal="true" aria-label="Tint controls" tabIndex={-1}
          onFocus={(e) => { const f = isEditingField(e.target); setInField(f); if (e.target !== escTarget.current) setEscArmed(false); escTarget.current = f ? e.target : null }}
          onBlur={() => setInField(false)}
          onInput={() => setEscArmed(false)}
          onKeyDown={(e) => { if (e.key === 'Escape' && isEditingField(e.target)) setEscArmed(true) }}>
          <button type="button" className="tt-sheet-x" aria-label="Close controls" onClick={closeSheet}><ToolIcon name="x" size={20} /></button>
          {/* The ramp being changed, so no change is made blind while the sheet covers the page. */}
          <div className="tt-sheet-ramp" aria-hidden="true">
            {scale.steps.map((t) => <span key={t.label} ref={cellRef(t.hex)} data-yours={t.label === at ? 'true' : undefined} />)}
          </div>
          <div className="tt-sheet-body">
            {panelEl}
            {chartEl}
            {notesEl}
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
