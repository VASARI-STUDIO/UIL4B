import { Suspense, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { backDestination } from '../utils/navOrigin'
import { useExport } from '../contexts/ExportContext'
import SnapSlider from '../components/SnapSlider'
// `lazy` in this file is lazyRoute, not React's: if the dialog's file failed to
// download, it waits for the recovery reload instead of crashing the page.
import { lazyRoute as lazy } from '../utils/lazyRoute'
import { previousBoard } from '../utils/paletteUndo'
import ColorPickerPop from '../components/ColorPickerPop'
import {
  ToolLayout, ToolBack, ToolButton, ToolSelect, ToolSlider, ToolIcon, ToolCode, ToolPills, SlidePills,
} from '../components/tool/ToolLayout'
import {
  adjustTrackGradientsFromStops, adjustTrackStops, applyAdjust,
  autoTonalFromSeed, contrastRatio, generateHarmony, hctToHex,
  hexToHct, hexToHsl, hslToHex, mixHex, simCvd, textColorForBg,
} from '../utils/colors'
import { HISTORY_WINDOW, mulberry32, randomSeed, rollPalette } from '../utils/paletteRoll'
// The Tint Generator's own ramp (one function, so the swatch tints and the
// generator cannot drift): the strip is five of its steps, the popover all 11.
import { swatchStripHexes, tintRampForHex } from '../utils/tintRamp'
import { colourFormats } from '../utils/colourFormats'
import { freeVariationIds, paletteVariations, scorePalette } from '../utils/paletteVariations'
// Column titles + the community-submit dice name share one vocabulary — see
// utils/paletteNames.js for why `colorName` is deterministic and
// `randomPaletteName` deliberately is not.
import { colorName, randomPaletteName } from '../utils/paletteNames'
import { isOnLink } from '../utils/elementSignature'
import { roleLabel } from '../utils/paletteRoles'
import { paletteCss } from '../utils/palettePreviewRoles'
import { barRef, colRef } from '../utils/paletteBoard'
import { VISION_HUES, VISION_MODES, VISION_NOTE, visionAnnouncement, visionMode } from '../utils/visionModes'
import { BRAND_ROWS, LIBRARY_PALETTE_ROWS } from '../data/paletteLibrary'
import { LIBRARY_TOTALS } from '../data/libraryTotals'
import { numberWord } from '../config/planFacts'
import { LIBRARY_RULES } from '../utils/libraryRules'
import { useProLibrary } from '../hooks/useProLibrary'
import ProLibraryStatus from '../components/library/ProLibraryStatus'
import { IcoSearchSm, ProBlock, RovingRows, RowSkeletons, SwatchRow, YourPaletteRow } from '../components/palette/SwatchRows'
// The preview dialog: the scene list and the role legend. Its own chunk, loaded
// when Preview is first pointed at or opened (previewLoader.js).
import { DEFAULT_SCENE, PREVIEW_SCENES, openingScene } from '../data/palettePreviewScenes'
import { loadPreviewDialog } from '../components/palette/previewLoader'
import HarmonyWheel from '../components/palette/HarmonyWheel'
import { splitLockedLibrary, GALLERY_TIER_LIMITS } from '../utils/lockedPreview'
import { useProject } from '../contexts/ProjectContext'
import { useSaveOver } from '../contexts/SaveOverContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { useProModal } from '../contexts/ProModalContext'
import { useLoginPrompt } from '../contexts/LoginPromptContext'
import { useAuth } from '../contexts/AuthContext'
import KitPageSheet from '../components/export/KitPageSheet'
import { exportProjectName } from '../utils/projectFileName'
import { useTheme } from '../contexts/ThemeContext'
import { getOwnerHandle, PUBLIC_OWNER_ID } from '../utils/constants'
import UIKitGuide from '../components/UIKitGuide'
import { isGuideActive } from '../utils/brandKitGuide'
import { FIRST_PALETTE_NAME, coachDismissed, coachRequested, dismissCoach, COACH_KEY } from '../utils/paletteCoach'
import { onAccountApplied } from '../utils/accountEvents'
import { stashPendingSave, clearPendingSave, takePendingSave } from '../utils/pendingSave'
import { appendCommunitySubmission } from '../utils/communitySubmissions'
import { buildQueueRecord } from '../utils/communityQueue'
import { loadCommunityQueue } from '../utils/loadCommunityQueue'
import { isPostLimit } from '../utils/communityLimits'
import { COMMUNITY_SUBMIT_REASONS, consumeSubmitIntent, hasSubmitIntent, resetSubmitIntent, setSubmitIntent } from '../utils/submitIntent'
import { boardDraftAge, consumeBoardDraft, readBoardDraft, resetGradientDraft, resetTintDraft, setGradientDraft, setTintDraft } from '../utils/colorHandoff'
// The adjust lens contract — see utils/paletteAdjust.js for why the base
// colours and the slider values are persisted separately.
import useModalDialog from '../hooks/useModalDialog'
import scrollCue from '../utils/scrollCue'
import useToolSheet from '../hooks/useToolSheet'
import useMediaQuery from '../hooks/useMediaQuery'
import Menu from '../components/menu/Menu'
import ChunkBoundary from '../components/home/ChunkBoundary'
import SaveShareMenu from '../components/tool/SaveShareMenu'
import SaveColourDialog from '../components/palette/SaveColourDialog'
import NearestMatchPanel from '../components/palette/NearestMatchPanel'
import { useBackOnPhone } from '../hooks/useCloseOnBack'
import FromImageDialog from '../components/palette/FromImageDialog'
import useBackClosesDialog from '../hooks/useBackClosesDialog'
import { useCloseOnBack } from '../hooks/useCloseOnBack'
// The measured collapse for the action rail — the rule, the measurements that
// found the band nobody had reported, and why one band is exempt.
import { normaliseHex, persistedPalette, readSavedPalette, ZERO_ADJUST } from '../utils/paletteAdjust'
import { columnPair, handoffUrl, readingPair } from '../utils/contrastHandoff'
// What a fresh board and a Reset open on, plus the ?c= > hand-off > saved >
// random precedence — kept pure so the free-settings default and “a shared link
// beats the random draw” can be tested exhaustively without a DOM.
import { colorsFromSearch, defaultPaletteBoard, DEFAULT_SYSTEM, initialPaletteBoard, isDefaultSettings } from '../utils/paletteDefaults'
// Image → palette: the clustering, ranking and sampling live in a pure module.
import { appendPicks, averageHex, clusterImage, colourShares, isCutShort, MIN_VISIBLE_SHARE, MOOD_OPTIONS, moodArg, nextCandidate, pickPalette, placePicks, rankClusters, sampleRadius, visibleShare } from '../utils/imagePalette'

// The preview dialog, as its own chunk. The Preview button warms it on hover and
// focus, so a click usually finds it already loaded.
const PalettePreviewDialog = lazy(() => loadPreviewDialog())
// Nothing a person opens with a click or tap goes behind Suspense: React reveals
// a newly suspended boundary up to about 300 ms late even when the chunk is
// cached, and focus (and a Space press) stays on the trigger meanwhile. So the
// menus and dialogs opened by a press are static imports. Only what nobody
// clicks open stays lazy: the first-visit coach, fetched when the browser is
// idle so it is cached before it shows (an offline first open would otherwise
// fail), and the preview dialog above, which is warmed on hover and focus.
const PaletteCoach = lazy(() => import('../components/PaletteCoach'))
if (typeof window !== 'undefined') {
  const prefetch = () => { import('../components/PaletteCoach').catch(() => {}) }
  if ('requestIdleCallback' in window) window.requestIdleCallback(prefetch, { timeout: 4000 }); else setTimeout(prefetch, 3000)
}
const warm = () => { loadPreviewDialog().catch(() => {}) }
const warmPreview = { onPointerEnter: warm, onFocus: warm }

// Explore's tabs, in order. It opens on the first.
const EXPLORE_TABS = [
  { id: 'variations', label: 'Suggested' },
  { id: 'community', label: 'Palettes' },
  { id: 'brands', label: 'Brands' },
]

// Pointer-opened menus must not leave a keyboard reveal latched on Escape.
function returnMenuFocus(el, pointer) {
  if (!el) return
  if (!pointer) { el.focus({ preventScroll: true }); return }
  let supported = false
  el.focus({ preventScroll: true, get focusVisible() { supported = true; return false } })
  if (!supported || el.matches(':focus-visible')) el.blur()
}
// A brand's tick in Explore shares `importedGalleryId` with the community palettes, so its id is prefixed.
const brandTickId = (b) => `brand:${b.id}`
// True from 1024px up, where Explore docks beside the board.
function useWideDock() {
  const Q = '(min-width: 1024px)'
  const get = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(Q).matches
  const [wide, setWide] = useState(get)
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const mq = window.matchMedia(Q)
    const on = () => setWide(mq.matches)
    on()
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return wide
}
// The phone layout's breakpoint (the same one ToolLayout's overflow uses).
const PHONE_QUERY = '(max-width: 767px)'
function usePhone() {
  const get = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(PHONE_QUERY).matches
  const [phone, setPhone] = useState(get)
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const mq = window.matchMedia(PHONE_QUERY)
    const on = () => setPhone(mq.matches)
    on()
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return phone
}

// Palette CSS on a phone: the toolbar overflow's bottom sheet (the .tl-sheet
// classes in tool-layout.css), holding the CSS and its copy button. The scrim
// and Escape close it; useModalDialog traps focus and returns it to the button
// that opened the sheet.
function PaletteCssSheet({ css, onCopy, onClose }) {
  const ref = useToolSheet(true, onClose)
  useCloseOnBack(true, onClose)
  return createPortal(
    <div className="tl-sheet-layer">
      <div className="tl-sheet-scrim" aria-hidden="true" onClick={onClose} />
      <div className="tl-sheet" role="dialog" aria-modal="true" aria-label="Palette CSS" tabIndex={-1} ref={ref}>
        <span className="tl-sheet-grab" aria-hidden="true" />
        <div className="tl-sheet-head">
          <span className="tl-sheet-title">Palette CSS</span>
          <button type="button" className="tl-sheet-x" onClick={onClose} aria-label="Close">
            <ToolIcon name="x" size={16} />
          </button>
        </div>
        <ToolCode tone="page" label="Palette CSS variables">{css}</ToolCode>
        <ToolButton variant="accent" icon="copy" className="plb-sheet-copy" onClick={onCopy}>Copy CSS</ToolButton>
      </div>
    </div>,
    document.body,
  )
}

// The stylesheet families this surface needs, split out of the one
// render-blocking global sheet (see src/styles/deferred/). They ride this
// route's own lazy chunk, so they arrive with it and never with the homepage.
import '../styles/deferred/account.css'
import { lastInputWasPointer } from '../utils/inputModality'
import '../styles/deferred/colour.css'
import '../styles/deferred/tool-shell.css'
// This page's OWN sheet, and it must stay LAST. The `plb` family's base rules
// live in global.css and in the shared deferred/colour.css, neither of which
// this route may edit. Importing last means this sheet loads after both and
// wins at equal specificity — which is also what lets it re-point the
// `--accent-strong` and `--brand` aliases for the whole page in one place.
import '../styles/pages/palette-builder.css'
import '../styles/pages/palette-new.css'
import BoardToolbar from '../components/palette/board/BoardToolbar'
import BoardColumns from '../components/palette/board/BoardColumns'
import BoardDock from '../components/palette/board/BoardDock'
import BoardMenu from '../components/palette/board/BoardMenu'
import { SystemWheel, VisionStrip3 } from '../components/palette/board/MenuLeads'
import BoardIcon from '../components/palette/board/BoardIcon'
import { requestFeedbackDialog } from '../utils/errorReport'
import { shownRatio } from '../utils/shownRatio'

// Palette Builder — the standalone /create/palette workbench. A full-bleed
// board so the columns are the page, not a panel floating in chrome: a
// toolbar (seed + harmony + brands/variations/preview + vision + randomise +
// save/share), full-height colour columns with per-column tools (drag-reorder,
// HCT edit, tints, right-click menu), and a bottom global-adjust bar. Runs on
// the exact same colour engine as the merged Colour Studio (utils/colors.js),
// so palettes built here match the studio's output.

const DEFAULT_SEED = '#4338E0'
const ROLES = ['PRIMARY', 'SECONDARY', 'ACCENT', 'SUBTLE', 'DEEP']
const PRO_MAX = 8   // free ceiling on TOTAL columns — free palettes can hold up to 8
const HARD_MAX = 10 // absolute ceiling so the board never becomes slivers
const IMG_MAX_MB = 25 // uploaded-image size cap for the image picker; the picker downsizes whatever it takes

// Harmony options for the Colour System dropdown. `free` mirrors the studio's
// CSYS_HARMS split, plus the tonal Auto system which is always free.
const HARMONIES = [
  { id: 'auto', label: 'Auto', free: true, desc: 'Your colour, a near hue, light to dark.' },
  { id: 'monochromatic', label: 'Monochromatic', free: true, desc: 'One hue in lighter and darker shades.' },
  { id: 'analogous', label: 'Analogous', free: false, desc: 'Neighbouring hues, calm and cohesive.' },
  { id: 'complement', label: 'Complementary', free: false, desc: 'Opposite hues, for maximum contrast.' },
  { id: 'triadic', label: 'Triadic', free: false, desc: 'Three evenly spaced hues, balanced.' },
  { id: 'split', label: 'Split', free: false, desc: 'Your hue plus the two beside its opposite.' },
  { id: 'tetradic', label: 'Tetradic', free: false, desc: 'Four hues at 90°, rich variety.' },
  { id: 'custom', label: 'Custom', free: false, desc: 'Your hue, one 60° on, and its opposite.' },
]

// The colour systems a free user is allowed to run through the generator. Any
// other system (paid harmonies, a brand's 'custom' system) collapses to 'auto'
// the moment a free user edits from it — otherwise it becomes a backdoor into
// the paid harmony engine.
const FREE_SYSTEMS = ['auto', 'monochromatic']

// Shown in the shortcut hints: the Command key on Apple platforms, Ctrl elsewhere.
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '')

// The shortcuts list (the ? key, or Extra tools > Keyboard shortcuts). `mod` is the modifier key's name.
const shortcutRows = (mod) => [
  ['Space', 'New palette (when no menu or text field is open)'],
  [`${mod}+Z`, 'Undo'],
  [`${mod}+Shift+Z or Ctrl+Y`, 'Redo'],
  ['Left, Right', 'Adjust slider by 1'],
  ['Shift+Left, Shift+Right', 'Adjust slider by 10'],
  ['Page Up, Page Down', 'Adjust slider by a tenth of its range'],
  ['Home, End', 'Slider to its minimum, maximum'],
  ['Backspace, Delete or 0', 'Reset the focused slider to 0'],
  ['?', 'This list'],
]

// Global adjust lens — identical field spec to the studio ({h,s,b,temp}).
// snapRadius is absolute (track units): the hue track is ±180 so the default
// 6%-of-range radius (±21°) swallowed everything near a snap — the "hue feels
// buggy" report. Tight radii keep snaps magnetic without eating the range.
// Zero is the value every one of these sliders is measured against — it is
// "this palette, unlensed", and it is the point a user hunts for after an
// experiment. So it carries a WIDE centre detent while the intermediate marks
// stay light (see snapPoints in utils/sliderKeys.js for the per-point radius).
// One shared radius could only make all three equally sticky, which is how
// finding zero came to need pixel precision.
//
// Hue spans ±50 rather than ±180: past about a fifth of the wheel the board
// stops being a variation of the colour the user chose and becomes a different
// palette, which is what the Randomise button is for. ADJUST_TRACK_RANGES.h in
// utils/colors.js MUST match — the track is a picture of this slider.
const ADJUST_FIELDS = [
  { key: 'h', label: 'Hue', min: -50, max: 50, unit: '°', snaps: [{ value: -25, radius: 6 }, { value: 0, radius: 8 }, { value: 25, radius: 6 }] },
  { key: 's', label: 'Saturation', min: -100, max: 100, unit: '%', snaps: [{ value: -50, radius: 6 }, { value: 0, radius: 12 }, { value: 50, radius: 6 }] },
  { key: 'b', label: 'Lightness', min: -100, max: 100, unit: '%', snaps: [{ value: -50, radius: 6 }, { value: 0, radius: 12 }, { value: 50, radius: 6 }] },
  { key: 'temp', label: 'Temperature', ends: ['Cool', 'Warm'], min: -100, max: 100, unit: '', snaps: [{ value: -50, radius: 6 }, { value: 0, radius: 12 }, { value: 50, radius: 6 }] },
]

// The design's slider tracks (D:2171-2174), shown until the live tracks
// (what each slider would do to THIS palette) have been computed.
const ADJUST_TRACKS = {
  h: 'linear-gradient(90deg,#3FAFA0,#4B7BFF,#A483C5)',
  s: 'linear-gradient(90deg,#4A4E57,#4B7BFF)',
  b: 'linear-gradient(90deg,#14224A,#7D9FFF,#FAFAF8)',
  temp: 'linear-gradient(90deg,#3FAFA0,#8E93A0,#E8845F)',
}

const HANDLE_KEY = 'vs-community-handle'            // the user's chosen social name

// `vs-palette-session-seed` used to pin the first random seed to sessionStorage
// so a reload came back to the same board. MEASURED before removing it: it is
// read exactly once, on the first visit a device ever makes. The mount effect
// below writes the drawn board straight into ProjectContext, so from the second
// visit onward `readSavedPalette` wins the precedence and the seed is never
// consulted again — in a fresh tab, with sessionStorage empty, the key was not
// even written. Everything it was there to protect is protected better by the
// saved project, which survives a real restart and carries the whole board
// rather than one hex. So the guarantee it made is kept; the key is retired.

// Palette history (toolbar History menu): a rolling local log of the boards the
// user has worked through, so an accidental randomise is never destructive.
const HISTORY_KEY = 'vs-palette-history'
const HISTORY_MAX = 30
function loadHistory() {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    return Array.isArray(raw) ? raw.filter(h => h && Array.isArray(h.colors) && h.colors.length >= 2).slice(0, HISTORY_MAX) : []
  } catch { return [] }
}
function paletteSignature(snapshot) {
  return JSON.stringify({
    colors: snapshot.colors || [],
    seed: snapshot.seed || snapshot.colors?.[0] || DEFAULT_SEED,
    harmony: snapshot.harmony || DEFAULT_SYSTEM,
    locked: snapshot.locked || [],
    adjust: snapshot.adjust || ZERO_ADJUST,
    vision: snapshot.vision || 'normal',
    showContrast: Boolean(snapshot.showContrast),
    importedGalleryId: snapshot.importedGalleryId || null,
  })
}
// Compact relative time for the history rows — "Just now", "5m ago", "2h ago".
function timeAgo(ts) {
  const s = Math.round((Date.now() - ts) / 1000)
  if (s < 45) return 'Just now'
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`
  if (s < 86400) return `${Math.round(s / 3600)}h ago`
  return `${Math.round(s / 86400)}d ago`
}

// ── Community handle: profanity filter that also catches evasion (item 22) ───
// Normalise before matching so leetspeak (sh1t), separators (f_u_c_k) and
// repeated-char padding (shiiit) all collapse to the same stem we test against
// the blocklist. Numbers/underscores stay legal in the handle itself.
function normaliseForFilter(raw) {
  return String(raw).toLowerCase()
    .replace(/[!|1]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[4@]/g, 'a')
    .replace(/0/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/7/g, 't')
    .replace(/[^a-z]/g, '')     // drop separators, remaining digits, symbols
    .replace(/(.)\1+/g, '$1')   // collapse repeated-char padding
}

const HANDLE_BLOCK = [
  'fuck', 'shit', 'cunt', 'bitch', 'asshole', 'nigger', 'nigga', 'faggot', 'fag',
  'retard', 'rape', 'slut', 'whore', 'dick', 'cock', 'pussy', 'bastard', 'wanker',
  'twat', 'bollocks', 'spic', 'chink', 'kike', 'tranny', 'nazi', 'porn', 'anal', 'cum',
]

// Returns a human message if the handle is invalid/blocked, else null.
function handleProblem(raw) {
  const h = String(raw).trim()
  if (h.length < 3) return 'Handle must be at least 3 characters.'
  if (h.length > 20) return 'Handle must be 20 characters or fewer.'
  if (!/^[a-zA-Z0-9_]+$/.test(h)) return 'Use only letters, numbers and underscores.'
  const norm = normaliseForFilter(h)
  if (HANDLE_BLOCK.some(w => norm.includes(w))) return 'Please choose a different handle.'
  return null
}

// Perceptual interpolation between two colours along the shortest hue arc in
// HCT, at ratio t (0 = a, 1 = b) — what the click-between-columns insert(s)
// produce. HSL mix if the solver throws. Shared by the single midpoint insert
// and the "insert N between" batch menu so there is one interpolation path.
function stepColor(a, b, t) {
  try {
    const [h1, c1, t1] = hexToHct(a)
    const [h2, c2, t2] = hexToHct(b)
    const d = ((h2 - h1 + 540) % 360) - 180
    const hex = hctToHex((((h1 + d * t) % 360) + 360) % 360, c1 + (c2 - c1) * t, t1 + (t2 - t1) * t)
    return normaliseHex(hex) || a
  } catch {
    return normaliseHex(mixHex(a, b, t)) || a
  }
}

// Perceptual midpoint of two colours — the plain (single-insert) case of stepColor.
function midColor(a, b) {
  return stepColor(a, b, 0.5)
}

// Shared palettes arrive as /create/palette?c=4338E0,7C6CF0,… — parse or null.
// The parsing itself lives in utils/paletteDefaults so the rule that a shared
// link outranks the random draw is enumerable in a unit test; this wrapper only
// owns where the search string comes from.
function colorsFromQuery() {
  try {
    return colorsFromSearch(window.location.search, HARD_MAX)
  } catch {
    return null
  }
}

// Browser canvases have a maximum dimension (4096 is the smallest limit still
// in the wild). The source canvas below is capped there: everything the LOUPE
// shows and everything a marker reports is read from it, so it has to hold real
// pixels, not an approximation of them.
const IMG_SOURCE_MAX = 4096
// The extraction reads a smaller copy. imagePalette caps the pixel count it
// reads; this keeps the copy itself cheap to make and to scan.
const IMG_ANALYSIS_MAX = 384
// Candidates ranked at load; "+" walks down this list.
const IMG_CANDIDATES = 12
const IMG_FORMATS = 'JPG, PNG, WebP or GIF'
// Most markers the dialog holds, whatever the board's own ceiling is.
const IMG_POINT_MAX = 8
const IMG_HEIC = /\.(heic|heif)$/i
const NO_COLOURS = 'This image has no visible colours. Try another.'

// Decode with createImageBitmap, which decodes off the main thread and needs no
// object URL, and fall back to an <img> for what it will not take (an SVG, or a
// browser without it). `release` frees whatever the decode held.
async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file)
      return { image: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close?.() }
    } catch { /* fall through to the <img> path */ }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => resolve({ image: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) })
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')) }
    img.src = url
  })
}

// From image is off the toolbar for launch and comes back with its redesign. The
// dialog and its code stay; this one switch brings the button and the paste back.
const FROM_IMAGE_LIVE = false

// "From image" — two canvases, deliberately.
//
//   `data`   a small ImageData (IMG_ANALYSIS_MAX on its long side). It feeds the
//            automatic extraction and the share measure, and nothing else.
//   `source` the image at (near) its own resolution. EVERY value a marker
//            reports and every pixel the loupe draws comes from here.
//
// A marker's colour has to come from the pixels it stands on, not from a
// thumbnail of them: at 320px a 4000px-wide photo is one pixel in twelve, so the
// loupe would draw one region and the readout would name another.
async function loadImageData(file, maxSize = IMG_ANALYSIS_MAX) {
  if (await isCutShort(file)) throw new Error('decode')
  const decoded = await decodeImage(file)
  try {
    const { image, width, height } = decoded
    if (!(width > 0 && height > 0)) throw new Error('decode')
    const draw = (from, fromW, fromH, w, h) => {
      const c = document.createElement('canvas')
      c.width = w; c.height = h
      // Read frequently: the drag handler takes a sample per pointermove.
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(from, 0, 0, fromW, fromH, 0, 0, w, h)
      return c
    }
    const fit = (cap) => {
      const scale = Math.min(1, cap / Math.max(width, height))
      return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))]
    }
    const [fw, fh] = fit(IMG_SOURCE_MAX)
    const source = draw(image, width, height, fw, fh)
    const [sw, sh] = fit(maxSize)
    // Reuse the source canvas when the image is already small.
    const small = (fw === sw && fh === sh) ? source : draw(source, fw, fh, sw, sh)
    return {
      data: small.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, sw, sh),
      source,
      url: URL.createObjectURL(file),
      // The natural dimensions, not the capped canvas's: the preview stage is
      // sized from this ratio, and rounding would tilt every marker.
      aspect: width / height,
    }
  } finally {
    decoded.release()
  }
}

// Which SOURCE pixel does a normalised (0–1) point land on? One function, used
// by the sampler and by the loupe, so the value under the crosshair and the
// value on the swatch can never come from two different roundings.
function sourcePixel(canvas, nx, ny) {
  const px = Math.min(canvas.width - 1, Math.max(0, Math.floor(nx * canvas.width)))
  const py = Math.min(canvas.height - 1, Math.max(0, Math.floor(ny * canvas.height)))
  return { px, py }
}

// Colour under a normalised (0–1) point, read at SOURCE resolution as the mean
// of the neighbourhood `sampleRadius` reaches (transparent pixels left out), so
// grain and anti-aliasing do not decide the colour. The reach is counted in the
// image's own pixels and shrinks with the image: an 8×8 icon is read at one
// pixel, a photo at 5×5. Used while dragging or nudging a picker point, and for
// the loupe's readout. Null where nothing opaque is in reach.
function sampleSourcePixel(canvas, nx, ny) {
  if (!canvas) return null
  const { px, py } = sourcePixel(canvas, nx, ny)
  const radius = sampleRadius(canvas.width, canvas.height)
  const x0 = Math.max(0, px - radius)
  const y0 = Math.max(0, py - radius)
  const w = Math.min(canvas.width - 1, px + radius) - x0 + 1
  const h = Math.min(canvas.height - 1, py + radius) - y0 + 1
  try {
    const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(x0, y0, w, h).data
    return averageHex(d, w, h, px - x0, py - y0, radius)
  } catch { return null }
}

// Resolves once the browser has painted twice, so what was just set on screen
// (a photo, a "Finding colours…" line) is seen before a long job blocks the
// thread. The timer is for a hidden tab, which never paints.
const nextPaint = () => new Promise((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(resolve))
  setTimeout(resolve, 250)
})

// WCAG level for a raw ratio (AAA ≥7, AA ≥4.5, AA18 large-text ≥3, else LOW).
function wcagLevel(ratio) {
  return ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA18' : 'LOW'
}

// Contrast of a swatch against WHITE ink and against BLACK ink — the two
// results the contrast view shows side by side, so you can see at a glance
// whether a colour carries light text, dark text, or both.
function contrastPair(hex) {
  const rate = (ink) => { const ratio = contrastRatio(hex, ink); return { level: wcagLevel(ratio), ratio } }
  return { light: rate('#FFFFFF'), dark: rate('#000000') }
}

// `colRef` / `barRef` moved to utils/paletteBoard.js — the homepage workbench's
// Palette mode now renders a real `.plb-board` with these same classes, and two
// private copies of the property contract is how two boards drift apart.
// Measure the full menu, including its border, even when it is scroll-capped.
function placeContextMenu(el, { x, y, triggerTop }) {
  const visibleRect = (selector) => {
    const node = document.querySelector(selector)
    if (!node || !node.getClientRects().length || getComputedStyle(node).visibility === 'hidden') return null
    return node.getBoundingClientRect()
  }
  const margin = 8
  const top = Math.max(0, visibleRect('.pnav')?.bottom ?? 0) + margin
  const bottom = Math.min(window.innerHeight, visibleRect('.pnav-tabs')?.top ?? window.innerHeight) - margin
  const available = Math.max(0, bottom - top)
  const rect = el.getBoundingClientRect()
  const fullHeight = el.scrollHeight + rect.height - el.clientHeight
  const height = Math.min(fullHeight, available)
  const phone = window.innerWidth < 768
  // Retain the desktop coordinates unless the measured menu crosses a boundary.
  let left = phone ? x : Math.min(x, window.innerWidth - 220)
  let menuTop = phone ? y : Math.min(y, window.innerHeight - 330)
  const above = (triggerTop ?? y) - margin
  if ((phone || menuTop < top || menuTop + height > bottom) && above - top > bottom - y) {
    menuTop = above - height
  }
  left = Math.max(margin, Math.min(left, window.innerWidth - rect.width - margin))
  menuTop = Math.max(top, Math.min(menuTop, bottom - height))
  el.style.setProperty('--plb-mx', `${left}px`)
  el.style.setProperty('--plb-my', `${menuTop}px`)
  el.style.setProperty('--plb-menu-max-height', `${available}px`)
}
// ── Tiny mono icons (stroke = currentColor, so they inherit the column ink) ──
function Ico({ size = 15, children }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}
const IcoLock = ({ open, size }) => (
  <Ico size={size}>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    {open ? <path d="M8 11V7a4 4 0 0 1 7.6-1.7" /> : <path d="M8 11V7a4 4 0 0 1 8 0v4" />}
  </Ico>
)
const IcoSwap = () => (
  <Ico><path d="M8 3 4 7l4 4" /><path d="M4 7h16" /><path d="m16 21 4-4-4-4" /><path d="M20 17H4" /></Ico>
)
const IcoArrowLeft = () => <Ico><path d="m15 18-6-6 6-6" /></Ico>
const IcoArrowRight = () => <Ico><path d="m9 18 6-6-6-6" /></Ico>
const IcoCopy = () => (
  <Ico><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></Ico>
)
const IcoX = () => <Ico><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Ico>
const IcoShuffle = () => (
  <Ico size={13}><path d="M16 3h5v5" /><path d="M4 20 21 3" /><path d="M21 16v5h-5" /><path d="m15 15 6 6" /><path d="m4 4 5 5" /></Ico>
)
const IcoChevron = () => <Ico size={12}><path d="m6 9 6 6 6-6" /></Ico>
const IcoPlus = ({ size }) => <Ico size={size}><path d="M12 5v14" /><path d="M5 12h14" /></Ico>
const IcoEye = () => (
  <Ico size={13}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></Ico>
)
const IcoGrip = () => (
  <Ico><circle cx="9" cy="5" r="1" /><circle cx="15" cy="5" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="9" cy="19" r="1" /><circle cx="15" cy="19" r="1" /></Ico>
)
const IcoMore = () => (
  <Ico><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></Ico>
)
const IcoContrast = () => (
  <Ico size={13}><circle cx="12" cy="12" r="9" /><path d="M12 3v18" /><path d="M12 7a5 5 0 0 1 0 10" /></Ico>
)
const IcoCheck = ({ size = 13 }) => (
  <Ico size={size}><path d="m20 6-11 11-5-5" /></Ico>
)
const IcoDownload = () => (
  <Ico size={13}><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></Ico>
)
const IcoUsers = () => (
  <Ico size={13}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9" /><path d="M16 3.1a4 4 0 0 1 0 7.8" /></Ico>
)
const IcoDice = () => (
  <Ico size={14}><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="8.5" cy="8.5" r="1.1" /><circle cx="15.5" cy="8.5" r="1.1" /><circle cx="12" cy="12" r="1.1" /><circle cx="8.5" cy="15.5" r="1.1" /><circle cx="15.5" cy="15.5" r="1.1" /></Ico>
)
const IcoHistory = () => (
  <Ico size={13}><path d="M3 12a9 9 0 1 0 2.8-6.5" /><path d="M3 4v5h5" /><path d="M12 8v4l3 2" /></Ico>
)
// Undo — the arrowhead MUST land on the end of the shaft. The previous glyph
// pointed at y=12 while its shaft ended at y=10, so the head rendered detached
// and sitting low. Lucide's `undo-2` geometry, unmodified: head at (4,9), shaft
// leaving the same point.
const IcoUndo = () => (
  <Ico size={13}><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" /></Ico>
)
const IcoReset = () => (
  <Ico size={13}><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></Ico>
)
// Gradient — a swatch with two parallel diagonal bands (the ramp), matching the
// stroke weight and 13px optical size of the other toolbar glyphs.
const IcoGradient = () => (
  <Ico size={13}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 15 15 3" /><path d="M9 21 21 9" /></Ico>
)
// Sparkle-and-wand glyph for the "Explore" gallery button. Fill-based (not the
// stroke-based <Ico>), so it's a standalone inline SVG at the same 13px size.
const IcoExplore = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 56 56" fill="currentColor" aria-hidden="true">
    <path d="M21.871 15.566c.281 0 .422-.164.469-.421c.797-3.75.75-3.891 4.664-4.688c.281-.047.445-.21.445-.469c0-.281-.164-.445-.445-.492c-3.914-.797-3.867-.937-4.664-4.664c-.047-.258-.188-.445-.469-.445s-.422.187-.492.445c-.774 3.727-.727 3.867-4.664 4.664c-.258.047-.445.211-.445.492c0 .258.187.422.445.469c3.937.797 3.89.938 4.664 4.688c.07.257.21.421.492.421m19.36 8.274c.328 0 .515-.211.562-.516c.82-4.453.844-4.734 5.554-5.555c.305-.046.54-.257.54-.585c0-.329-.235-.516-.54-.586c-4.71-.797-4.734-1.078-5.554-5.532c-.047-.304-.234-.539-.562-.539s-.54.235-.586.54c-.797 4.453-.82 4.734-5.532 5.53c-.328.071-.539.258-.539.587s.211.539.54.585c4.71.82 4.734 1.102 5.53 5.555c.047.305.258.516.587.516M9.027 30.566c.329 0 .516-.234.563-.539c.82-4.453.844-4.734 5.555-5.53c.304-.071.539-.259.539-.587s-.235-.539-.54-.586c-4.71-.82-4.734-1.101-5.554-5.555c-.047-.304-.235-.515-.563-.515s-.539.21-.585.515c-.82 4.454-.82 4.735-5.532 5.555c-.328.047-.539.258-.539.586s.211.516.54.586c4.71.797 4.71 1.078 5.53 5.531c.047.305.258.54.586.54m40.008 20.04c1.008 1.007 2.695 1.007 3.61 0c.984-1.032.984-2.626 0-3.61l-22.266-22.36c-.984-.984-2.672-.984-3.61 0c-.984 1.032-.96 2.65 0 3.634ZM35.418 34.504l-6.867-6.89c-.422-.423-.54-.868-.14-1.29c.398-.375.843-.281 1.288.164l6.89 6.89ZM20.16 50.98c.422 0 .727-.305.774-.75c.773-6.258 1.078-6.422 7.43-7.454c.515-.093.82-.328.82-.797c0-.445-.305-.726-.727-.796c-6.398-1.22-6.75-1.196-7.523-7.453c-.047-.446-.352-.75-.774-.75c-.445 0-.75.304-.797.726c-.82 6.352-1.054 6.563-7.523 7.477c-.422.047-.727.351-.727.797c0 .445.305.703.727.796c6.469 1.242 6.68 1.242 7.523 7.5a.774.774 0 0 0 .797.703" />
  </svg>
)
// Harmony-wheel glyph for the Colour System button (Image 2 "system" graphic).
const IcoSystem = ({ size = 13 }) => (
  <Ico size={size}><circle cx="12" cy="12" r="3" /><circle cx="12" cy="4" r="1.5" /><circle cx="19" cy="8.5" r="1.5" /><circle cx="19" cy="15.5" r="1.5" /><circle cx="12" cy="20" r="1.5" /><circle cx="5" cy="15.5" r="1.5" /><circle cx="5" cy="8.5" r="1.5" /></Ico>
)
// An eye whose pupil is a dot in the hue that mode loses (a hollow ring for no
// colour, the text colour for normal). The outline follows currentColor. Each
// size has its own geometry so the strokes land on whole pixels. The mild mode's
// pupil is a bigger open ring in the hue with only its left half filled, so it
// cannot be read as the green-blind dot (solid, smaller) at 16px, and it keeps the
// full hue's contrast in light and dark (a faded dot would not). `open` is the
// ring's centre-line radius and `lip` its stroke width.
const VISION_EYE = {
  20: { d: 'M1.75 10C3.6 6.4 6.6 4.5 10 4.5s6.4 1.9 8.25 5.5C16.4 13.6 13.4 15.5 10 15.5S3.6 13.6 1.75 10Z', stroke: 1.5, c: 10, dot: 3.25, ring: 2.75, open: 3.45, lip: 1.25 },
  16: { d: 'M1.5 8C2.95 5.15 4.95 3.6 8 3.6s5.05 1.55 6.5 4.4C13.05 10.85 11.05 12.4 8 12.4S2.95 10.85 1.5 8Z', stroke: 1.25, c: 8, dot: 2.6, ring: 2.2, open: 2.7, lip: 1 },
}
const VisionIcon = ({ mode, size = 20, className }) => {
  const g = VISION_EYE[size]
  const hue = VISION_HUES[mode] || 'currentColor'
  return (
    <svg className={className} width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none" stroke="currentColor" strokeWidth={g.stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path className="vis-eye" d={g.d} />
      {mode === 'achromatopsia' && <circle className="vis-ring" cx={g.c} cy={g.c} r={g.ring} />}
      {mode === 'deuteranomaly' && <>
        <circle className="vis-open" cx={g.c} cy={g.c} r={g.open} stroke={hue} strokeWidth={g.lip} />
        <path className="vis-dot" d={`M${g.c} ${g.c - g.open}A${g.open} ${g.open} 0 0 0 ${g.c} ${g.c + g.open}Z`} stroke="none" fill={hue} />
      </>}
      {mode !== 'achromatopsia' && mode !== 'deuteranomaly' && <circle className="vis-dot" cx={g.c} cy={g.c} r={g.dot} stroke="none" fill={hue} />}
    </svg>
  )
}

// The strip above the board while a colour-vision check is on: names the mode,
// says which half is which, and gives a way out. The icon and the text each have a
// phone form that CSS swaps in at 767px and below. It is not a live region: the
// page's sr-only message announces the change. If it goes while focus is inside
// it (Undo, the Reset shortcut), focus moves somewhere that stays.
//
// Where focus goes once the strip's button is gone: the Vision select if it is on
// the row, else the Extra tools button. Turn off uses this too.
const focusVisionFallback = () => {
  const bar = document.querySelector('[data-tool-toolbar]')
  const target = bar?.querySelector('[data-tl-item="vision"] .menu-select-trigger') || bar?.querySelector('.tl-more-btn')
  target?.focus({ preventScroll: true })
}
const VisionStrip = ({ mode, onTurnOff }) => {
  const ref = useRef(null)
  // A layout cleanup on unmount runs before React takes the node out, so focus is still readable.
  // The move waits a frame: the toolbar measures its row again in the same commit
  // (the mode name changed), and for a moment shows every item, so a target found now
  // can leave the row before paint. Focus that someone has already placed is left alone.
  useLayoutEffect(() => () => {
    if (!ref.current?.contains(document.activeElement)) return
    requestAnimationFrame(() => {
      const now = document.activeElement
      if (!now || now === document.body) focusVisionFallback()
    })
  }, [])
  const m = visionMode(mode)
  return (
    <div className="plb-vision" ref={ref}>
      <VisionIcon mode={mode} size={20} className="plb-vision-ico plb-vision-ico--lg" />
      <VisionIcon mode={mode} size={16} className="plb-vision-ico plb-vision-ico--sm" />
      <span className="plb-vision-text">
        <b className="plb-vision-name">
          <span className="plb-vision-long">{m.name}.</span>
          <span className="plb-vision-short">{m.short}.</span>
        </b>
        <span className="plb-vision-rest">
          <span className="plb-vision-long">Top half: your colour. Bottom half: how it looks.</span>
          <span className="plb-vision-short">Bottom half: how it looks.</span>
        </span>
      </span>
      <button type="button" className="tl-btn tl-btn--quiet plb-vision-off" aria-label="Turn off the colour vision check" onClick={onTurnOff}>Turn off</button>
    </div>
  )
}

// ── HctPicker — per-column Hue·Chroma·Tone editor (the M3 space the whole
// engine runs in), plus a hex field. It edits the colour it is given, which the
// caller makes the colour on screen (the adjust lens is baked in before it opens). ──
export function HctPicker({ hex, label, onChange, onClose }) {
  const [requested, setRequested] = useState(() => {
    try {
      const [h, c, t] = hexToHct(hex)
      if ([h, c, t].every(Number.isFinite)) return { h: Math.round(h), c: Math.round(c), t: Math.round(t) }
    } catch { /* HSL approximation below */ }
    const [h, s, l] = hexToHsl(hex)
    return { h: Math.round(h), c: Math.round(s * 0.6), t: Math.round(l) }
  })
  const [achieved, setAchieved] = useState(requested)
  const [draft, setDraft] = useState(hex)

  const emit = (request) => {
    const next = {
      h: ((request.h % 360) + 360) % 360,
      c: Math.max(0, Math.min(150, request.c)),
      t: Math.max(0, Math.min(100, request.t)),
    }
    let out
    try { out = hctToHex(next.h, next.c, next.t) }
    catch { out = hslToHex(next.h, Math.min(100, next.c), Math.min(95, Math.max(5, next.t))) }
    const norm = normaliseHex(out)
    if (norm) {
      let actual = next
      try {
        const [h, c, t] = hexToHct(norm)
        if ([h, c, t].every(Number.isFinite)) actual = { h: Math.round(h), c: Math.round(c), t: Math.round(t) }
      } catch { /* keep the clamped request */ }
      setRequested(next)
      setAchieved(actual)
      setDraft(norm)
      onChange(norm)
    }
  }
  const commitDraft = () => {
    const norm = normaliseHex(draft)
    if (!norm) { setDraft(hex); return }
    setDraft(norm)
    onChange(norm)
    try {
      const [h, c, t] = hexToHct(norm)
      if ([h, c, t].every(Number.isFinite)) {
        const actual = { h: Math.round(h), c: Math.round(c), t: Math.round(t) }
        setRequested(actual)
        setAchieved(actual)
      }
    } catch { /* keep slider state */ }
  }
  const limited = requested.c - achieved.c > 1.5 || Math.abs(requested.t - achieved.t) > 1.2
  // The hue snaps are the colour's own hue when the editor opened and its
  // complement, so a drag can return to where it started.
  const [homeHue] = useState(requested.h)

  return (
    <div className="plb-pop plb-picker" role="dialog" aria-label={`Edit ${label} colour`}>
      <div className="plb-pop-head">
        <span className="plb-pop-title">Edit colour</span>
        <span className="plb-help">
          <button type="button" className="plb-help-btn" aria-label="What is HCT?" aria-describedby="plb-hct-help">?</button>
          <span id="plb-hct-help" className="plb-help-tip" role="tooltip">
            Hue chooses the colour family, Chroma controls colourfulness, and Tone sets perceptual lightness from 0 (black) to 100 (white).
          </span>
        </span>
        <button type="button" className="plb-pop-x" aria-label="Close editor" onClick={onClose}><IcoX /></button>
      </div>
      {[
        { key: 'h', label: 'Hue', min: 0, max: 359, unit: '°', snaps: [homeHue, (homeHue + 180) % 360], snapRadius: 6 },
        { key: 'c', label: 'Chroma', min: 0, max: 150, unit: '', snaps: [50, 100] },
        { key: 't', label: 'Tone', min: 0, max: 100, unit: '', snaps: [50], snapRadius: 3 },
      ].map(f => (
        <div className="plb-picker-row" key={f.key}>
          <span className="plb-picker-label">{f.label}</span>
          <SnapSlider
            min={f.min}
            max={f.max}
            value={requested[f.key]}
            snaps={f.snaps}
            snapRadius={f.snapRadius}
            unit={f.unit}
            onChange={(v) => emit({ ...requested, [f.key]: Math.round(v) })}
            ariaLabel={`${f.label} of ${label}`}
          />
        </div>
      ))}
      <div className="plb-picker-evidence" aria-live="polite">
        {limited && <strong>This screen can&apos;t show that much chroma. Showing the closest colour.</strong>}
      </div>
      <div className="plb-picker-hexrow">
        <span className="plb-picker-chip" ref={barRef(hex)} aria-hidden="true" />
        <input
          type="text"
          className="plb-picker-hex"
          value={draft}
          spellCheck="false"
          autoComplete="off"
          aria-label={`Hex value of ${label}`}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitDraft() } }}
        />
      </div>
    </div>
  )
}

// Community submission surface name for the sign-in gate (utils/submitIntent).
const SUBMIT_SURFACE = 'palette'

// `onExport` is this tool's ONE declared export hook. This file has EIGHT copy
// affordances; only the CSS-variables export represents the whole palette, so
// only that one routes through the hook. Copying a single hex, a tint row or a
// share link stays on `onCopy` and is not an activation — see
// src/config/activationExports.js for why that decision lives in CreateTool.
const ShirtRail = lazy(() => import('../components/palette/board/ShirtRail'))

const sentence = (s) => s.charAt(0) + s.slice(1).toLowerCase()

export default function PaletteBuilder({ onCopy, onExport = onCopy, toast }) {
  const { design, setPalette, saveProject, saveColourToProject, projects, projectsLoading, projectCountPending, canSaveProjects, parkWorkingDesign, sayProjectKept } = useProject()
  const saveOver = useSaveOver()
  const { registerExport, clearExport } = useExport()
  const { isPro, planKnown, planError } = useSubscription()
  // Try, then catch: a Pro colour system or a colour past the free cap is applied to
  // the board, then the Pro catch opens over it. Closing it (Undo, Esc, Get Pro) puts
  // the board back as it was, so nothing unpaid is left behind. The catch is the app's
  // own Pro popup (above the routes, so it stays up while /plans loads); its onClose
  // runs the undo however it closes.
  const [catching, setCatching] = useState(false)
  const catchSnap = useRef(null)
  // The preview opens in the theme the site is showing.
  const { theme: siteTheme } = useTheme()
  const { openProModal: raiseProModal } = useProModal()
  const catchFrame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(catchFrame.current), [])
  // A frame later, so a menu the press came from has handed focus back first.
  const tryPro = useCallback((spec, restore) => {
    cancelAnimationFrame(catchFrame.current)
    catchFrame.current = requestAnimationFrame(() => raiseProModal({
      gate: spec.gate, title: spec.title, subtitle: spec.subtitle, visualRight: true, ...spec.modal, onClose: restore,
    }))
  }, [raiseProModal])
  // The gallery popup's two library tabs. The bundle holds the free brands and
  // the free curated palettes in full and a name-only stub for every Pro brand;
  // a Pro account's full set comes from the server (src/utils/proLibrary.js),
  // fetched when the popup opens and not before. The palettes library carries
  // the brands too (kind 'brand', id `brand-*`, with the colour system), so one
  // fetch feeds both tabs.
  const [galleryOpen, setGalleryOpen] = useState(false)
  const proLib = useProLibrary('palettes', { enabled: galleryOpen })
  const proReady = proLib.status === 'ready'
  const proPending = proLib.active && !proReady
  const brandRows = useMemo(() => (proReady
    ? proLib.items
      .filter((row) => row.kind === 'brand')
      .map((row) => ({ id: row.id.replace(/^brand-/, ''), name: row.name, free: row.pro !== true, system: row.system, colors: row.colors }))
    : BRAND_ROWS
  ), [proReady, proLib.items])
  // The brands panel, split before it is rendered rather than styled after it.
  // A locked brand is a stub with no colours, so it never reaches barRef and
  // never enters the DOM — see utils/lockedPreview.js. `unlocked` is only
  // satisfied once the server's full set has arrived, so it fails closed while
  // the entitlement or the fetch is still resolving.
  const { open: openBrands, locked: lockedBrands, remaining: lockedBrandCount } = useMemo(() => (
    splitLockedLibrary(brandRows, {
      unlocked: proReady,
      isOpen: LIBRARY_RULES.brands.isOpen,
      preview: LIBRARY_RULES.brands.preview,
    })
  ), [brandRows, proReady])
  // The Community tab: the curated palettes. Free accounts get the free set
  // (the same ten the Palette Library opens) and a line saying there is more.
  const communityRows = useMemo(() => (proReady
    ? proLib.items.filter((row) => row.kind === 'curated')
    : splitLockedLibrary(LIBRARY_PALETTE_ROWS, {
      unlocked: false,
      isOpen: LIBRARY_RULES.palettes.isOpen,
      preview: LIBRARY_RULES.palettes.preview,
      limit: GALLERY_TIER_LIMITS.free,
      tease: 0,
    }).open.filter((row) => row.kind === 'curated')
  ), [proReady, proLib.items])
  const communityLocked = Math.max(0, LIBRARY_TOTALS.curatedPalettes - communityRows.length)
  const { requireLogin } = useLoginPrompt()
  // Producing a FILE needs a free account; copying never does.
  const { user, loading: authLoading } = useAuth()
  // Stable primitive so the community-gate effect doesn't re-run on every
  // AuthContext render (it rebuilds the `user` object each time).
  const uid = user?.uid || null
  const ownerHandle = getOwnerHandle(user?.email)

  // A free user can only ever run a free system through the generator. Paid
  // harmonies and brand systems collapse to 'auto' for them, so editing from a
  // paid/brand state can't ride the paid engine (Pro users keep whatever's set).
  const resolveSystem = useCallback(
    (type) => (isPro || FREE_SYSTEMS.includes(type) ? type : 'auto'),
    [isPro]
  )


  const navigate = useNavigate()

  // Read the incoming state ONCE, on first mount — the board owns it from then
  // on. `queryColors` is a shared ?c= link (already-final colours, so it lands
  // with a clean lens); `handoff` is the homepage mini-builder's Continue, which
  // carries BOTH the swatches and the colour system the board must open on;
  // `saved` is the carried-in project, split back into its base colours and the
  // sliders that produced them.
  //
  // Order matters: an explicit ?c= URL is the strongest statement of intent, a
  // hand-off is the next (the visitor pressed Continue seconds ago), and the
  // saved project is the fallback. PEEKED during render and CONSUMED from a
  // mount effect below — see utils/handoffSlot.js for why that split exists.
  const [queryColors] = useState(colorsFromQuery)
  const [handoff] = useState(readBoardDraft)
  const [saved] = useState(() => readSavedPalette(design?.palette, HARD_MAX))
  // The precedence itself is in utils/paletteDefaults: ?c= beats a hand-off,
  // which beats the saved project, which beats a random draw. Nothing here may
  // draw over the first three — a link someone sent a colleague, a Continue
  // pressed seconds ago, and a board on this device are all real work.
  // `source` is what the persist effect below reads to tell an untouched draw
  // apart from a palette a person actually chose.
  const [initial] = useState(() => initialPaletteBoard({ queryColors, handoff, saved }))
  // Age of the hand-off that won, captured during the same render that read it
  // — after the mount effect consumes the slot there is nothing left to ask.
  const [handoffAge] = useState(boardDraftAge)
  // A shared link or a hand-off writes its palette over the working design a
  // moment after mount (the persist effect below). If that design holds unsaved
  // work it is put aside first. Going back drops the link's colours from the
  // address, so the board opens again on the restored design and not the link.
  useEffect(() => {
    if (initial.source !== 'query' && initial.source !== 'handoff') return
    parkWorkingDesign({
      message: 'Opened the shared palette. Your brand kit is in Your workspace.',
      label: 'Go back to it',
      onRestore: () => navigate({ pathname: window.location.pathname, search: '' }, { replace: true }),
    })
  // Mount-only: `initial` is a frozen first-render read.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    consumeBoardDraft()
    // One line, once per mount, saying WHY this board looks the way it does.
    // The bug report is intermittent and state-shaped, so the thing worth
    // shipping is not a guess about which branch misfired but a record that
    // names it the next time it happens. `handoff` in particular should only
    // ever be minutes-fresh; an age near the ttl in a report is the smoking gun
    // for a stager that leaked. Colours are deliberately NOT logged — the count
    // is what the report was about, and a console is not a place to put a
    // user's work.
    try {
      console.info('[palette] board source=%s cols=%d handoffAge=%s', initial.source, initial.colors.length, handoffAge ?? '—')
    } catch { /* a console that throws is not a reason to fail a mount */ }
  // Mount-only by design. `initial` and `handoffAge` are frozen first-render
  // reads held in useState, so naming them here would fire exactly once anyway
  // and would only imply this effect re-runs on values it cannot see change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Colours are the source of truth (positional: index 0–4 = the five ROLES,
  // beyond = ALTERNATIVE n). They stay the RAW base: the adjust lens never
  // writes back into them. Seed + harmony act as a generator over the unlocked
  // slots; a shared ?c= link or a carried-in project wins first paint.
  const [colors, setColors] = useState(initial.colors)
  const [seed, setSeed] = useState(initial.seed)
  const [seedInput, setSeedInput] = useState(seed)
  // A hand-off names the system explicitly and outranks the carried-in project,
  // because it describes what the visitor just did rather than what this device
  // last held. The id is validated against HARMONIES here — utils/colorHandoff
  // deliberately does not know this catalogue — so an unknown id falls through
  // to the existing behaviour instead of producing a board with no system.
  const [harmony, setHarmony] = useState(() => {
    if (handoff && HARMONIES.some(h => h.id === handoff.system)) return handoff.system
    // 'auto', not 'analogous' — P-004. Missed in the first pass: the default
    // moved in ProjectContext and ColorStudio but this fallback still handed a
    // new board a PAID system that then silently collapsed to Auto anyway.
    return HARMONIES.some(h => h.id === design?.palette?.harmony) ? design.palette.harmony : DEFAULT_SYSTEM
  })
  const [locked, setLocked] = useState(() => new Set(design?.palette?.locked || []))

  // The free tier is A FOOT IN THE DOOR.
  //
  // That settles what this collapse should feel like. A free user opening a
  // board saved on a paid system got Auto silently: the chip still read
  // "Analogous" while the board rendered something else, so the product looked
  // unreliable rather than paid. The principle is "make
  // every gate EXPLICIT rather than silent — the user should always know they
  // hit a paid edge, never merely find that something behaved oddly."
  //
  // For a foot-in-the-door tier that is not just honesty, it is the entire
  // mechanism: a silent downgrade teaches the user nothing, while a named one
  // shows them exactly what Pro buys at the moment they wanted it.
  const collapsedSystem = !isPro && !catching && !FREE_SYSTEMS.includes(harmony)
    ? HARMONIES.find(h => h.id === harmony)?.label || harmony
    : null
  // A shared link carries finished colours, so it opens with the sliders at zero
  // rather than re-applying whatever lens was last left on this device.
  const [adjust, setAdjust] = useState(initial.adjust)
  const [vision, setVision] = useState('normal')
  // A stored or restored value this build does not know is treated as normal: no
  // split board, no strip. The raw value is kept as it came.
  const activeVision = VISION_MODES.some((m) => m.id === vision) ? vision : 'normal'
  const [showContrast, setShowContrast] = useState(false)
  const [liveMsg, setLiveMsg] = useState('')
  // The last few rolls and their generator live for the session only; the
  // tonal shape of the latest roll is exposed on the board for inspection.
  const rollHistory = useRef([])
  const rollRng = useRef(null)
  const [rollTemplate, setRollTemplate] = useState('')

  // Toolbar popovers + board popovers (one open at a time, dismiss on
  // outside pointerdown or Escape — handled by the shared effect below).
  const [saveOpen, setSaveOpen] = useState(false)  // merged Save & share menu
  const [saveError, setSaveError] = useState('')   // the cap's refusal, held under the field — see doSave
  const [saveNameError, setSaveNameError] = useState('') // an empty name's refusal, held under the field
  const [saveNote, setSaveNote] = useState('') // a line under the name field (a save waiting for Save)
  const mountedRef = useRef(true)   // doSave waits on the sign-in popup; these say what became of the tool meanwhile
  const saveOpenRef = useRef(false)
  const liveBoardRef = useRef(null)               // the palette as the board shows it now, for a save
  const [pendingSave, setPendingSave] = useState(null) // a save waiting for the account to reach ProjectContext (see doSave)

  // From image: a free, no-login dialog (components/palette/FromImageDialog is
  // its view). The photo, its markers and every action live here because they
  // read and write the board.
  const [imgOpen, setImgOpen] = useState(false)
  const [imgSrc, setImgSrc] = useState('')      // object URL for the preview
  const [imgPoints, setImgPoints] = useState([]) // [{ x, y, hex, from }] normalised; `from` is the ranked candidate it came from, null once moved or tapped in
  const [imgError, setImgError] = useState('')
  const [imgErrorSeq, setImgErrorSeq] = useState(0) // bumps on every error so the dialog moves focus to it even when the text repeats
  // The uploaded image's own width/height ratio. The stage is sized to it so a
  // point's normalised (x, y) in the SOURCE lands on the same spot of the
  // DISPLAYED image — see the CSS note on .plb-imgstage.
  const [imgAspect, setImgAspect] = useState(16 / 10)
  const [imgMood, setImgMood] = useState('balanced')
  const [imgClusters, setImgClusters] = useState([]) // the photo's clusters; a mood re-ranks these without clustering again
  const [imgWant, setImgWant] = useState(5)          // how many colours a fresh pick offers; follows the markers once they are edited
  const [imgFew, setImgFew] = useState(0)            // when a pick found fewer colours than wanted, how many it found
  const [imgLoading, setImgLoading] = useState(false)
  const [imgMax, setImgMax] = useState(false)        // the last tap was refused for the marker cap
  const [imgSample, setImgSample] = useState(null)   // the sample photo on screen, for its credit line
  const [imgStatus, setImgStatus] = useState('')     // announced politely by the dialog
  const [imgEpoch, setImgEpoch] = useState(0)        // bumps on each extraction so the markers mount afresh and play their fade-in
  const [imgIntro, setImgIntro] = useState(false)    // true for the moment after an extraction
  const imgDataRef = useRef(null)               // small ImageData — extraction and share measure only
  const imgSourceRef = useRef(null)             // full-resolution canvas — every sample and the loupe
  const loadImageFileRef = useRef(null)         // latest loadImageFile, for the paste and drop listeners
  const imgDragIdx = useRef(null)               // point index being dragged
  const imgStageRef = useRef(null)              // the preview stage element
  const imgLoupeRef = useRef(null)              // the loupe <canvas>
  const imgLoadSeq = useRef(0)                  // the newest load; an older one that finishes late stands down
  const imgFocusFirst = useRef(false)           // after an extraction, move focus to marker 1
  const imgSilentFocus = useRef(false)          // that focus must not arm the loupe or announce
  const imgMoodRef = useRef('balanced')         // mood and count as the latest render saw them, for a load that outlives its render
  const imgWantRef = useRef(5)
  useLayoutEffect(() => {
    imgMoodRef.current = imgMood
    imgWantRef.current = imgWant
  })
  // The ranked candidate colours; "+" and Reset points draw from these. A mood re-ranks
  // the clusters already found, so this follows them both.
  const imgRanked = useMemo(() => rankClusters(imgClusters, { mood: moodArg(imgMood), limit: IMG_CANDIDATES }), [imgClusters, imgMood])
  const imgPhone = useMediaQuery('(max-width:599.98px)')
  // Which marker the loupe is following. Set by a drag, a click, a focus or an
  // arrow-key nudge, so the mouse and the keyboard drive one thing rather than
  // two. Null means no marker is being worked on and the loupe stays away.
  const [imgActive, setImgActive] = useState(null)
  // Variation persistence: `varBase` is the frozen palette snapshot the current
  // variation list is derived from, `panelApplied` what the user last applied from the Suggested tab.
  // Picking a variation preserves the base (via the skip guard) so reopening the
  // menu shows the same list with the active row ticked; any real edit to the
  // palette clears both so the list regenerates off the new colours.
  const [varBase, setVarBase] = useState(null)
  // The one thing on trial: { kind: 'variation' | 'explore', id, name, before, after, mine, compare }
  // while the board shows something applied from the Suggested, Palettes or Brands tab.
  // `compare` is what Your palette's Compare button lines up against the user's own.
  const [panelApplied, setPanelApplied] = useState(null)
  // ONE trial snapshot for both panels: the board as it was before the first apply
  // from either of them (colours, lens, seed, colour system, and its score). It is taken
  // on the first apply, cleared by pressing the applied row again or by any real
  // edit to the board, and KEPT when the user switches between Explore tabs
  // or between Explore's tabs, so going back always lands on the user's own palette.
  const [trialSnap, setTrialSnap] = useState(null)
  const skipVarInvalidate = useRef(false)
  // One info panel per board: a column's tints or its colour values. They share
  // one slot, so opening either closes the other and every existing
  // `setTintsIdx(null)` close also closes the values panel.
  const [colPanel, setColPanel] = useState(null)    // { kind: 'tints' | 'values' | 'match', i }
  const tintsIdx = colPanel?.kind === 'tints' ? colPanel.i : null
  const valuesIdx = colPanel?.kind === 'values' ? colPanel.i : null
  const matchIdx = colPanel?.kind === 'match' ? colPanel.i : null
  const setTintsIdx = useCallback((next) => setColPanel((cur) => {
    const v = typeof next === 'function' ? next(cur?.kind === 'tints' ? cur.i : null) : next
    return v == null ? null : { kind: 'tints', i: v }
  }), [])
  const setValuesIdx = useCallback((i) => setColPanel(i == null ? null : { kind: 'values', i }), [])
  // The panel's index means "that column of this palette", so anything that
  // swaps the palette or changes how many columns there are closes it; a stale
  // index would point past the end and leave an open panel nobody can see.
  const colPanelRef = useRef(null)
  const colPanelBackRef = useRef(null)
  useLayoutEffect(() => { colPanelRef.current = colPanel })
  useEffect(() => { setColPanel((cur) => (cur ? null : cur)) }, [colors.length])
  // Closing the panel hands focus back to the control that opened it: the
  // column's "..." button, or its tint strip. The panel's own close button
  // unmounts while it holds focus, which would otherwise drop focus to <body>.
  const panelOpenerRef = useRef('more')
  const panelReturnRef = useRef(null)
  const closeColPanel = useCallback(() => {
    const cur = colPanelRef.current
    if (cur) panelReturnRef.current = { i: cur.i, opener: panelOpenerRef.current }
    setColPanel(null)
  }, [])
  // On a phone Back closes the column's tints, values or nearest-match panel.
  useBackOnPhone(colPanel != null, closeColPanel, colPanelBackRef)
  useLayoutEffect(() => {
    const back = panelReturnRef.current
    if (!back) return
    panelReturnRef.current = null
    columnRefs.current[back.i]?.querySelector(back.opener === 'ramp' ? '.plb-ramp, [data-pal=ramp]' : '.plb-tool--more, [data-pal=more]')?.focus({ preventScroll: true })
  })
  const [pickerIdx, setPickerIdx] = useState(null) // column with the HCT editor open
  const columnRefs = useRef([])
  const removeFocusRef = useRef(null)
  useLayoutEffect(() => {
    if (removeFocusRef.current == null) return
    columnRefs.current[removeFocusRef.current]?.querySelector('.plb-tool--key, [data-pal=lock]')?.focus({ preventScroll: true })
    removeFocusRef.current = null
  }, [colors.length])
  // A choice in a swatch's "…" menu unmounts the focused item with the menu, so
  // focus goes back to a swatch's "…" once the change has rendered: the swatch
  // the action was for, wherever it ended up (Swap and Insert left move it), or
  // for Remove the swatch that took its place. `ctxReturnRef` holds that
  // swatch's index until the next commit.
  const ctxReturnRef = useRef(null)
  useLayoutEffect(() => {
    const at = ctxReturnRef.current
    if (at == null) return
    ctxReturnRef.current = null
    columnRefs.current[at]?.querySelector('.plb-tool--more, [data-pal=more]')?.focus({ preventScroll: true })
  })
  // Absolute coordinates remain relative to the size-contained column. Measure
  // in viewport space first so even the edge columns keep the whole panel visible.
  useLayoutEffect(() => {
    const column = columnRefs.current[pickerIdx ?? tintsIdx ?? valuesIdx ?? matchIdx]
    const panel = column?.querySelector(pickerIdx != null ? '.plb-picker' : '.plb-tintpop')
    if (!panel) return
    const place = (event) => {
      // Internal scrolling keeps the panel's height cap and scroll position.
      if (event?.type === 'scroll' && event.target instanceof Node && panel.contains(event.target)) return
      for (const name of ['--plb-pop-x', '--plb-pop-y', '--plb-pop-max-height']) panel.style.removeProperty(name)
      const margin = 8
      const visibleRect = (selector) => {
        const node = document.querySelector(selector)
        if (!node || !node.getClientRects().length || getComputedStyle(node).visibility === 'hidden') return null
        return node.getBoundingClientRect()
      }
      const bounds = column.getBoundingClientRect()
      const tools = column.querySelector('.plb-col-tools').getBoundingClientRect()
      const ramp = column.querySelector('.plb-ramp').getBoundingClientRect()
      const trigger = pickerIdx != null || (ramp.width === 0 && ramp.height === 0) ? tools : ramp
      const top = Math.max(0, visibleRect('.pnav')?.bottom ?? 0) + margin
      // The panel ends above whatever bar stands under the colours: the phone's tab bar and Save bar, or a wider screen's Adjust sliders.
      const bars = ['.pnav-tabs', '.plb .tl-dock', window.innerWidth >= 768 && '.plb-adjust'].filter(Boolean).map((bar) => visibleRect(bar)?.top ?? window.innerHeight).filter((y) => y - top > 240)
      const bottom = Math.min(window.innerHeight, ...bars) - margin
      const available = Math.max(0, bottom - top)
      panel.style.setProperty('--plb-pop-max-height', `${available}px`)
      const rect = panel.getBoundingClientRect()
      const anchorLeft = window.innerWidth < 768 ? bounds.left + 12 : tools.right - rect.width
      const left = Math.max(margin, Math.min(anchorLeft, window.innerWidth - rect.width - margin))
      const y = Math.max(top, Math.min(trigger.bottom + margin, bottom - rect.height))
      panel.style.setProperty('--plb-pop-x', `${left - bounds.left}px`)
      panel.style.setProperty('--plb-pop-y', `${y - bounds.top}px`)
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(panel)
    observer.observe(column)
    observer.observe(column.querySelector('.plb-col-tools'))
    for (const node of document.querySelectorAll('.pnav, .pnav-tabs')) observer.observe(node)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [pickerIdx, tintsIdx, valuesIdx, matchIdx, colors.length])
  const [ctxMenu, setCtxMenu] = useState(null)     // { kind: 'swatch' | 'gap', i, x, y } right-click menu
  const ctxMenuRef = useRef(null)
  const ctxTriggerRef = useRef(null)
  const moreHiddenAtPressRef = useRef(false) // a non-mouse press landed while the More button was still faded out
  useLayoutEffect(() => {
    const el = ctxMenuRef.current
    if (!ctxMenu || !el) return
    const updateScrollCue = () => {
      el.dataset.scrollMore = String(el.scrollHeight - el.clientHeight - el.scrollTop > 1)
    }
    const place = () => { placeContextMenu(el, ctxMenu); updateScrollCue() }
    el.scrollTop = 0
    place()
    // A key opens onto the first row; a pointer puts focus on the menu itself so
    // the arrow keys work without any row looking pressed.
    if (ctxMenu.keyboard) el.querySelector('button[role="menuitem"]')?.focus({ preventScroll: true })
    else if (ctxMenu.kind !== 'gap') el.focus({ preventScroll: true })
    el.addEventListener('scroll', updateScrollCue)
    const observer = new ResizeObserver(place)
    observer.observe(el)
    for (const node of document.querySelectorAll('.pnav, .pnav-tabs')) observer.observe(node)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', updateScrollCue)
      window.removeEventListener('resize', place)
    }
  }, [ctxMenu])
  const [swapIdx, setSwapIdx] = useState(null)     // column with the swap-direction popover open
  const [toolsIdx, setToolsIdx] = useState(null)   // column whose quick tools a tap has opened (touch)
  const phone = usePhone()
  const [cssSheetOpen, setCssSheetOpen] = useState(false) // Palette CSS bottom sheet (phone)
  const [pngSheet, setPngSheet] = useState(null) // the tool PNG sheet: { design, projectName } as the board was when it opened
  // The sheet belongs to the phone layout. Leaving it (rotating wider) closes
  // it, so rotating back does not bring it up unasked.
  useEffect(() => { if (!phone) setCssSheetOpen(false) }, [phone])
  // Stable, because useModalDialog re-focuses the dialog whenever onClose changes.
  const closeCssSheet = useCallback(() => setCssSheetOpen(false), [])
  // The Show CSS row that opened the sheet is gone by then (its menu closed), so
  // closing hands focus to the Save or share button, or to the More button when
  // the toolbar has folded that button away.
  const wasCssSheetOpen = useRef(false)
  useEffect(() => {
    if (cssSheetOpen) { wasCssSheetOpen.current = true; return }
    if (!wasCssSheetOpen.current) return
    wasCssSheetOpen.current = false
    const active = document.activeElement
    if (active && active !== document.body && document.contains(active)) return
    const target = [...document.querySelectorAll('.tl-toolbar .plb-save, .tl-toolbar .tl-more-btn')].find(el => el.getClientRects().length)
    target?.focus({ preventScroll: true })
  }, [cssSheetOpen])
  // Below 720px the Adjust bar shows one slider at a time; this is the field it shows.
  const [adjustField, setAdjustField] = useState(ADJUST_FIELDS[0].key)
  // The bar's height, published as --plb-adjust-h: on a phone the bar is pinned
  // and the board reserves this much room under the last swatch; at every width
  // toasts lift by it so they never sit over a slider (palette-builder.css).
  useLayoutEffect(() => {
    const bar = document.querySelector('.plb .plb-adjust')
    if (!bar) return undefined
    const root = document.documentElement
    const publish = () => root.style.setProperty('--plb-adjust-h', `${Math.ceil(bar.getBoundingClientRect().height)}px`)
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(bar)
    return () => { observer.disconnect(); root.style.removeProperty('--plb-adjust-h') }
  }, [])
  const adjustSlider = (f, id, className) => {
    const v = adjust[f.key]
    return (
      <ToolSlider
        key={id}
        id={id}
        className={`${className}${v !== 0 ? ' plb-adjust-field--edited' : ''}`}
        label={f.label}
        min={f.min}
        max={f.max}
        step={1}
        value={v}
        onChange={(nv) => setAdjust(prev => ({ ...prev, [f.key]: nv }))}
        snaps={f.snaps}
        defaultValue={0}
        rich
        ends={f.ends}
        unit={f.unit}
        resetLabel={`Reset ${f.label.toLowerCase()}`}
        title="Double-click, or press Backspace, to reset to 0. Shift+Arrow moves 10."
        // Degrees on Hue, a bare signed number on the others; the percentage is
        // spoken, not printed. The degree sign hangs past the value column's
        // right edge (.plb-deg), so every row's digits end on one line.
        display={f.unit === '°'
          ? <>{`${v > 0 ? '+' : ''}${v}`}<span className="plb-deg">°</span></>
          : `${v > 0 ? '+' : ''}${v}`}
        track={trackGradients?.[f.key] || ADJUST_TRACKS[f.key]}
        ariaLabel={`${f.label} adjustment`}
        ariaValueText={`${v > 0 ? '+' : ''}${v}${f.unit || ''}`}
      />
    )
  }
  const [preview, setPreview] = useState(null)     // { mode, scene, compare } dialog
  // The last preview viewed this visit: closing and reopening returns to it. Not saved, so a reload starts on the default.
  const [lastScene, setLastScene] = useState(DEFAULT_SCENE)
  const [saveName, setSaveName] = useState('')
  // ── The first-palette coach (components/PaletteCoach.jsx) ───────────────
  // Asked for by router state, once per arrival; not shown to someone who has
  // dismissed it (on any device: the flag syncs with the account) or who is
  // part-way through the brand-kit walkthrough, which has its own panel.
  const location = useLocation()
  const [coachAsked] = useState(() => coachRequested(location.state) && !isGuideActive())
  const [coachGone, setCoachGone] = useState(() => coachDismissed())
  const [coachBeat, setCoachBeat] = useState(0)
  // The Save menu opened from the coach's Save palette: its name is prefilled, and the field takes focus with the name selected.
  const [saveFromCoach, setSaveFromCoach] = useState(false)
  const coachOn = coachAsked && !coachGone
  // The account can bring a dismissal made on another device after this page mounted.
  useEffect(() => onAccountApplied([COACH_KEY], () => setCoachGone(coachDismissed())), [])
  // The save runs here, not in doSave: right after the sign-in resolves, doSave's
  // closure still holds the signed-out `saveProject`, which throws "Sign in to
  // save projects". This effect re-runs with the fresh one once the account has
  // reached ProjectContext.
  useEffect(() => {
    // Waits for the account's list: the cap counts the account's projects, not this device's.
    if (pendingSave == null || !canSaveProjects || projectCountPending) return
    setPendingSave(null)
    // The save is being attempted, so a remount has nothing left to reopen.
    clearPendingSave()
    try {
      // The working design takes the board after a short delay, so a save pressed
      // inside that delay would keep the board before the edit. The saved copy is
      // given the board as it is now.
      saveProject(pendingSave, liveBoardRef.current ? { patch: { palette: liveBoardRef.current } } : {})
      setSaveName(''); setSaveError(''); setSaveNameError(''); setSaveNote(''); setSaveOpen(false); setSaveFromCoach(false)
      if (coachOn) {
        // The coach's job is done: it closes for good, and the one next step is offered.
        dismissCoach()
        setCoachGone(true)
        sayProjectKept(toast, 'Saved to your projects.', 'success', { action: { label: 'Pair fonts with it', onAction: () => navigate('/create/font-pair') } })
      } else {
        sayProjectKept(toast, 'Project saved')
      }
    } catch (err) {
      // The cap's refusal went out as the SUCCESS toast — green tick, 1.8
      // seconds, "go Pro" with nothing to press (#436, flow 2). It stays under
      // the field it refused, in ProjectContext's words, with the way forward
      // as a link — the treatment /projects already gives the same refusal.
      setSaveError(err?.message || 'Couldn’t save')
    }
  }, [pendingSave, canSaveProjects, projectCountPending, saveProject, toast, coachOn, navigate, sayProjectKept])
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])
  useEffect(() => { saveOpenRef.current = saveOpen }, [saveOpen])
  // Back from onboarding after signing up to save: reopen the menu with the name
  // typed before, and let the person press Save. Decided once per mount, when
  // the account is first known.
  const restoreCheckedRef = useRef(false)
  useEffect(() => {
    if (authLoading || restoreCheckedRef.current) return
    restoreCheckedRef.current = true
    if (!user) return
    const stashed = takePendingSave('palette')
    if (stashed == null) return
    setSaveName(stashed)
    setSaveNote('You’re signed in. Press Save to finish.')
    setSaveOpen(true)
  }, [authLoading, user])
  const [submitName, setSubmitName] = useState('')
  // Community submit popup (Wave 5 items 20–22): a proper modal with a palette
  // preview, a name field + dice generator, and a one-time handle gate.
  const [submitOpen, setSubmitOpen] = useState(false)
  const [submitErr, setSubmitErr] = useState('')
  const [handle, setHandle] = useState(() => {
    try { return localStorage.getItem(HANDLE_KEY) || '' } catch { return '' }
  })
  const [handleInput, setHandleInput] = useState('')
  const [handleErr, setHandleErr] = useState('')
  // UI SYSTEM MODE IS GONE FROM THIS PAGE. Both halves are one decision — the
  // palette tool stops being a side door into system-building, and the nav's
  // “Create Brand system” becomes the single front door, starting a guided
  // walkthrough to build a full system (see components/UIKitGuide.jsx).
  //
  // BOTH entry points went, not one: the “UI System / Admin” breadcrumb beside
  // the title AND the “Build UI system” toolbar button. They were already
  // admin-only, so no visitor loses a control they could see.
  //
  // WHAT WAS CARRIED THROUGH IT, AND WHY IT IS DROPPED DELIBERATELY RATHER THAN
  // SILENTLY: `applyUiBrandScale` transferred the generated nine-shade Brand
  // scale back onto this board (Pro-gated, seed and swatches replaced). Nothing
  // else ever called it, and the mode was the only producer of a scale to
  // apply, so with the doors closed the hand-off has no source — it is removed
  // with them rather than left as an unreachable branch. components/
  // UiSystemBuilder.jsx and its children stay on disk, unimported and unbuilt,
  // with tests/user-sim/12-ui-system-builder.spec.js still describing the
  // contract; re-entering the tool means giving it its own route, not putting
  // this button back.
  // One floating panel, Explore, with three tabs: 'variations' (Suggested, where
  // it opens), 'community' (Palettes) and 'brands'. A pick applies straight onto
  // the board.
  const [galleryTab, setGalleryTab] = useState('variations') // variations | community | brands
  // The panel is placed by CSS alone (a flex sibling of the board, a bottom dock,
  // or a sheet), so nothing positions it from script.
  const galleryRef = useRef(null)
  // Focus goes to the selected tab (or Close) when a panel opens, and back to the
  // button that opened it, or Extra tools, when it closes with focus nowhere.
  const galleryOpenerRef = useRef({ el: null, pointer: false })
  const wasGalleryOpen = useRef(false)
  // The search field's text (cleared when the panel or its tab changes), and the
  // phone sheet's height: Peek or Full. Suggest and Brands open at Peek, Explore's
  // Palettes at Full, because browsing needs height. At 1024 and up the panel docks
  // beside the board as a complementary region; below that it is a non-modal dialog.
  const [exQuery, setExQuery] = useState('')
  const [sheetFull, setSheetFull] = useState(false)
  const wideDock = useWideDock()
  useEffect(() => { setExQuery(''); setSheetFull(galleryTab === 'community') }, [galleryOpen, galleryTab])
  // Below 1024 the panel is a dock that sits directly on top of the adjust bar and
  // never below it, so the bar's distance from the viewport bottom is measured.
  // A phone sheet covers the bar and ignores it (bottom: 0 in the CSS).
  useLayoutEffect(() => {
    const wrap = galleryRef.current
    if (!galleryOpen || !wrap) return undefined
    const bar = document.querySelector('.plb .plb-adjust')
    const place = () => {
      const top = bar ? bar.getBoundingClientRect().top : window.innerHeight
      wrap.style.setProperty('--plb-dock-b', `${Math.max(0, Math.round(window.innerHeight - top))}px`)
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, { passive: true })
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place) }
  }, [galleryOpen, wideDock])
  useEffect(() => {
    if (galleryOpen) { wasGalleryOpen.current = true; return }
    if (!wasGalleryOpen.current) return
    wasGalleryOpen.current = false
    if (document.activeElement && document.activeElement !== document.body) return
    if (document.querySelector('[aria-modal="true"]')) return
    const { el, pointer } = galleryOpenerRef.current
    returnMenuFocus(el?.isConnected ? el : document.querySelector('.tl-toolbar .tl-more-btn'), pointer)
  }, [galleryOpen])
  // Which community palette is currently "imported" (ticked). Clicking that same
  // card again reverts to the pre-import system; any edit clears the tick because
  // the palette is now an edited derivative, not the untouched import.
  const [importedGalleryId, setImportedGalleryId] = useState(null)
  const importedSigRef = useRef(null) // baseline signature of the imported board
  // Palette history: rolling localStorage log (see HISTORY_KEY above).
  const [histOpen, setHistOpen] = useState(false)
  const [sliding, setSliding] = useState(false)
  const [allOn, setAllOn] = useState(false)
  const desk = useMediaQuery('(min-width: 1024px)')
  const [barMenu, setBarMenu] = useState(null) // wide screens: { kind, anchor, folded, title }
  const saveButtonRef = useRef(null)
  useEffect(() => {
    if (!sliding) return undefined
    const end = () => setSliding(false)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => { window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end) }
  }, [sliding])
  const [history, setHistory] = useState(loadHistory)
  // The board Reset left behind, and the default it went to, so Undo can restore it.
  const [resetSnapshot, setResetSnapshot] = useState(null)
  // The signature of a board Undo or Redo just put back. It is already in the
  // log, so recording it again would move it to the top and the next Undo would
  // bounce between two boards instead of going further back.
  const restoredSigRef = useRef(null)
  const fileRef = useRef(null)
  const swapTriggerRef = useRef(null) // the open column's Swap button, where focus returns when its menu closes
  const swapPointerRef = useRef(false)

  // Drag-reorder plumbing + the grow-in animation slot for inserted colours.
  const dragFrom = useRef(null)
  const [overIdx, setOverIdx] = useState(null)
  const [animIdx, setAnimIdx] = useState(null) // Set<number> of columns mid grow-in, or null
  const animTimer = useRef(null)
  // Accepts a single index (the everyday single-insert path) or an array of
  // indices (the batch "insert N between" menu) so every newly-spliced slot
  // gets the same grow-in animation in one go.
  const flashIn = (i) => {
    setAnimIdx(new Set(Array.isArray(i) ? i : [i]))
    clearTimeout(animTimer.current)
    animTimer.current = setTimeout(() => setAnimIdx(null), 450)
  }
  // Slide-close: the removed column plays the reverse of the grow-in before it
  // actually leaves the array, so pressing ✕ collapses the swatch shut.
  const [outIdx, setOutIdx] = useState(null)
  const outTimer = useRef(null)
  useEffect(() => () => { clearTimeout(animTimer.current); clearTimeout(outTimer.current) }, [])


  // The adjust lens is non-destructive: `colors` stays raw, exports/labels use
  // the adjusted values, and the board shows the vision-simulated version.
  const adjusted = useMemo(() => applyAdjust(colors, adjust), [colors, adjust])
  // A layout effect, so the ref is current before the save effect above reads it.
  useLayoutEffect(() => {
    liveBoardRef.current = {
      ...persistedPalette(colors, adjust),
      base: seed,
      harmony,
      extraColors: adjusted.slice(ROLES.length),
      locked: [...locked],
      activeIdx: 0,
    }
  }, [colors, adjust, seed, harmony, adjusted, locked])
  const paletteScore = useMemo(() => scorePalette(adjusted), [adjusted])

  // What the seed chip and the hex field REPORT: the colour swatch 0 actually
  // is on screen — not the base the lens is derived from. Those two diverge the
  // instant any adjust slider moves, and a field reading #4A56AE above an
  // orange board is precisely the "showing a different palette to the current
  // hex" fault. The base is not lost: it is still `seed`, still what the board
  // re-derives from, and still what persists (see utils/paletteAdjust.js). It
  // simply has no business being presented as the palette's colour when it is
  // not a colour the palette contains.
  const shownSeed = normaliseHex(adjusted[0]) || seed
  // Every wall on this page raises the Pro modal with the colour the toolbar
  // shows. Left out, the modal's colour preview reads the saved palette
  // history, whose newest entry can lag the board after a randomise, undo or redo.
  const openProModal = (opts) => raiseProModal({ seed: shownSeed, ...opts })

  // The coach's first beat waits for the edit: the first colour changing (by hand, by
  // Randomise, by any route) moves it on to Save.
  const coachSeedRef = useRef(shownSeed)
  useEffect(() => {
    if (coachOn && coachBeat === 0 && shownSeed !== coachSeedRef.current) setCoachBeat(1)
  }, [coachOn, coachBeat, shownSeed])

  // Beat 1 rings the seed chip. When the toolbar has moved the chip into Extra tools (a phone) it
  // is not drawn, so the ring goes to the Extra tools button instead, the way to the chip. Decided from
  // the laid-out toolbar, not the viewport width: the toolbar re-measures itself as the row resizes.
  const [seedOnRow, setSeedOnRow] = useState(true)
  useLayoutEffect(() => {
    if (!coachOn || coachBeat !== 0) return undefined
    const bar = document.querySelector('[data-tool-toolbar]')
    if (!bar) return undefined
    const check = () => {
      const chip = bar.querySelector(':scope > [data-tl-item="seed"]')
      setSeedOnRow(!!chip && chip.offsetParent !== null && chip.getBoundingClientRect().width > 0)
    }
    check()
    const observer = new MutationObserver(check)
    observer.observe(bar, { childList: true })
    window.addEventListener('resize', check)
    return () => { observer.disconnect(); window.removeEventListener('resize', check) }
  }, [coachOn, coachBeat])

  // Per-column derivations that are NOT the swatch itself. The strip was six
  // CAM16 solves per colour (60 on a full 10-colour board, three times the cost
  // of the whole adjust lens) redone on every frame of every slider drag; it is
  // cheaper now but still per colour per frame, so it stays deferred. That hands
  // React permission to drop the mini-ramps to a lower priority while the user
  // is scrubbing: the swatch colour and hex readout still track the slider
  // frame for frame, and the ramps catch up the moment the drag settles.
  const deferredAdjusted = useDeferredValue(adjusted)
  const columnMeta = useMemo(
    () => deferredAdjusted.map(c => ({ ramp: swatchStripHexes(c), contrast: contrastPair(c) })),
    [deferredAdjusted],
  )
  // The column TITLE names the colour in the slot, so it is keyed on the
  // DISPLAYED palette and NOT on the deferred one: a title that lags the hex
  // beside it by a frame is the same "this label describes the colour that was
  // here a moment ago" fault the fixed role labels had, just briefer. It costs
  // one CAM16 solve per colour, against the strip's OKLCH ramp above, so
  // it is cheap enough to keep in step. Pure over the hex list
  // (utils/paletteNames.js), so a re-render that changes no colour produces the
  // identical array and nothing re-titles.
  const columnNames = useMemo(() => adjusted.map(colorName), [adjusted])

  // Coloured slider tracks — see adjustTrackStops. Each track sweeps its own
  // axis with the other three held where the user left them, so moving Hue
  // repaints the Saturation, Tone and Temperature bars into the hue that now
  // exists. No track reads its own slider's value, so the bar under an active
  // thumb is still stable mid-drag.
  //
  // Built from the DEFERRED adjust: 4 tracks × 9 stops is 36 CAM16 round trips,
  // which is the same order as the tonal ramps below and has no business
  // running on every frame of a scrub. React drops it to a lower priority while
  // the pointer is moving and catches up when it settles — the dragged bar is
  // unaffected either way, because it does not depend on the value changing.
  const deferredAdjust = useDeferredValue(adjust)
  const trackStops = useMemo(() => adjustTrackStops(colors, deferredAdjust), [colors, deferredAdjust])
  const trackGradients = useMemo(() => adjustTrackGradientsFromStops(trackStops), [trackStops])
  // …and the handle lens: the colour the track above paints at each slider's
  // CURRENT position, sampled from those very stops. It follows the drag, which
  // is the whole point — the dot is a window onto the bar, not a lid over it.
  const variations = useMemo(() => (varBase ? paletteVariations(varBase) : []), [varBase])
  // Free is the three best-scoring variations, wherever they sit in their groups.
  const freeVarIds = useMemo(() => freeVariationIds(variations), [variations])
  const variationGroups = useMemo(() => variations.reduce((out, v) => {
    const last = out[out.length - 1]
    if (last && last.label === v.group) last.items.push(v)
    else out.push({ label: v.group, items: [v] })
    return out
  }, []), [variations])
  // Focus moves into the panel on open. These read `variations`, so they sit below
  // that memo: a const read before its declaration throws.
  const hasRows = galleryTab !== 'variations' || variations.length > 0
  // Only an opening moves focus (a tab switch keeps it on the tab). The
  // close button stands in while the rows render; once a tab or row has focus,
  // or the person has moved focus out of the panel (to an adjust slider, say),
  // the rows coming and going as the board changes leave focus where it is.
  const galleryFocusRef = useRef({ pending: false, standIn: null })
  useEffect(() => {
    if (galleryOpen) galleryFocusRef.current = { pending: true, standIn: null }
  }, [galleryOpen])
  useEffect(() => {
    const pass = galleryFocusRef.current
    if (!galleryOpen || !pass.pending) return
    // Focus left the stand-in: the person chose somewhere else, so the arrival is over.
    if (pass.standIn && document.activeElement !== pass.standIn) { pass.pending = false; return }
    const wrap = galleryRef.current
    const row = wrap?.querySelector('[role="tab"][aria-selected="true"]') || wrap?.querySelector('button.plb-sw-row')
    if (row) {
      pass.pending = false
      row.focus({ preventScroll: true })
      return
    }
    const close = wrap?.querySelector('.plb-pop-x')
    if (close) {
      pass.standIn = close
      close.focus({ preventScroll: true })
    }
  }, [galleryOpen, hasRows])
  // On a phone, applying a row (a variation, a palette or a brand) drops the sheet
  // from Full to Peek so the board shows the change, then brings the applied row
  // into view. The scroll waits for the Peek layout: at Peek most of the sheet is
  // below the screen and the list's bottom padding makes up for it, so scrolling
  // before the snap changes would measure against the Full layout.
  const scrollAppliedRef = useRef(false)
  useEffect(() => {
    if (!panelApplied || !galleryOpen || wideDock) return
    scrollAppliedRef.current = true
    setSheetFull(false)
  // Keyed on the apply alone: reopening a panel with a row already applied must
  // keep that panel's own opening height (Explore Palettes opens at Full).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelApplied])
  useEffect(() => {
    if (!scrollAppliedRef.current || sheetFull) return
    scrollAppliedRef.current = false
    galleryRef.current?.querySelector('.plb-sw-row[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [panelApplied, sheetFull])

  // Any genuine change to the palette (manual edit, randomise, harmony change,
  // brand pick) invalidates the frozen variation snapshot so the list rebuilds.
  // Picking a variation sets the skip guard first, so applying one does NOT
  // rotate the list — the active row just gets ticked.
  useEffect(() => {
    if (skipVarInvalidate.current) { skipVarInvalidate.current = false; return }
    setVarBase(null)
    setPanelApplied(null)
    setTrialSnap(null)
  }, [colors, adjust])

  // Freeze a snapshot the first time the variations tab is viewed (or after
  // invalidation). The variations grid now lives inside the combined Gallery
  // popup, so the snapshot freezes when that popup is open on the variations tab.
  // While a variation is applied, the board is not the user's own: the list is
  // derived from the Suggested snapshot ("mine"), so it stays the variations of
  // the user's palette, not of the variation on the board.
  useEffect(() => {
    if (galleryOpen && galleryTab === 'variations' && !varBase) {
      setVarBase(trialSnap?.mine || applyAdjust(colors, adjust))
    }
  }, [galleryOpen, galleryTab, varBase, colors, adjust, trialSnap])

  // Keep ProjectContext in sync so Save/overwrite capture the live palette and
  // the merged studio picks it up (same persisted shape as the studio writes).
  // `persistedPalette` writes BOTH halves: `colors` is the adjusted palette —
  // what the user sees, and what every other consumer of design.palette.colors
  // expects — while `baseColors` carries the un-lensed base this board
  // re-derives from. See utils/paletteAdjust.js for why both are needed and how
  // an older saved shape is read back without re-adjusting it.
  // Debounced: each ProjectContext write auto-persists the whole design to
  // localStorage, so writing on every tick would make slider scrubs janky —
  // rapid changes collapse into one write ~200ms after the user settles.
  //
  // An UNTOUCHED RANDOM DRAW IS NOT SAVED WORK. Skipping the mount write for it
  // is what makes "auto load a random palette" true on every
  // visit rather than only the first: this effect used to persist the drawn
  // board immediately, which turned a throwaway default into a saved palette
  // the user never made, and from then on the saved branch of the precedence
  // won and the page showed that one palette forever. Measured before the fix:
  // visit, reload and a fresh tab all returned the same five hexes. Only the
  // FIRST run is skipped, and only for `source === 'random'` — the moment the
  // user changes anything the effect re-runs and persists as it always did, and
  // a ?c= link, a hand-off or a saved project still persist on mount.
  const pristineRef = useRef(initial.source === 'random')
  const cssExport = useMemo(() => {
    const lines = adjusted.map((c, i) => {
      const role = i < ROLES.length ? ROLES[i].toLowerCase() : `alternative-${i - ROLES.length + 1}`
      return `  --color-${role}: ${c};`
    })
    return paletteCss(lines, adjusted)
  }, [adjusted])
  // Export the adjusted board without persisting an untouched random draw.
  useEffect(() => {
    registerExport({
      path: '/create/palette',
      design: { ...design, palette: {
        ...design.palette, ...persistedPalette(colors, adjust),
        base: seed, harmony, extraColors: adjusted.slice(ROLES.length),
        locked: [...locked], activeIdx: 0,
      } },
      css: cssExport,
      // A random board nobody has changed is not yet the person's palette.
      untouched: initial.source === 'random' && adjusted.join() === initial.colors.join(),
    })
    return clearExport
  }, [design, colors, adjust, seed, harmony, adjusted, locked, cssExport, initial, registerExport, clearExport])
  const clampedRef = useRef(false)
  // The board shows something that is never saved: a free-cap trim or a Pro trial.
  const displayOnlyRef = useRef(false)
  useEffect(() => {
    if (pristineRef.current) { pristineRef.current = false; return }
    // The free-cap trim on load is display only: it is never saved.
    displayOnlyRef.current = clampedRef.current || !!catching
    if (clampedRef.current) { clampedRef.current = false; return }
    // A Pro trial is never saved: leaving the page, Back or a reload with the
    // catch open would otherwise keep it, since the undo runs on this page only.
    if (catching) return
    const t = setTimeout(() => {
      setPalette({
        ...persistedPalette(colors, adjust),
        base: seed,
        harmony,
        extraColors: adjusted.slice(ROLES.length),
        locked: [...locked],
        activeIdx: 0,
      })
    }, 200)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, harmony, colors.join(','), adjusted.join(','), JSON.stringify(adjust), locked, catching])

  // Regenerate the current system over the UNLOCKED role slots; extras stay.
  const regen = (fromSeed, type) => {
    setColPanel(null)
    // Free users can't regenerate through a paid/brand system — collapse to a
    // free default and snap the visible system back so the UI matches the engine.
    const sys = resolveSystem(type)
    if (sys !== harmony) setHarmony(sys)
    let gen
    try {
      gen = sys === 'auto' ? autoTonalFromSeed(fromSeed) : generateHarmony(fromSeed, sys)
    } catch {
      // A free system, not Analogous. The solver throwing is not a reason to
      // hand a free user output from the paid harmony engine.
      gen = generateHarmony(fromSeed, 'monochromatic')
    }
    setColors(prev => prev.map((c, i) => (i < gen.length && !locked.has(i) ? normaliseHex(gen[i]) || c : c)))
  }

  const setFromSeedInput = (raw) => {
    setSeedInput(raw)
    const norm = normaliseHex(raw)
    if (!norm) return
    setSeed(norm)
    regen(norm, harmony)
    // Zero the lens, so the colour the user just named is the colour they get.
    // Regenerating UNDER an active lens is what produced a reported bug:
    // type #4A56AE with hue at +116° and every swatch lands 116° away from it,
    // including the seed swatch the field is supposedly reporting. There is no
    // reading of "set the seed to this" that ends with the seed being something
    // else. Announced only when a lens was actually discarded, and Undo
    // restores it — see resetSnapshot.
    if (ADJUST_FIELDS.some(f => adjust[f.key] !== 0)) {
      setAdjust(ZERO_ADJUST)
      setLiveMsg('Seed set — global adjustments cleared so the palette matches the hex')
    }
  }

  // What a free account may hold: History, the previous board and a saved board
  // are all capped to it, so none of them hands back a Pro result unpaid.
  const freeCap = () => (isPro ? HARD_MAX : PRO_MAX)
  const freeSystem = (id) => {
    const h = HARMONIES.find((x) => x.id === id)
    return h && (isPro || h.free) ? h.id : DEFAULT_SYSTEM
  }
  // A board saved before (on Pro, or by an older build) opens within the free
  // cap once the plan is known to be free. A ?c= link or a hand-off is left as it is.
  // DISPLAY ONLY: the trim is never written back (see `clampedRef` in the save
  // effect), so a plan read wrongly cannot delete a paying customer's colours; only
  // a later edit of the person's own saves the shorter board. It waits for sign-in
  // to settle (signed out reads as a known free plan while auth is still loading)
  // and does nothing when the plan settled on free only because it could not be read.
  const savedClampDone = useRef(false)
  useEffect(() => {
    if (savedClampDone.current || !planKnown || authLoading) return
    savedClampDone.current = true
    if (isPro || planError || initial.source !== 'saved' || colors.length <= PRO_MAX) return
    clampedRef.current = true
    setColors((prev) => prev.slice(0, PRO_MAX))
    setLocked((prev) => (prev.size && [...prev].some((k) => k >= PRO_MAX) ? new Set([...prev].filter((k) => k < PRO_MAX)) : prev))
    // A saved Pro system is left to the collapsed-system notice, which names it.
  // Once, when the plan settles.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planKnown, isPro, authLoading, planError])

  const rollBackTrial = () => {
    const snap = catchSnap.current
    catchSnap.current = null
    if (snap) { setColors(snap.colors); setLocked(snap.locked); setHarmony(snap.harmony) }
    setCatching(false)
  }

  const pickHarmony = (h) => {
    if (!h.free && !isPro) {
      let gen = null
      try { gen = generateHarmony(seed, h.id) } catch { gen = null }
      const modal = { eyebrow: 'Pro colour tools', seed: shownSeed, system: h.id, name: h.label, dismissLabel: 'Undo', caption: `Also Pro: ${HARMONIES.filter(x => !x.free && x.id !== h.id).map(x => x.label).join(', ')}` }
      if (!gen || catching) {
        openProModal({ gate: 'palette-harmony-system', title: `Build this palette with ${h.label}`, subtitle: `Pro adds ${numberWord(HARMONIES.filter(x => !x.free).length)} more ways to build a palette, from analogous to custom.`, ...modal })
        return
      }
      catchSnap.current = { colors, locked, harmony }
      setCatching(true)
      setHarmony(h.id)
      setColors(prev => prev.map((c, i) => (i < gen.length && !locked.has(i) ? normaliseHex(gen[i]) || c : c)))
      tryPro({ gate: 'palette-harmony-system', title: `Keep your ${h.label} palette`, subtitle: `Pro keeps it and opens all ${numberWord(HARMONIES.length)} colour systems.`, modal }, rollBackTrial)
      return
    }
    setHarmony(h.id)
    regen(seed, h.id)
  }

  // Randomise — system-aware: a fresh seed run through the CURRENT colour
  // system, so randomise explores the system you chose instead of discarding
  // it. The engine is rollPalette (utils/paletteRoll.js): a seeded draw that
  // varies the tonal shape and avoids the last few rolls. A mono shuffle stays
  // on one hue, because only 'auto' uses the tonal engine, which puts the
  // SECONDARY role on a sibling hue. Locked colours always survive; HSL fallback if
  // the HCT solver ever throws.
  const randomize = useCallback(() => {
    setColPanel(null)
    // Every swatch locked leaves nothing to shuffle. Say so, in the same words
    // Font Pair uses, rather than doing nothing.
    if (colors.length > 0 && colors.every((_, i) => locked.has(i))) {
      toast?.('Every colour is locked. Unlock one to shuffle.', 'error')
      return
    }
    // Same free-system guard as regen: a free user randomising from a paid/brand
    // system gets a free system instead, and the UI snaps to match.
    const sys = resolveSystem(harmony)
    if (sys !== harmony) setHarmony(sys)
    let fresh
    let rolled = null
    try {
      if (!rollRng.current) {
        const seeded = Number(window.__UIL4B_ROLL_SEED__)
        rollRng.current = mulberry32(Number.isFinite(seeded) && window.__UIL4B_ROLL_SEED__ != null ? seeded : randomSeed())
      }
      rolled = rollPalette({ system: sys, isPro, history: rollHistory.current, rng: rollRng.current })
      fresh = rolled.colors.map(c => normaliseHex(c)).filter(Boolean)
      if (fresh.length < ROLES.length) throw new Error('palette invalid')
      rollHistory.current = [...rollHistory.current, { ...rolled, colors: fresh }].slice(-HISTORY_WINDOW)
    } catch {
      rolled = null
      fresh = ROLES.map(() => hslToHex(Math.floor(Math.random() * 360), 50 + Math.floor(Math.random() * 40), 50 + Math.floor(Math.random() * 30)))
      toast?.('Colour engine fell back to a simple random palette', 'info')
    }
    setColors(prev => prev.map((c, i) => {
      if (locked.has(i)) return c
      if (i < fresh.length) return fresh[i]
      return hslToHex(Math.floor(Math.random() * 360), 50 + Math.floor(Math.random() * 40), 50 + Math.floor(Math.random() * 30))
    }))
    if (!locked.has(0)) { setSeed(fresh[0]); setSeedInput(fresh[0]) }
    setRollTemplate(rolled ? rolled.template : '')
    const rolledName = rolled?.harmony ? HARMONIES.find(h => h.id === rolled.harmony)?.label : ''
    setLiveMsg(rolledName ? `Palette randomised: ${rolledName}` : 'Palette randomised')
  }, [harmony, colors, locked, toast, resolveSystem, isPro])

  // imgOpen is deliberately NOT here. The image picker is a centred modal now,
  // and this layer closes anything whose pointerdown misses a .plb-menuwrap —
  // which is every press inside the modal, including dragging a picker point.
  // useModalDialog owns its Escape and the scrim owns its outside press.
  const anyPopover = saveOpen || imgOpen
    || galleryOpen || histOpen
    || tintsIdx != null || valuesIdx != null || matchIdx != null || pickerIdx != null || ctxMenu != null || preview != null

  // Both of this page's dialogs declared aria-modal="true" and trapped nothing:
  // Tab walked out into the builder behind them, the canvas scrolled, and
  // closing dropped focus to the top of the document. The setState setters are
  // stable, so these close handlers are stable too and the effect does not
  // re-run on every render of a very large component.
  const closePreview = useCallback(() => setPreview(null), [])
  const closeSubmit = useCallback(() => setSubmitOpen(false), [])
  const closeImageDialog = useCallback(() => { setImgOpen(false); setImgError('') }, [])
  // Show an error in the dialog. The dialog moves focus onto it, so a refused
  // file never leaves focus on the page behind the modal.
  const showImageError = useCallback((message) => { setImgError(message); setImgErrorSeq(n => n + 1) }, [])
  // A fresh dialog lands on "Choose a photo", or on marker 1 once there is a photo.
  const imageDialogRef = useModalDialog(closeImageDialog, { enabled: imgOpen, initialFocus: '.plb-imgchoose, .plb-imgpoint' })
  // Full screen on a phone, so the system Back button closes it instead of leaving the page.
  useBackClosesDialog(imgOpen && imgPhone, closeImageDialog)
  const submitDialogRef = useModalDialog(closeSubmit, { enabled: Boolean(submitOpen && uid) })
  // The Submit dialog is a modal too: on a phone Back closes it. (Opened from the Save sheet,
  // the sheet's own pop settles first, so the two never share one Back.)
  useBackClosesDialog(Boolean(submitOpen && uid) && imgPhone, closeSubmit)

  // Spacebar = randomise from the idle Palette canvas. Space is never ours in an
  // editable field, a summary, an open menu, listbox or dialog, or while a
  // popover is open. On a button, link or widget role Space keeps its native
  // activation only when the last input was the keyboard. After a mouse or tap
  // the control is still focused but nobody is "using" it, so Space randomises
  // instead. The listener runs in the capture phase, before React's handlers,
  // so a menu trigger's own Space handler never sees that press.
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'Space' || e.repeat || anyPopover) return
      if (document.querySelector('[aria-modal="true"]')) return
      const target = e.target instanceof Element ? e.target : null
      if (target?.closest('input,textarea,select,summary,[contenteditable]:not([contenteditable="false"]),[role="menu"],[role="listbox"],[role="dialog"]')) return
      const control = target?.closest('button,a,[role="button"],[role="menuitem"],[role="option"],[role="tab"],[role="gridcell"]')
      if (control && !lastInputWasPointer()) return
      e.preventDefault()
      e.stopPropagation()
      if (control) control.blur()
      randomize()
    }
    window.addEventListener('keydown', onKey, { capture: true })
    return () => window.removeEventListener('keydown', onKey, { capture: true })
  }, [randomize, anyPopover])

  // One dismiss layer for every popover: outside pointerdown or Escape closes
  // toolbar menus (anything not inside a .plb-menuwrap) and board popovers
  // (anything not inside a .plb-pop). Escape also closes the preview modal.
  // Close every toolbar menu in one call — used by the dismiss layer and by each
  // toolbar button (so opening one always closes the rest). Setters are stable.
  const closeAllMenus = useCallback(() => {
    setSaveOpen(false); setSaveFromCoach(false); setSaveError(''); setSaveNameError(''); setSaveNote(''); setImgOpen(false); setGalleryOpen(false); setHistOpen(false)
    // A closed menu has no save waiting on the account and nothing to reopen on a remount.
    setPendingSave(null); clearPendingSave()
  }, [])
  // On a phone Back closes Explore, and the colour editor, and stays on the palette.
  useBackOnPhone(galleryOpen, closeAllMenus, galleryRef)
  const pickerBackRef = useRef(null)
  useBackOnPhone(pickerIdx != null, () => setPickerIdx(null), pickerBackRef)
  // A row in the Save or share menu closing it: the refusal under the field goes too.
  const closeSaveMenu = useCallback(() => {
    setSaveOpen(false); setSaveFromCoach(false); setSaveError(''); setSaveNameError(''); setSaveNote('')
    setPendingSave(null); clearPendingSave()
  }, [])
  // The sheet is given the board as the export dialog gets it (registerExport above): the adjusted colours, base, harmony and locks.
  const openPngSheet = () => {
    closeSaveMenu()
    setPngSheet({
      design: { ...design, palette: { ...design.palette, ...persistedPalette(colors, adjust), base: seed, harmony, extraColors: adjusted.slice(ROLES.length), locked: [...locked], activeIdx: 0 } },
      projectName: exportProjectName({ projects, design }),
    })
  }

  // Close the coach for good. A press inside it lands on a control that is about to unmount,
  // so focus goes back to the control the beat pointed at; an Escape pressed elsewhere leaves focus where it is.
  const closeCoach = useCallback(() => {
    const inside = document.activeElement?.closest?.('.plb-coach')
    dismissCoach()
    setCoachGone(true)
    if (inside) {
      requestAnimationFrame(() => {
        const bar = document.querySelector('[data-tool-toolbar]')
        const target = (coachBeat === 0 ? bar?.querySelector('.plb-seedchip') : bar?.querySelector('.plb-save')) || bar?.querySelector('.tl-more-btn')
        target?.focus({ preventScroll: true })
      })
    }
  }, [coachBeat])
  // Save palette: the Save menu opens with a name already in the field, and its
  // field focused. The Save to project dialog uses it too when there is no project.
  // The Save colour dialog takes its history entry off a tick after it unmounts. The Save sheet
  // pushes its own entry on mount, so opening it in the same commit would let that late Back pop
  // the sheet. Wait for the dialog's Back to land (or a short timeout) before opening it.
  const afterDialogBack = (fn) => {
    if (!window.history.state?.dialogBack) { fn(); return }
    let t = 0
    const run = () => { window.removeEventListener('popstate', run); window.clearTimeout(t); fn() }
    window.addEventListener('popstate', run, { once: true })
    t = window.setTimeout(run, 300)
  }
  const coachSave = useCallback(() => {
    closeAllMenus()
    setSaveName((n) => (n.trim() ? n : FIRST_PALETTE_NAME))
    setSaveFromCoach(true)
    setSaveOpen(true)
  }, [closeAllMenus])

  // The rail-fit measurement that lived here is gone: the shared ToolToolbar
  // (components/tool/ToolLayout.jsx) measures its own row and moves what does
  // not fit into the Extra tools overflow.
  // The swap-direction popover is dismissed by a press outside it or Escape.
  useEffect(() => {
    if (swapIdx == null) return
    const onDown = (e) => { if (!e.target.closest('.plb-swappop, .plb-tool--swap')) setSwapIdx(null) }
    // The focused menu item unmounts with the menu, so focus goes back to the
    // Swap button first.
    const onEsc = (e) => { if (e.key === 'Escape') { returnMenuFocus(swapTriggerRef.current, swapPointerRef.current); setSwapIdx(null) } }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onEsc)
    return () => { window.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onEsc) }
  }, [swapIdx])

  useEffect(() => {
    if (!anyPopover && toolsIdx == null) return
    const closePops = () => { setTintsIdx(null); setPickerIdx(null); setCtxMenu(null); setToolsIdx(null) }
    const onDown = (e) => {
      // The image dialog is a modal of its own (it closes on its scrim), so a
      // drag inside it is not an outside press. Nor is a press in the sign-in
      // dialog a gallery like opened: the gallery stays put behind it. The Pro
      // modal is the same, and the docked panel (wide screens) closes only by
      // its Close button, Escape or its toolbar button, never by an outside press.
      // The phone swatch menu is a shared Menu portalled to `.v3m-layer`; it
      // closes itself on an outside press, so a press inside it is not one here.
      const dockedHeld = wideDock && galleryOpen && !saveOpen && !imgOpen && !histOpen
      if (!dockedHeld && !e.target.closest('.plb-menuwrap, .plb-modal, .ui-modal-overlay, .pg-layer, [aria-labelledby="ui-login-title"], .v3m-layer, .ov-layer')) closeAllMenus()
      // A press on the wide board closes an open colour menu but keeps the picked colour.
      if (ctxMenu && e.target.closest('[data-pal-keep]') && !e.target.closest('[data-pal=more], [data-pal-menu]')) setCtxMenu(null)
      if (!e.target.closest('.plb-pop, .v3m-layer, [data-pal-keep], .pal-pick-pop') && (anyPopover || e.target.closest('.plb-col') !== columnRefs.current[toolsIdx])) {
        // An open panel that held focus hands it back to its opener, unless the
        // press landed on something that takes focus itself. The press's own
        // focus change comes after this handler, so the hand-back waits a tick.
        const cp = colPanelRef.current
        const heldFocus = cp && document.activeElement?.closest('.plb-tintpop')
        const opener = panelOpenerRef.current
        closePops()
        const takesFocus = 'a, button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [role="button"], [role="menuitem"]'
        if (heldFocus && !e.target.closest(takesFocus)) {
          setTimeout(() => {
            // Page furniture (the body, a scroll region) took the press's focus;
            // a real control the person moved to keeps it.
            if (document.activeElement?.matches(takesFocus)) return
            columnRefs.current[cp.i]?.querySelector(opener === 'ramp' ? '.plb-ramp, [data-pal=ramp]' : '.plb-tool--more, [data-pal=more]')?.focus({ preventScroll: true })
          }, 0)
        }
      }
    }
    const onEsc = (e) => {
      // An Escape a layer inside the preview dialog already took (its State menu, say) is not ours.
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (ctxMenuRef.current?.getAttribute('aria-label') === 'Colour actions') returnMenuFocus(ctxTriggerRef.current, false)
      const cp = colPanelRef.current
      if (cp && !ctxMenu) panelReturnRef.current = { i: cp.i, opener: panelOpenerRef.current }
      closeAllMenus(); closePops(); setPreview(null)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onEsc)
    return () => { window.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onEsc) }
  }, [anyPopover, toolsIdx, closeAllMenus, ctxMenu, setTintsIdx, wideDock, galleryOpen, saveOpen, imgOpen, histOpen])

  // Record the board into palette history. Debounced so slider scrubs and
  // rapid randomises collapse into one entry; identical heads are skipped.
  // A Pro trial on the board (the catch is open) is never recorded: History must
  // not hand back what Undo took away.
  useEffect(() => {
    if (catching || sliding) return undefined
    const t = setTimeout(() => {
      setHistory(prev => {
        const snapshot = {
          colors: [...colors],
          seed,
          seedInput,
          harmony,
          locked: [...locked],
          adjust: { ...adjust },
          vision,
          showContrast,
          importedGalleryId,
          at: Date.now(),
        }
        const signature = paletteSignature(snapshot)
        if (restoredSigRef.current === signature) return prev
        restoredSigRef.current = null
        if (prev[0] && paletteSignature(prev[0]) === signature) return prev
        const next = [snapshot, ...prev.filter(entry => paletteSignature(entry) !== signature)].slice(0, HISTORY_MAX)
        try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)) } catch { /* quota / disabled */ }
        return next
      })
    }, 900)
    return () => clearTimeout(t)
  }, [colors, seed, seedInput, harmony, locked, adjust, vision, showContrast, importedGalleryId, catching, sliding])

  // Close the "…" menu after a choice and hand focus to the "…" of swatch `at`.
  const closeCtxMenu = (at) => { ctxReturnRef.current = at; setCtxMenu(null) }

  // "Save to project" on a swatch: the project picker for that one colour.
  // Signed out, the sign-in prompt comes first; the menu closes behind it. The
  // prompt hands focus back to its opener a frame after it closes, so a
  // dismissed prompt returns to the swatch a frame later still.
  const [colourSaveIdx, setColourSaveIdx] = useState(null)
  const returnToSwatch = (i) => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      columnRefs.current[i]?.querySelector('.plb-tool--more, [data-pal=more]')?.focus({ preventScroll: true })
    }))
  }
  const openSaveColour = async (i) => {
    if (canSaveProjects) { setCtxMenu(null); setColourSaveIdx(i); return }
    const asking = requireLogin('save this colour', { free: true, signup: true })
    setCtxMenu(null)
    const signedIn = await asking
    if (!mountedRef.current) return
    if (signedIn) setColourSaveIdx(i); else returnToSwatch(i)
  }
  const closeSaveColour = () => {
    ctxReturnRef.current = colourSaveIdx
    setColourSaveIdx(null)
  }
  const chooseColourProject = (project) => {
    const hex = String(adjusted[colourSaveIdx] || '').toUpperCase()
    try {
      const { added } = saveColourToProject(project.id, hex, columnNames[colourSaveIdx])
      if (added) sayProjectKept(toast, `Saved ${hex} to ${project.name}.`, 'success')
      else toast?.(`${hex} is already in ${project.name}.`, 'info')
    } catch (err) {
      toast?.(err?.message || 'Couldn’t save that colour', 'error')
    }
    closeSaveColour()
  }

  // Opening a column's tints or colour values from the "..." menu: the menu
  // closes without sending focus back to "..." (closeCtxMenu would), and focus
  // goes into the panel instead, with the panel named for a screen reader. This
  // runs after the layout effects above, so nothing takes focus back from it.
  const openColPanel = (kind, i) => {
    panelOpenerRef.current = 'more'
    setCtxMenu(null)
    if (kind === 'tints') setTintsIdx(i); else if (kind === 'match') setColPanel({ kind: 'match', i }); else setValuesIdx(i)
  }
  useEffect(() => {
    if (!colPanel) return
    const panel = columnRefs.current[colPanel.i]?.querySelector('.plb-tintpop')
    panel?.querySelector('.plb-pop-x')?.focus({ preventScroll: true })
    const hex = String(adjusted[colPanel.i] || '').toUpperCase()
    setLiveMsg(colPanel.kind === 'values' ? `Colour values for ${hex}` : colPanel.kind === 'match' ? `Nearest named colours for ${hex}` : `Tints of ${hex}`)
  // Only a newly opened panel moves focus; the colours behind an open one can
  // change without it grabbing focus again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colPanel])

  const toggleLock = (i) => {
    setLocked(prev => {
      const next = new Set(prev)
      if (next.has(i)) { next.delete(i); setLiveMsg(`Colour ${i + 1} unlocked`) }
      else { next.add(i); setLiveMsg(`Colour ${i + 1} locked`) }
      return next
    })
  }

  // Swap in the direction explicitly chosen by the user. Roles are positional,
  // locks travel with their colours, and swapping across position zero updates
  // the visible seed so the toolbar never describes a different first swatch.
  const swapCols = (i, direction) => {
    const j = direction === 'left' ? i - 1 : i + 1
    if (j < 0 || j >= colors.length || j === i) return
    const nextFirst = i === 0 ? colors[j] : j === 0 ? colors[i] : null
    setColors(prev => { const n = [...prev]; [n[i], n[j]] = [n[j], n[i]]; return n })
    setLocked(prev => {
      const next = new Set(prev)
      const a = next.has(i), b = next.has(j)
      next.delete(i); next.delete(j)
      if (a) next.add(j)
      if (b) next.add(i)
      return next
    })
    if (nextFirst) { setSeed(nextFirst); setSeedInput(nextFirst) }
    setLiveMsg(`Colour swapped ${direction}`)
  }

  // Drag-reorder: full splice move (not a swap) so the whole row shifts to
  // close the gap, matching how the columns visually reflow. Locks travel
  // with their colour.
  const moveCol = (from, to) => {
    if (from == null || to == null || from === to) return
    setColors(prev => { const n = [...prev]; const [c] = n.splice(from, 1); n.splice(to, 0, c); return n })
    setLocked(prev => {
      const flags = colors.map((_, k) => prev.has(k))
      const [f] = flags.splice(from, 1)
      flags.splice(to, 0, f)
      const next = new Set()
      flags.forEach((v, k) => { if (v) next.add(k) })
      return next
    })
    // The seed is the first colour, so a move across position zero changes it.
    if (from === 0 || to === 0) {
      const order = [...colors]
      const [c] = order.splice(from, 1)
      order.splice(to, 0, c)
      if (order[0]) { setSeed(order[0]); setSeedInput(order[0]) }
    }
    setLiveMsg(`Colour moved to position ${to + 1}`)
  }

  // `viaMenu` is for the phone sheet, whose rows give no click event to read.
  const removeCol = (i, event, viaMenu = false) => {
    if (colors.length <= 2) { toast?.('A palette needs at least two colours', 'error'); return }
    if (outIdx != null) return // let the current close animation finish first
    const keyboard = event?.detail === 0
    const fromMenu = viaMenu || event?.currentTarget?.closest?.('.plb-ctx') != null
    if (!keyboard && !fromMenu) document.activeElement?.blur()
    setTintsIdx(null); setPickerIdx(null); setCtxMenu(null); setSwapIdx(null); setToolsIdx(null)
    const drop = () => {
      // The next swatch slides into this slot; the last one hands back to the one before.
      if (fromMenu) ctxReturnRef.current = Math.min(i, colors.length - 2)
      else if (keyboard) removeFocusRef.current = Math.min(i, colors.length - 2)
      setColors(prev => prev.filter((_, k) => k !== i))
      // Removing the first colour makes the next one first, and the seed follows it.
      if (i === 0 && colors[1]) { setSeed(colors[1]); setSeedInput(colors[1]) }
      setLocked(prev => {
        const next = new Set()
        prev.forEach(k => { if (k < i) next.add(k); else if (k > i) next.add(k - 1) })
        return next
      })
      setOutIdx(null)
      setLiveMsg('Colour removed')
    }
    // Slide the swatch closed first (reverse of the grow-in), then splice it out.
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) { drop(); return }
    setOutIdx(i)
    clearTimeout(outTimer.current)
    outTimer.current = setTimeout(drop, 300)
  }

  // Single insert path for the Add block AND the click-between gaps — gates
  // the caps, shifts locks right, and flags the slot for the grow-in animation.
  const insertAt = (idx, hex) => {
    if (colors.length >= HARD_MAX) { toast?.(`Palettes max out at ${HARD_MAX} colours`, 'error'); return false }
    if (!isPro && colors.length >= PRO_MAX) {
      // The picture carries the colour being added: the free eight, then this one on the Pro side.
      const modal = { eyebrow: 'Pro palettes', seed: shownSeed, colors: [...colors.slice(0, idx), hex, ...colors.slice(idx)], limit: PRO_MAX, max: HARD_MAX, dismissLabel: 'Undo' }
      if (catching) {
        openProModal({ gate: 'palette-colour-cap', title: `Room for ${HARD_MAX} colours`, subtitle: `Your ${colors.length} colours stay as they are. Pro takes a palette up to ${HARD_MAX}.`, ...modal })
        return false
      }
      // Try first: the colour is added, and the catch asks whether to keep it.
      catchSnap.current = { colors, locked, harmony }
      setCatching(true)
      tryPro({ gate: 'palette-colour-cap', title: `Keep all ${colors.length + 1} colours`, subtitle: `Pro takes a palette up to ${HARD_MAX} colours.`, modal }, rollBackTrial)
    }
    setColors(prev => { const n = [...prev]; n.splice(idx, 0, hex); return n })
    setLocked(prev => {
      const next = new Set()
      prev.forEach(k => next.add(k >= idx ? k + 1 : k))
      return next
    })
    flashIn(idx)
    setLiveMsg('Colour added')
    return true
  }

  const addCol = () => {
    const [h] = hexToHsl(colors[colors.length - 1])
    insertAt(colors.length, normaliseHex(hslToHex((h + 40) % 360, 62, 58)) || DEFAULT_SEED)
  }
  const insertBetween = (i) => insertAt(i + 1, midColor(colors[i], colors[Math.min(i + 1, colors.length - 1)]))

  // Batch insert for the gap right-click menu — computes and splices all `n`
  // evenly-spaced steps in ONE pass. Deliberately NOT a loop over insertAt:
  // insertAt reads colors.length from the render closure and would re-check a
  // stale length on each call, and would re-mid the ORIGINAL pair each time
  // instead of producing evenly-spaced steps between the two neighbours.
  // Enforces both caps itself rather than relying on insertAt.
  const insertBetweenMany = (i, n) => {
    const hardRoom = HARD_MAX - colors.length
    if (n > hardRoom) { toast?.(`Palettes max out at ${HARD_MAX} colours`, 'error'); return }
    const ceiling = isPro ? HARD_MAX : PRO_MAX
    const room = ceiling - colors.length
    if (n > room) {
      openProModal({ gate: 'palette-colour-cap', eyebrow: 'Pro palettes', title: `Room for ${HARD_MAX} colours`, subtitle: `Your ${colors.length} colours stay as they are. Pro takes a palette up to ${HARD_MAX}.`, colors, limit: PRO_MAX, max: HARD_MAX })
      return
    }
    const a = colors[i]
    const b = colors[Math.min(i + 1, colors.length - 1)]
    const at = i + 1
    const steps = Array.from({ length: n }, (_, k) => stepColor(a, b, (k + 1) / (n + 1)))
    setColors(prev => { const next = [...prev]; next.splice(at, 0, ...steps); return next })
    setLocked(prev => {
      const next = new Set()
      prev.forEach(k => next.add(k >= at ? k + n : k))
      return next
    })
    flashIn(Array.from({ length: n }, (_, k) => at + k))
    setLiveMsg(`${n} colour${n === 1 ? '' : 's'} added`)
  }

  const setColorAt = (i, hex) => {
    setColors(prev => prev.map((c, k) => (k === i ? hex : c)))
    if (i === 0) { setSeed(hex); setSeedInput(hex) }
    // Hand-editing a value diverges from any active paid/brand system. For free
    // users, snap the visible System back to a free default so a brand's paid
    // system can't linger as a backdoor into the paid engine on the next regen.
    const sys = resolveSystem(harmony)
    if (sys !== harmony) setHarmony(sys)
  }

  // Per-colour HCT editing is a Pro tool — free users get the upgrade modal
  // instead of the picker; Pro users toggle the picker open on that column.
  const openHctPicker = (i) => {
    if (ctxMenu) closeCtxMenu(i)
    if (pickerIdx !== i && ADJUST_FIELDS.some(f => adjust[f.key] !== 0)) {
      const before = boardNow()
      setHistory(prev => {
        const signature = paletteSignature(before)
        const next = [before, ...prev.filter(entry => paletteSignature(entry) !== signature)].slice(0, HISTORY_MAX)
        try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)) } catch { /* quota / disabled */ }
        return next
      })
      setColors(adjusted)
      setAdjust(ZERO_ADJUST)
      if (!locked.has(0)) { setSeed(adjusted[0]); setSeedInput(adjusted[0]) }
      setLiveMsg('Adjustments applied to every colour so you can edit this one.')
    }
    setTintsIdx(null); setPickerIdx(p => (p === i ? null : i))
  }

  // Markers for the first `n` ranked candidates, most dominant first. Each
  // marker's colour is read back from the source at its own position, so what it
  // reports is what is under it (the engine's colour is a cluster average).
  const markersFromRanked = (ranked, n, src) => {
    const picks = pickPalette(ranked, n)
    return picks.map(c => ({ x: c.x, y: c.y, hex: sampleSourcePixel(src, c.x, c.y) || c.hex, from: c.rank }))
  }
  const colourWord = (n) => `${n} colour${n === 1 ? '' : 's'}`

  // Show the markers for `ranked` at `want` colours. `fresh` marks a new
  // extraction: the markers mount afresh and play their fade-in once; a mood or
  // count change swaps them in place.
  const placeMarkers = (ranked, want, { fresh = false } = {}) => {
    const points = markersFromRanked(ranked, want, imgSourceRef.current)
    setImgPoints(points)
    setImgActive(null)
    setImgFew(points.length < want ? points.length : 0)
    setImgMax(false)
    setImgIntro(fresh)
    if (fresh) setImgEpoch(n => n + 1)
    return points
  }

  // Load a photo into the dialog. The first photo shows at once and its colours
  // follow; a second keeps the first on screen until its own colours are ready.
  // A file that cannot be used leaves what is on screen exactly as it was and
  // says why. A newer load (or Remove photo) makes an older one stand down.
  const loadImageFile = async (file, sample = null) => {
    if (!file) return
    setImgError('')
    const heic = IMG_HEIC.test(file.name || '') || /^image\/hei[cf]/i.test(file.type)
    if (!file.type.startsWith('image/') && !heic) { showImageError(`That file isn’t an image. Choose a ${IMG_FORMATS}.`); return }
    if (file.size > IMG_MAX_MB * 1024 * 1024) {
      showImageError(`That photo is ${Math.ceil(file.size / 1048576)} MB. Choose one under ${IMG_MAX_MB} MB.`); return
    }
    const seq = ++imgLoadSeq.current
    const stale = () => seq !== imgLoadSeq.current
    setImgLoading(true)
    setImgStatus('Finding colours…')
    let loaded
    try {
      loaded = await loadImageData(file)
    } catch {
      if (!stale()) {
        setImgLoading(false); setImgStatus('')
        showImageError(heic
          ? 'This browser can’t open HEIC photos. Save it as JPG or PNG and try again.'
          : 'We couldn’t read that file. It looks damaged or isn’t a readable image. Try another.')
      }
      return
    }
    const { data, source, url, aspect } = loaded
    if (stale()) { URL.revokeObjectURL(url); return }
    // An image with nothing visible in it is refused before it is shown, so it
    // never flashes up and is gone again.
    if (visibleShare(data) < MIN_VISIBLE_SHARE) {
      URL.revokeObjectURL(url)
      setImgLoading(false); setImgStatus('')
      showImageError(NO_COLOURS)
      return
    }
    const ratio = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 10
    const first = !imgSourceRef.current
    if (first) {
      // The photo goes up before its colours are worked out.
      imgDataRef.current = data
      imgSourceRef.current = source
      setImgClusters([]); setImgPoints([]); setImgActive(null)
      setImgAspect(ratio)
      setImgSrc(url)
    }
    await nextPaint()
    if (stale()) { if (!first) URL.revokeObjectURL(url); return }
    const found = clusterImage(data, { count: PRO_MAX })
    // A single flat colour is not refused: it comes back as one marker, with the
    // "only 1 distinct colour" note. Only an image with nothing visible is.
    if (found.status === 'transparent' || found.status === 'empty') {
      if (first) {
        imgDataRef.current = null; imgSourceRef.current = null
        setImgSrc(''); setImgAspect(16 / 10)
      } else {
        URL.revokeObjectURL(url)
      }
      setImgLoading(false); setImgStatus(''); showImageError(NO_COLOURS)
      return
    }
    const ranked = rankClusters(found.clusters, { mood: moodArg(imgMoodRef.current), limit: IMG_CANDIDATES })
    imgDataRef.current = data
    imgSourceRef.current = source
    setImgClusters(found.clusters)
    if (!first) { setImgAspect(ratio); setImgSrc(url) }
    setImgSample(sample)
    const points = placeMarkers(ranked, imgWantRef.current, { fresh: true })
    setImgLoading(false)
    setImgStatus(`${colourWord(points.length)} found`)
    imgFocusFirst.current = true
  }
  // The window-level paste and drop handlers below outlive a render; they call
  // the latest loader through this.
  useLayoutEffect(() => { loadImageFileRef.current = loadImageFile })

  const onImageFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    loadImageFile(file)
  }

  // A sample tile: fetched, wrapped as a File and loaded like a chosen photo.
  const loadSample = async (sample) => {
    setImgError('')
    setImgLoading(true)
    setImgStatus('Finding colours…')
    try {
      const res = await fetch(sample.src)
      const blob = res.ok ? await res.blob() : null
      if (!blob || !blob.type.startsWith('image/')) throw new Error('sample')
      await loadImageFile(new File([blob], sample.file, { type: blob.type }), sample)
    } catch {
      setImgLoading(false); setImgStatus('')
      showImageError('Couldn’t load this photo. Try again')
    }
  }

  // Back to the photo's own picks for the current mood and count.
  const autoExtractImage = () => {
    if (!imgSourceRef.current) return
    placeMarkers(imgRanked, imgWant)
    setImgStatus('Points reset')
  }

  // Remove photo: back to the empty dialog, with focus on the way back in.
  const clearImage = () => {
    imgLoadSeq.current += 1
    imgDataRef.current = null
    imgSourceRef.current = null
    setImgSrc(''); setImgPoints([]); setImgClusters([]); setImgActive(null)
    setImgError(''); setImgAspect(16 / 10); setImgSample(null)
    setImgFew(0); setImgMax(false); setImgIntro(false); setImgLoading(false); setImgStatus('Photo removed')
    requestAnimationFrame(() => imageDialogRef.current?.querySelector('.plb-imgchoose')?.focus())
  }

  // Take marker `i` off. The count follows what is left, so a later mood change
  // or Reset points keeps it.
  const removeImagePoint = (i) => {
    const left = imgPoints.length - 1
    setImgPoints(prev => prev.filter((_, k) => k !== i))
    setImgActive(a => (a == null || a === i ? null : a > i ? a - 1 : a))
    setImgWant(Math.max(2, left)); setImgFew(0); setImgMax(false); setImgIntro(false)
    setImgStatus(`Removed colour ${i + 1}. ${colourWord(left)} left`)
  }

  // The best-ranked colour the markers do not already cover, to be offered by "+".
  const imgNext = imgSrc && imgPoints.length < IMG_POINT_MAX
    ? nextCandidate(imgRanked.filter(c => !imgPoints.some(p => p.from === c.rank)), imgPoints.map(p => p.hex))
    : null

  // "+" adds that colour at its own place in the picture, so a new marker never
  // lands on top of one.
  const addImagePoint = () => {
    const src = imgSourceRef.current
    if (!src || !imgNext) return
    const at = imgPoints.length
    setImgPoints(prev => [...prev, { x: imgNext.x, y: imgNext.y, hex: sampleSourcePixel(src, imgNext.x, imgNext.y) || imgNext.hex, from: imgNext.rank }])
    setImgActive(at)
    setImgWant(at + 1); setImgFew(0); setImgMax(false); setImgIntro(false)
  }
  // "−" drops the marker whose colour covers the least of the image. The share
  // is measured from where the marker is now, so a marker that has been moved
  // is judged by its new colour, and a tie goes to the later marker.
  const dropWeakestImagePoint = () => {
    if (imgPoints.length <= 2) return
    const shares = imgDataRef.current ? colourShares(imgDataRef.current, imgPoints.map(p => p.hex)) : []
    let least = imgPoints.length - 1
    shares.forEach((s, i) => { if (s < shares[least]) least = i })
    removeImagePoint(least)
  }

  // The Colours stepper. With a photo it adds or drops a marker; before one it
  // sets how many the first extraction finds.
  const stepImageCount = (d) => {
    if (!imgSrc) { setImgWant(w => Math.min(IMG_POINT_MAX, Math.max(2, w + d))); return }
    if (d > 0) addImagePoint()
    else dropWeakestImagePoint()
  }

  // A new mood re-ranks the clusters already found; nothing is read again.
  const changeImageMood = (id) => {
    setImgMood(id)
    if (!imgSourceRef.current || !imgClusters.length) return
    const ranked = rankClusters(imgClusters, { mood: moodArg(id), limit: IMG_CANDIDATES })
    const points = placeMarkers(ranked, imgWant)
    setImgStatus(`${MOOD_OPTIONS.find(m => m.id === id)?.label || id}: ${colourWord(points.length)}`)
  }

  // Put marker `idx` at a normalised position and re-sample it at source
  // resolution. The single write path — drag, keyboard nudge and the +
  // button all come through here, so they cannot drift apart.
  const placeImagePoint = useCallback((idx, x, y) => {
    const src = imgSourceRef.current
    if (idx == null || !src) return
    const cx = Math.min(1, Math.max(0, x))
    const cy = Math.min(1, Math.max(0, y))
    const hex = sampleSourcePixel(src, cx, cy)
    setImgPoints(prev => prev.map((p, i) => (i === idx ? { x: cx, y: cy, hex: hex || p.hex, from: null } : p)))
  }, [])

  // Drag a picker point across the image; re-sample the pixel under it live.
  const moveImagePoint = useCallback((clientX, clientY) => {
    const idx = imgDragIdx.current
    const stage = imgStageRef.current
    if (idx == null || !stage) return
    const r = stage.getBoundingClientRect()
    placeImagePoint(idx, (clientX - r.left) / r.width, (clientY - r.top) / r.height)
  }, [placeImagePoint])

  // Keyboard parity: a marker can be focused and moved without a pointer. The
  // step is a fraction of the DISPLAYED image (1%, Shift 5%), because a step of
  // one source pixel is a fraction of a screen pixel on a large photo.
  const nudgeImagePoint = (idx, dx, dy) => {
    const p = imgPoints[idx]
    if (!p) return
    setImgActive(idx)
    placeImagePoint(idx, p.x + dx, p.y + dy)
  }

  const onImagePointKey = (e, i) => {
    const step = e.shiftKey ? 0.05 : 0.01
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const move = moves[e.key]
    if (!move) return
    e.preventDefault()
    nudgeImagePoint(i, move[0], move[1])
  }

  // A tap on the photo adds a marker there and starts dragging it, so a press
  // and slide places and then fine-tunes in one gesture. A press on an existing
  // marker is that marker's own (onImagePointDown).
  const onImageStageDown = (e) => {
    if (e.button > 0 || e.target.closest?.('.plb-imgpoint')) return
    const src = imgSourceRef.current
    const stage = imgStageRef.current
    if (!src || !stage || imgLoading) return
    e.preventDefault()
    if (imgPoints.length >= IMG_POINT_MAX) { setImgMax(true); return }
    const r = stage.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    const hex = sampleSourcePixel(src, x, y)
    if (!hex) { setImgStatus('That spot is transparent. Try another.'); return }
    const at = imgPoints.length
    imgDragIdx.current = at
    setImgPoints(prev => [...prev, { x, y, hex, from: null }])
    setImgActive(at)
    setImgWant(at + 1); setImgFew(0); setImgMax(false); setImgIntro(false)
  }

  const onImagePointDown = (e, i) => {
    e.preventDefault()
    imgDragIdx.current = i
    setImgActive(i)
  }

  // Focus, not click, arms the loupe for a keyboard user. Not when the focus is
  // the dialog's own move onto marker 1 after a load.
  const onImagePointFocus = (i) => { if (!imgSilentFocus.current) setImgActive(i) }

  // After an extraction, focus goes to marker 1 without arming the loupe.
  useEffect(() => {
    if (!imgFocusFirst.current || !imgPoints.length) return
    imgFocusFirst.current = false
    const first = imgStageRef.current?.querySelector('.plb-imgpoint')
    if (!first) return
    imgSilentFocus.current = true
    first.focus({ preventScroll: true })
    imgSilentFocus.current = false
  }, [imgPoints])

  // The fade-in belongs to the extraction only; it is switched off once played
  // so a marker added later does not replay it.
  useEffect(() => {
    if (!imgIntro) return undefined
    const t = setTimeout(() => setImgIntro(false), 700)
    return () => clearTimeout(t)
  }, [imgIntro, imgEpoch])

  // Ctrl/Cmd+V. With the dialog open an image on the clipboard loads and
  // anything else says so. With it closed, an image pasted outside a field opens
  // the dialog on that image.
  useEffect(() => {
    const imageFrom = (list) => Array.from(list || []).find(f => f.type.startsWith('image/'))
    const onPaste = (e) => {
      const data = e.clipboardData
      const file = imageFrom(data?.files)
        || imageFrom(Array.from(data?.items || []).filter(it => it.kind === 'file').map(it => it.getAsFile()).filter(Boolean))
      if (imgOpen) {
        e.preventDefault()
        if (file) loadImageFileRef.current?.(file)
        else showImageError('Nothing to paste. Copy an image first.')
        return
      }
      if (!file || !FROM_IMAGE_LIVE) return
      const t = e.target
      if (t instanceof Element && t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return
      if (document.querySelector('[aria-modal="true"]')) return
      e.preventDefault()
      closeAllMenus()
      setImgOpen(true)
      loadImageFileRef.current?.(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [imgOpen, closeAllMenus, showImageError])

  // While the dialog is open a file dropped anywhere is kept out of the
  // browser's own handling (which would navigate to it and throw the palette
  // away). A drop inside the dialog loads the image.
  useEffect(() => {
    if (!imgOpen) return undefined
    const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files')
    const onDragOver = (e) => { if (hasFiles(e)) e.preventDefault() }
    const onDrop = (e) => {
      if (!hasFiles(e)) return
      const handled = e.defaultPrevented
      e.preventDefault()
      if (!handled && imageDialogRef.current?.contains(e.target)) loadImageFileRef.current?.(e.dataTransfer.files?.[0])
    }
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [imgOpen, imageDialogRef])

  useEffect(() => {
    if (!imgSrc) return
    const onMove = (e) => { if (imgDragIdx.current != null) { e.preventDefault(); moveImagePoint(e.clientX, e.clientY) } }
    const onUp = () => { imgDragIdx.current = null }
    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [imgSrc, moveImagePoint])

  // ── The loupe ────────────────────────────────────────────────────────────
  //
  // The picker needs a large zoomed-in view so you can see exactly which pixel
  // you are selecting. Five markers over a ~400px preview of a 4000px photo means
  // one marker covers roughly a hundred source pixels, so "which one am I on"
  // was genuinely unanswerable.
  //
  // References (Mobbin): Alan's crop screen parks its magnifier in a FIXED
  // CORNER with a crosshair at the centre rather than floating it under the
  // finger — a loupe that follows the pointer covers the thing it is
  // magnifying, which is the failure mode a first attempt always ships.
  // Shopee's ring loupe is the reason for a thick neutral rim: it has to read
  // over any photograph, light or dark. beehiiv's web colour picker is why the
  // hex sits ON the loupe rather than across the panel — the value and the
  // pixel are one piece of information and get read together.
  //
  // The corner is chosen per-frame, opposite the marker, so the loupe never
  // sits on top of the region being sampled.
  const LOUPE_PX = 13          // source pixels across the loupe (odd: one true centre)
  const drawLoupe = useCallback(() => {
    const cv = imgLoupeRef.current
    const src = imgSourceRef.current
    const p = imgActive != null ? imgPoints[imgActive] : null
    if (!cv || !src || !p) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const size = cv.width                       // backing store is square
    const cell = size / LOUPE_PX
    const { px, py } = sourcePixel(src, p.x, p.y)
    const half = (LOUPE_PX - 1) / 2
    ctx.clearRect(0, 0, size, size)
    // Nearest-neighbour: a smoothed loupe is a picture of an interpolation,
    // not of the pixels, and the whole point is to show the pixels.
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(src, px - half, py - half, LOUPE_PX, LOUPE_PX, 0, 0, size, size)
    // The sampled neighbourhood (the marker reports its mean), outlined in both
    // inks so it survives any photo under it — a single white box vanishes on a
    // white pixel, which is exactly the pixel a user is most likely to be hunting for.
    const radius = sampleRadius(src.width, src.height)
    const x0 = (half - radius) * cell
    const span = (2 * radius + 1) * cell
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(0,0,0,.75)'
    ctx.strokeRect(x0 - 1.5, x0 - 1.5, span + 3, span + 3)
    ctx.lineWidth = 2
    ctx.strokeStyle = '#fff'
    ctx.strokeRect(x0 - 1, x0 - 1, span + 2, span + 2)
  }, [imgActive, imgPoints])

  useEffect(() => { drawLoupe() }, [drawLoupe])
  // Release the preview object URL when the picker unmounts.
  useEffect(() => () => { if (imgSrc) URL.revokeObjectURL(imgSrc) }, [imgSrc])

  // Putting the picks on the board — free, no login (saving is gated
  // elsewhere). The dialog is told what each button will do before it is
  // pressed: Replace keeps locked colours in their slots and trims the picks to
  // what the ceiling leaves; Add appends as many as there is room for.
  const imgPicks = imgPoints.map(p => p.hex)
  const imgCeiling = isPro ? HARD_MAX : PRO_MAX
  const imgPlan = placePicks(colors, [...locked], imgPicks, imgCeiling)
  const imgAddRoom = Math.max(0, imgCeiling - colors.length)

  const applyImagePalette = (mode) => {
    if (imgPicks.length < 2) return
    let done
    if (mode === 'add') {
      // A free board at its ceiling is told what Pro holds instead of being refused.
      if (!isPro && imgAddRoom <= 0 && colors.length < HARD_MAX) {
        openProModal({ gate: 'palette-colour-cap', eyebrow: 'Pro palettes', title: `Room for ${HARD_MAX} colours`, subtitle: `Your ${colors.length} colours stay as they are. Pro takes a palette up to ${HARD_MAX}.`, colors, limit: PRO_MAX, max: HARD_MAX })
        return
      }
      const add = appendPicks(colors, imgPicks, imgCeiling)
      if (!add.used) return
      done = applyPalette(
        add.colours,
        `Added ${colourWord(add.used)} from your photo · Undo is available`,
        { replace: true, locks: locked, append: true },
      )
    } else {
      done = applyPalette(
        imgPlan.colours,
        `Palette replaced with ${colourWord(imgPlan.used)} from your photo · Undo is available`,
        { replace: true, locks: imgPlan.locked },
      )
    }
    if (!done) {
      showImageError('Couldn’t apply these colours. Move a point onto a colour and try again.')
      return
    }
    setImgError('')
    setImgOpen(false)
  }

  // Apply a whole ready-made palette (variation or brand). Resets the adjust
  // lens — the incoming colours ARE the new baseline. Locked slots survive.
  // Returns true once the apply has gone through, false when fewer than two valid
  // colours remain and nothing changed, so a caller can skip its own bookkeeping
  // for an apply that never happened.
  // `quiet` keeps the screen-reader announcement but skips the toast: inside
  // the Suggested tab the applied card's tick already shows it, and on a phone
  // the toast would sit over the sheet's cards.
  // `replace` makes the board exactly `hexes`, in order: no old colours kept
  // past the end, locks cleared unless `locks` says which slots stay locked. The
  // board it replaces goes into the history first, so one Undo brings it back.
  // `locks` (replace only) is the set of locked slots the new board starts with,
  // in place of none. `append` marks a replace that only adds columns to the
  // end of the board, so the adjust lens and the seed are left alone.
  const applyPalette = (hexes, msg, { quiet = false, replace = false, locks = null, append = false } = {}) => {
    setColPanel(null)
    const next = hexes.map(c => normaliseHex(c)).filter(Boolean).slice(0, HARD_MAX)
    if (next.length < 2) return false
    if (replace) {
      const before = boardNow()
      setHistory(prev => {
        const signature = paletteSignature(before)
        const next2 = [before, ...prev.filter(entry => paletteSignature(entry) !== signature)].slice(0, HISTORY_MAX)
        try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next2)) } catch { /* quota / disabled */ }
        return next2
      })
      setColors(next)
      setLocked(locks || new Set())
    } else {
      setColors(prev => {
        const out = next.length >= prev.length ? next : [...next, ...prev.slice(next.length)]
        return out.map((c, i) => (locked.has(i) && prev[i] ? prev[i] : c))
      })
    }
    if (!append) {
      setAdjust(ZERO_ADJUST)
      if (replace || !locked.has(0)) { setSeed(next[0]); setSeedInput(next[0]) }
    }
    if (msg) { setLiveMsg(msg); if (!quiet) toast?.(msg) }
    return true
  }

  const resetPalette = () => {
    setColPanel(null)
    const current = {
      colors: [...colors],
      seed,
      seedInput,
      harmony,
      locked: [...locked],
      adjust: { ...adjust },
      vision,
      showContrast,
      importedGalleryId,
      preImport: trialSnap,
      importedSig: importedSigRef.current,
      // eslint-disable-next-line react-hooks/purity -- False positive: stamps a snapshot in a handler, never during render.
      at: Date.now(),
    }
    // Reset puts the settings back to default and randomises the colour. So the
    // settings go back to DEFAULT_SYSTEM with
    // the lens at zero, and the COLOURS are a fresh draw from the same engine
    // the Randomise button uses — not a return to the fixed #4338E0 board, and
    // not the paid analogous system this used to rebuild under a free label.
    // The pre-reset board is pushed into vs-palette-history just below and
    // `undoPalette` still restores it, so re-randomising costs nothing.
    const fresh = defaultPaletteBoard()
    const defaults = fresh.colors
    const baseline = {
      colors: defaults,
      seed: fresh.seed,
      seedInput: fresh.seed,
      harmony: DEFAULT_SYSTEM,
      locked: [],
      adjust: ZERO_ADJUST,
      vision: 'normal',
      showContrast: false,
      importedGalleryId: null,
    }
    // Settings, not colours. Two resets never produce the same board now, so
    // comparing whole boards could never be true again and the double-click
    // guard below would have been silently dead. See isDefaultSettings.
    const defaultPalette = isDefaultSettings(current)
    // Preserve the first meaningful pre-reset snapshot when Reset is pressed
    // repeatedly. Without this guard, a defensive double-click replaces the
    // recoverable state with an already-reset board.
    if (!resetSnapshot || !defaultPalette) {
      setResetSnapshot({
        before: current,
        baseline,
      })
    }
    setHistory(prev => {
      const signature = paletteSignature(current)
      const withoutDuplicate = prev.filter((entry) => paletteSignature(entry) !== signature)
      const next = [current, ...withoutDuplicate].slice(0, HISTORY_MAX)
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)) } catch { /* quota / disabled */ }
      return next
    })
    setColors(defaults)
    setSeed(fresh.seed)
    setSeedInput(fresh.seed)
    setHarmony(DEFAULT_SYSTEM)
    setLocked(new Set())
    setAdjust(ZERO_ADJUST)
    setVision('normal')
    setShowContrast(false)
    setImportedGalleryId(null)
    setTrialSnap(null)
    importedSigRef.current = null
    setTintsIdx(null)
    setPickerIdx(null)
    setCtxMenu(null)
    setPreview(null)
    setVarBase(null)
    setPanelApplied(null)
    setTrialSnap(null)
    closeAllMenus()
    setLiveMsg('Settings reset to the default system, with a new random palette')
    toast?.('Palette reset · Undo is available')
  }


  // ── Redo (the drawn tray has both). Undo pushes the board it leaves onto
  // this stack; redo restores it. Any other change to the board empties it.
  const [redoStack, setRedoStack] = useState([])
  const restoringRef = useRef(null)
  const boardSettings = () => ({
    colors: [...colors], seed, seedInput, harmony, locked: [...locked], adjust: { ...adjust },
    vision, showContrast, importedGalleryId,
  })
  // eslint-disable-next-line react-hooks/purity -- False positive: stamps a snapshot in a handler, never during render.
  const boardNow = () => ({ ...boardSettings(), at: Date.now() })
  const applySnapshot = (h) => {
    setColPanel(null)
    const restored = h.colors.slice(0, freeCap())
    setColors(restored)
    setSeed(h.seed || restored[0])
    setSeedInput(h.seedInput || h.seed || restored[0])
    setHarmony(freeSystem(h.harmony))
    setLocked(new Set(h.locked || []))
    setAdjust({ ...(h.adjust || ZERO_ADJUST) })
    setVision(h.vision || 'normal')
    setShowContrast(Boolean(h.showContrast))
    setImportedGalleryId(h.importedGalleryId || null)
  }
  const currentSig = paletteSignature(boardSettings())
  useEffect(() => {
    // A change that is not the restore itself ends the redo line.
    if (restoringRef.current && restoringRef.current === currentSig) { restoringRef.current = null; return }
    setRedoStack((stack) => (stack.length ? [] : stack))
  }, [currentSig])
  const redoPalette = () => {
    const next = redoStack[redoStack.length - 1]
    if (!next) return
    setRedoStack((stack) => stack.slice(0, -1))
    restoringRef.current = paletteSignature(next)
    restoredSigRef.current = paletteSignature(next)
    applySnapshot(next)
    setLiveMsg('Palette change redone')
  }
  const canRedo = redoStack.length > 0
  const undoPalette = () => {
    setColPanel(null)
    const leaving = boardNow()
    setRedoStack((stack) => [...stack, leaving])
    const markRestore = (target) => { restoringRef.current = paletteSignature(target) }
    if (resetSnapshot) {
      const current = {
        colors, seed, seedInput, harmony, locked: [...locked], adjust, vision,
        showContrast, importedGalleryId,
      }
      const editedAfterReset = paletteSignature(current) !== paletteSignature(resetSnapshot.baseline)
      const target = editedAfterReset ? resetSnapshot.baseline : resetSnapshot.before
      markRestore(target)
      setColors(target.colors)
      setSeed(target.seed || target.colors[0])
      setSeedInput(target.seedInput || target.seed || target.colors[0])
      setHarmony(target.harmony || DEFAULT_SYSTEM)
      setLocked(new Set(target.locked || []))
      setAdjust({ ...(target.adjust || ZERO_ADJUST) })
      setVision(target.vision || 'normal')
      setShowContrast(Boolean(target.showContrast))
      setImportedGalleryId(target.importedGalleryId || null)
      setTrialSnap(target.preImport || null)
      importedSigRef.current = target.importedSig || null
      setResetSnapshot(null)
      if (editedAfterReset) {
        const editedSignature = paletteSignature(current)
        setHistory(prev => {
          const next = prev.filter(entry => paletteSignature(entry) !== editedSignature)
          try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)) } catch { /* quota / disabled */ }
          return next
        })
      }
      setLiveMsg('Palette state restored')
      toast?.('Palette state restored')
      return
    }
    const entry = previousBoard(history, boardSettings(), paletteSignature)
    if (!entry) { setRedoStack((stack) => stack.slice(0, -1)); return }
    markRestore(entry)
    restoredSigRef.current = paletteSignature(entry)
    const restored = entry.colors.slice(0, freeCap())
    setColors(restored)
    setSeed(entry.seed || restored[0])
    setSeedInput(entry.seedInput || entry.seed || restored[0])
    setHarmony(freeSystem(entry.harmony))
    setAdjust({ ...(entry.adjust || ZERO_ADJUST) })
    setLocked(new Set(entry.locked || []))
    setVision(entry.vision || 'normal')
    setShowContrast(Boolean(entry.showContrast))
    setImportedGalleryId(entry.importedGalleryId || null)
    setLiveMsg('Last palette restored')
    toast?.('Last palette restored')
  }

  const openVariationGate = () => openProModal({ gate: 'palette-variation-apply', eyebrow: 'Pro colour tools', title: 'Use any variation of your palette', subtitle: `Pro opens all ${variations.length}, ready to apply in one press.` })
  // The board as it was before the first apply from EITHER panel. Moving from
  // one row to another (in Suggest, in Explore, or across them) never replaces it,
  // so going back always lands on the user's own palette. This only reads the
  // stored one (or builds the candidate); `keepPanelSnap` stores it once an apply
  // has gone through, so an apply that is refused never leaves a snapshot behind.
  const panelSnap = () => trialSnap
    || { colors: [...colors], adjust: { ...adjust }, seed, seedInput, harmony, before: paletteScore, mine: adjusted }
  const keepPanelSnap = (snap) => { setTrialSnap(snap) }
  // True when applying `hexes` would leave the board exactly as it is.
  const isNoopApply = (hexes) => hexes.map(c => normaliseHex(c)).filter(Boolean).join(',') === colors.join(',') && !ADJUST_FIELDS.some(f => adjust[f.key] !== 0)
  const pickVariation = (v, gated) => {
    if (gated) { openVariationGate(); return }
    // The applied card is a toggle: pressing it again puts the user's palette back.
    if (panelApplied?.kind === 'variation' && panelApplied.id === v.id) { revertTrial(); return }
    if (isNoopApply(v.colors)) return
    const snap = panelSnap()
    if (!applyPalette(v.colors, `Applied variation: ${v.label}`, { quiet: true })) return
    keepPanelSnap(snap)
    // Keep the frozen list across this apply, so the panel shows the same
    // variations with this one ticked instead of rotating to a fresh set. The
    // flag swallows the next invalidation, so it is set only once the apply is
    // certain; after a refused apply it would sit armed and swallow the user's
    // next real edit.
    skipVarInvalidate.current = true
    // A variation takes over from an Explore row as the one thing on trial. The
    // snapshot stays, so going back still lands on the user's own palette.
    importedSigRef.current = null
    setImportedGalleryId(null)
    setPanelApplied({ kind: 'variation', id: v.id, name: v.label, before: snap.before, after: v.score, mine: snap.mine, compare: v })
    setLiveMsg(`${v.label} applied. Press it again to go back.`)
  }
  // Put the board back as the first apply found it: colours, lens, seed and
  // colour system. Pressing the applied row again, in either panel, comes here.
  // Nothing disables, so focus stays on the row that was pressed.
  const revertTrial = () => {
    const snap = trialSnap
    if (!snap) return
    setColPanel(null)
    skipVarInvalidate.current = true
    setColors(snap.colors)
    setAdjust({ ...snap.adjust })
    setSeed(snap.seed)
    setSeedInput(snap.seedInput)
    // A brand changes the colour system as well, so the snapshot carries it.
    if (snap.harmony) setHarmony(snap.harmony)
    setTrialSnap(null)
    importedSigRef.current = null
    setImportedGalleryId(null)
    setPanelApplied(null)
    setLiveMsg('Your palette is back.')
  }
  // Import a community-gallery palette as a toggle. The FIRST import snapshots
  // the user's own pre-gallery system; applying it ticks the card. Clicking the
  // SAME (ticked) card — or switching to a different card and toggling it —
  // reverts to that original snapshot, never to an intermediate gallery pick.
  // Any edit afterwards clears the tick (see the edit-detection effect) because
  // the board is now a derivative. Enabling a palette applies it directly — no
  // info popup — so the whole gallery swatch reads as a one-click select.
  // A brand from the Brands tab goes through here too (`system` is the colour
  // system it carries): the same snapshot, tick and revert, with the system
  // restored along with the colours.
  const importGalleryPalette = (cols, name, id, system = null) => {
    setColPanel(null)
    if (importedGalleryId === id && trialSnap) { revertTrial(); return }
    // The snapshot is only ever the user's own palette: the one in place before
    // the first apply from either panel. Switching row A -> B, or Suggest ->
    // Explore, must NOT replace it, so going back lands on the user's work and not
    // on the previous trial. When a variation is on the board the stored snapshot
    // is what's used, not the live board.
    const snap = panelSnap()
    // A refused apply (fewer than two valid colours) changes nothing, and must
    // not leave a snapshot or a changed system behind.
    if (!applyPalette(cols, `Loaded ${name}`, { quiet: true })) return
    if (system) setHarmony(system)
    keepPanelSnap(snap)
    // The Suggest list stays frozen on the user's own palette (the snapshot's), so
    // the next look at Suggest still offers variations of THEIR colours.
    skipVarInvalidate.current = true
    importedSigRef.current = null // let the effect record the imported baseline
    setImportedGalleryId(id)
    setPanelApplied({
      kind: 'explore',
      id,
      name,
      before: snap.before,
      mine: snap.mine,
      compare: { label: name, colors: cols.map(c => normaliseHex(c)).filter(Boolean), score: scorePalette(cols) },
    })
    setLiveMsg(`${name} loaded. Press it again to go back.`)
    // Keep the panel open so picking rows reads as a live toggle: the user can
    // compare picks, and press the applied one again to go back, without reopening it.
  }
  // Clear the imported tick once the board diverges from the imported baseline.
  // The first run after an import records the baseline (colours + adjust lens);
  // any later change to either means the user customised it → drop the tick.
  useEffect(() => {
    if (!importedGalleryId) return
    const sig = `${colors.join(',')}|${JSON.stringify(adjust)}`
    if (importedSigRef.current == null) {
      importedSigRef.current = sig
    } else if (sig !== importedSigRef.current) {
      importedSigRef.current = null
      setTrialSnap(null)
      setPanelApplied(null)
      setImportedGalleryId(null)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors, JSON.stringify(adjust), importedGalleryId])
  const pickBrand = (b) => {
    if (!b.free && !isPro) {
      openProModal({ gate: 'palette-brand-system', eyebrow: 'Pro colour tools', title: `Load ${b.name}’s colours`, subtitle: `Pro opens all ${LIBRARY_TOTALS.brandPalettes} brand palettes, each with its whole colour system.`, name: b.name })
      return
    }
    // Selecting a brand applies its WHOLE system. Pro users keep the brand's
    // system; free users get the exact colours on the free default so the brand
    // can't smuggle in the paid harmony engine when they start editing.
    // A brand is an Explore import: the card toggles, and its own id (prefixed,
    // so it can never match a community palette's) is what gets ticked.
    importGalleryPalette(b.colors, `the ${b.name} palette`, brandTickId(b), resolveSystem(b.system || 'custom'))
  }

  // The single export path. Both "Copy CSS variables" (save menu) and the
  // footer's "Copy CSS" are the SAME export reached two ways, so they share one
  // function rather than each calling the hook — one call site per tool is the
  // whole point of the shape, and two would be two places to forget.
  const copyCssExport = () => onExport?.(cssExport)

  // ── Hand-offs into the sibling colour tools ─────────────────────────────────
  // Both carry what the user is actually LOOKING at (the adjusted values, never
  // the raw base) through the in-memory slot in utils/colorHandoff: versioned,
  // nothing persisted, consumed exactly once at the destination. A reload or a
  // direct visit to either tool finds nothing and it opens in its normal state.
  // If navigation ever throws, the staged draft is dropped so it can't leak into
  // a later, unrelated visit.
  const openInGradient = () => {
    closeAllMenus()
    if (!setGradientDraft(adjusted)) {
      toast?.('A gradient needs two different colours. Add another to the board first', 'error')
      return
    }
    setLiveMsg('Opening your palette in the Gradient Generator')
    try {
      navigate('/create/gradient')
    } catch {
      resetGradientDraft()
      toast?.('Couldn’t open the Gradient Generator. Try again', 'error')
    }
  }

  // The Contrast Checker reads the project's palette, and the pair to open on
  // travels in the address (utils/contrastHandoff) so a reload keeps it. The
  // board is written first so an edit still inside the 200ms save delay above
  // goes with it. With no column it opens on the palette's reading pair; with
  // one, on that colour paired by what it is most often used for.
  const openInContrast = (column = null) => {
    closeAllMenus()
    setPalette({
      ...persistedPalette(colors, adjust),
      base: seed,
      harmony,
      extraColors: adjusted.slice(ROLES.length),
      locked: [...locked],
      activeIdx: 0,
    })
    const pair = column == null ? readingPair(adjusted) : columnPair(adjusted, column)
    setLiveMsg(column == null
      ? 'Opening your palette in the Contrast Checker'
      : `Checking ${roleLabel(harmony, column).toLowerCase()} in the Contrast Checker`)
    navigate(handoffUrl(pair))
  }

  const openInTint = (hex) => {
    if (!setTintDraft([hex])) { toast?.('That colour couldn’t be handed over. Try another', 'error'); return }
    setTintsIdx(null)
    setLiveMsg(`Opening ${hex} in the Tint Generator`)
    try {
      navigate('/create/tint')
    } catch {
      resetTintDraft()
      toast?.('Couldn’t open the Tint Generator. Try again', 'error')
    }
  }

  // Short share URL — /p/:code hits /api/share (vercel.json rewrite), which
  // serves social-preview OG meta + a palette-card image, then redirects
  // humans on to /create/palette?c=... where the ?c= parser picks it up.
  const shareLink = () => `${window.location.origin}/p/${adjusted.map(c => c.slice(1)).join(',')}`

  // Open the submit popup. Community actions require a login (Wave-1 "still
  // free" popup) — on success we prefill a themed name to nudge the user, then
  // the popup handles the handle gate + final submit. The submission form is
  // never rendered for a signed-out user; the sign-in prompt comes first and
  // says plainly why an account is needed.
  const openSubmitForm = useCallback(() => {
    consumeSubmitIntent()
    closeSaveMenu()
    setSubmitErr('')
    setSubmitName(n => n.trim() || randomPaletteName(adjusted))
    setSubmitOpen(true)
  }, [adjusted, closeSaveMenu])

  const openSubmit = useCallback(async () => {
    // Auth still resolving — we know neither answer, so show neither prompt.
    if (authLoading) return
    if (!uid) {
      setSubmitIntent(SUBMIT_SURFACE)
      const signedIn = await requireLogin('submit this palette to the community', {
        free: true,
        reasons: COMMUNITY_SUBMIT_REASONS,
      })
      if (!signedIn) { resetSubmitIntent(); return }
    }
    openSubmitForm()
  }, [authLoading, uid, requireLogin, openSubmitForm])

  // Resume the intent when signing in remounted this surface — the awaited
  // handler above would have been discarded with the old tree. In-memory only:
  // a full page reload finds nothing and the page opens normally.
  useEffect(() => {
    if (authLoading || !uid) return
    if (!hasSubmitIntent(SUBMIT_SURFACE)) return
    openSubmitForm()
  }, [authLoading, uid, openSubmitForm])

  // Save the one-time community handle after the profanity/evasion filter.
  // NOTE: uniqueness is only checked against handles seen on THIS device — the
  // community store is localStorage today. Server-side (Firestore) uniqueness
  // is deferred (needs a Firestore rule/transaction).
  const saveHandle = () => {
    const problem = handleProblem(handleInput)
    if (problem) { setHandleErr(problem); return }
    const clean = handleInput.trim()
    try { localStorage.setItem(HANDLE_KEY, clean) } catch { /* private mode */ }
    setHandle(clean); setHandleInput(''); setHandleErr('')
  }

  // Community submission — same localStorage store + shape Community.jsx
  // renders, with the palette link as the URL so the card opens this board.
  //
  // LOCAL FIRST, THEN THE ACCOUNT. Until this reached the queue a palette was
  // written to `vs-community-submissions` and NOWHERE ELSE — the same bug
  // already fixed for gradients. A palette submitted on a phone was invisible
  // on a laptop, and no reviewer ever saw it, so "submitted" named a review
  // that could not happen. The local write stays first: submitting works
  // offline and the list updates without waiting on a round trip. The queue
  // write is what makes it follow the ACCOUNT and reach a reviewer.
  const submitToCommunity = async () => {
    const name = submitName.trim()
    if (!name) { setSubmitErr('Give the palette a name first.'); return }
    const publicHandle = ownerHandle?.publicHandle || (handle ? '@' + handle : '')
    if (!publicHandle) { setSubmitErr('Set your community handle first.'); return }
    // Defence in depth: the form is only mounted after the sign-in gate, but a
    // sign-out mid-flow must not slip a submission through.
    if (!uid) { setSubmitOpen(false); return }
    const localId = 'u' + Date.now()
    const url = shareLink()
    try {
      appendCommunitySubmission({
        id: localId,
        name,
        author: publicHandle,
        ownerId: ownerHandle ? PUBLIC_OWNER_ID : undefined,
        category: 'Branding',
        url,
        c1: adjusted[0],
        c2: adjusted[1] || adjusted[0],
        colors: adjusted,
        saves: 0,
        mine: true,
      })
      setSubmitName('')
      setSubmitOpen(false)
    } catch {
      setSubmitErr('Couldn’t submit right now.')
      return
    }

    const queued = buildQueueRecord({
      kind: 'palette',
      name,
      user,
      authorName: publicHandle,
      payload: { colors: adjusted, category: 'Branding', url, author: publicHandle },
    })
    if (!queued) {
      // No signed-in user — the local copy stands, and the message says so
      // rather than claiming it reached a reviewer.
      toast?.('Saved to this browser. Sign in to submit it for review.', 'info')
      return
    }
    try {
      const { publishToQueue } = await loadCommunityQueue()
      await publishToQueue({ ...queued, localId })
      toast?.('Submitted to the community. Thanks!')
    } catch (err) {
      // Never claim it reached the queue when it did not. The local copy is
      // kept, so nothing the user made is lost. A refusal by the post limits
      // gets its own words, because trying again at once cannot work.
      toast?.(isPostLimit(err)
        ? `${err.message} Your palette is saved in this browser.`
        : 'Saved locally. We could not reach the review queue. Try again later.', 'error')
    }
  }

  // THE GATE MOVED OFF THE MENU AND ONTO THE SAVE, because the menu also holds
  // three COPY items.
  //
  // "Save / export" used to ask for an account before it would OPEN, and behind
  // it sat Copy link to this palette, Copy CSS variables and Copy hex values.
  // So on this one surface copying was gated — which is the opposite of the rule
  // that producing a FILE needs a free account,
  // copying a value never does. The board's own per-swatch Copy and the
  // toolbar's Copy CSS were free the whole time, so the product disagreed with
  // itself inside a single page.
  //
  // Now the menu opens for anybody, the three Copy rows work signed out, and the
  // account is asked for at the two things that actually keep or produce
  // something: this save, and the PNG download (gated separately through
  // useExportGate). `signup: true` matches the export gate — somebody who
  // reaches this has no account, so "Log in to continue" is the wrong greeting.
  const doSave = async () => {
    // THE ACCOUNT IS ASKED FOR BEFORE THE NAME, and the order matters.
    //
    // The Save button is never disabled, so a signed-out visitor pressing it
    // with an empty name must meet the gate, not a refusal about the name: the
    // account is asked for first, and an empty name then says so under the
    // field.
    if (!canSaveProjects) {
      // A new account is sent to onboarding, which unmounts this page; the stash
      // lets the page reopen the menu with the name when it comes back.
      stashPendingSave('palette', saveName.trim())
      const signedIn = await requireLogin('save this palette', { free: true, signup: true })
      // Unmounted: a new account was sent to onboarding. The stash stays for the
      // remount to find. It is cleared only once the save has run, or when the
      // sign-in is cancelled or the menu closed (closeAllMenus, closeSaveMenu).
      if (!mountedRef.current) return
      if (!signedIn) { clearPendingSave(); setPendingSave(null); return }
      // Closed while the sign-in was open: nothing to finish.
      if (!saveOpenRef.current) { clearPendingSave(); return }
    }
    const name = saveName.trim()
    // Refused here with the page still open: nothing is waiting to be reopened.
    if (!name) { clearPendingSave(); setSaveNameError('Name the project to save it.'); return }
    setPendingSave(name)
  }

  const adjustDirty = ADJUST_FIELDS.some(f => adjust[f.key] !== 0)
  const canUndo = resetSnapshot != null || previousBoard(history, boardSettings(), paletteSignature) != null

  const openGallery = (tab, anchor = null, pointer = false) => {
    galleryOpenerRef.current = { el: anchor, pointer }
    closeAllMenus(); setGalleryTab(tab); setGalleryOpen(true)
  }
  const toggleMenu = (isOpen, set) => { const n = !isOpen; closeAllMenus(); set(n) }

  // Each system carries its wheel (the rich row) and a 16px one for the toolbar trigger.
  // `note` is a quiet word beside the name in the menu row only; the trigger stays "Auto".
  const systemOptions = HARMONIES.map(h => ({
    value: h.id, label: h.label, desc: h.desc, mark: h.free || isPro ? '' : 'Pro', note: h.id === 'auto' ? 'recommended' : '',
    icon: <HarmonyWheel system={h.id} size={20} />, triggerIcon: <HarmonyWheel system={h.id} size={16} />,
  }))
  // `desc` is the one-line hint under each name; the divider sets Normal apart
  // from the modes, and `short` / `triggerIcon` are what the toolbar trigger shows.
  const visionOptions = VISION_MODES.map((m, i) => ({
    value: m.id, label: m.name, desc: m.hint, short: m.short, divider: i === 1,
    icon: <VisionIcon mode={m.id} size={20} />, triggerIcon: <VisionIcon mode={m.id} size={16} />,
  }))
  // The mode the live region last said. A mode that comes back some other way
  // (Undo, Redo, a restore from history) is announced by the effect below, after
  // that action's own message.
  const announcedVisionRef = useRef('normal')
  // A new mode name changes the trigger's width, so the toolbar measures again and can
  // move the select into Extra tools. When that takes the focused trigger off the row,
  // focus goes to the fallback a frame later, once the row has settled.
  const changeVision = (id) => {
    announcedVisionRef.current = id
    setVision(id)
    setLiveMsg(desk ? visionAnnouncement(id).replace('bottom half', 'top half') : visionAnnouncement(id))
    requestAnimationFrame(() => {
      const now = document.activeElement
      if (!now || now === document.body) focusVisionFallback()
    })
  }
  useEffect(() => {
    if (announcedVisionRef.current === activeVision) return
    announcedVisionRef.current = activeVision
    const said = desk ? visionAnnouncement(activeVision).replace('bottom half', 'top half') : visionAnnouncement(activeVision)
    setLiveMsg((prev) => (prev ? `${prev} ${said}` : said))
  }, [activeVision, desk])
  // The strip's button goes with the mode, so focus moves off it first.
  const turnOffVision = () => {
    focusVisionFallback()
    changeVision('normal')
  }
  // From the Extra tools overflow a choice also closes the panel, so that a Pro
  // wall raised by the choice is not opened underneath it.
  const systemSelect = (className, closePanel) => (
    <ToolSelect
      className={className}
      label="System"
      ariaLabel="Colour system"
      value={harmony}
      options={systemOptions}
      onChange={(id) => { const h = HARMONIES.find(x => x.id === id); closePanel?.(); if (h) pickHarmony(h) }}
    />
  )
  const visionSelect = (className, closePanel) => (
    <ToolSelect
      className={className}
      label="Vision"
      ariaLabel="Colour vision check"
      value={activeVision}
      options={visionOptions}
      footnote={VISION_NOTE}
      onChange={(v) => { closePanel?.(); changeVision(v) }}
    />
  )
  // `inMenu`: inside Extra tools the menu's own scroll edge cuts a panel off, so it opens over the menu.
  // On a phone it is the bottom sheet, clear of the Hue bar, which cut off its Copy button and swatches.
  const seedChip = (inMenu) => (
    <span className="plb-seedpick">
      <ColorPickerPop
        portal={inMenu || phone}
        value={shownSeed}
        onChange={(hex) => setFromSeedInput(hex.toUpperCase())}
        popClassName="plb-seed-pop"
        ariaLabel="Pick seed colour"
        triggerClassName={`tl-btn plb-seedchip${coachOn && coachBeat === 0 ? ' is-coached' : ''}`}
        triggerChildren={(
          <>
            <span className="plb-seedchip-sw" ref={barRef(shownSeed)} aria-hidden="true" />
            <span className="plb-seedchip-hex">{shownSeed}</span>
          </>
        )}
      />
    </span>
  )
  // Arrow keys, Home and End move between Explore's three tabs (focus follows).
  const onExploreTabKey = (e) => {
    const tabs = EXPLORE_TABS.map(t => t.id)
    const at = tabs.indexOf(galleryTab)
    let to = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = (at + 1) % tabs.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = (at + tabs.length - 1) % tabs.length
    else if (e.key === 'Home') to = 0
    else if (e.key === 'End') to = tabs.length - 1
    if (to < 0) return
    e.preventDefault()
    setGalleryTab(tabs[to])
    document.getElementById(`plb-ex-tab-${tabs[to]}`)?.focus({ preventScroll: true })
  }
  // Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z and Ctrl+Y redo, and ? lists the keys.
  // A text field keeps its own undo and its own ?, and an open dialog owns the keyboard.
  const [keysOpen, setKeysOpen] = useState(false)
  const closeKeys = useCallback(() => setKeysOpen(false), [])
  const keysDialogRef = useModalDialog(closeKeys, { enabled: keysOpen })
  // Opened from the Extra tools sheet on a phone: Back closes the dialog, not the page.
  useBackClosesDialog(keysOpen && imgPhone, closeKeys)
  const mod = IS_MAC ? '⌘' : 'Ctrl'
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || document.querySelector('[aria-modal="true"]')) return
      const target = e.target instanceof Element ? e.target : null
      if (target?.closest('textarea,select,[contenteditable="true"],input:not([type="range"],[type="checkbox"],[type="radio"],[type="button"])')) return
      const key = e.key.toLowerCase()
      if ((e.ctrlKey || e.metaKey) && !e.altKey && key === 'z') {
        e.preventDefault()
        if (e.shiftKey) { if (canRedo) redoPalette() } else if (canUndo) undoPalette()
      } else if (e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && key === 'y') {
        e.preventDefault()
        if (canRedo) redoPalette()
      } else if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        setKeysOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // undoPalette and redoPalette close over this render's board; canUndo and canRedo change with it.
  }, [canUndo, canRedo, undoPalette, redoPalette])
  const historyButton = (kind) => (kind === 'undo'
    ? <ToolButton variant="square" icon="arrow-counter-clockwise" onClick={undoPalette} disabled={!canUndo} aria-label="Undo" title={`Undo the last palette change (${mod}+Z)`} className="plb-undo" />
    : <ToolButton variant="square" icon="arrow-clockwise" onClick={redoPalette} disabled={!canRedo} aria-label="Redo" title={`Redo (${mod}+Shift+Z)`} className="plb-redo" />)
  const openPreview = () => {
    closeAllMenus()
    setPreview({ mode: siteTheme, scene: openingScene(lastScene, isPro && planKnown), compare: null })
  }
  // Secondary actions move into Extra tools when the toolbar runs out of room.
  // Left of the divider is what builds the board; right of it is what you do
  // with it next. Departure order is lowest priority first, then the item
  // furthest along the row, so on a phone only Undo, Randomise and Explore stay.
  const toolbarItems = [
    {
      id: 'back', priority: 2,
      render: () => <ToolBack />,
      menu: (() => {
        const dest = backDestination(location.pathname)
        return { label: dest.label, icon: 'arrow-left', onSelect: () => navigate(dest.to, { state: dest.state }) }
      })(),
    },
    { id: 'seed', priority: 4, render: () => seedChip(false), menu: () => <div className="plb-menu-seed">{seedChip(true)}</div> },
    ...(FROM_IMAGE_LIVE ? [{
      id: 'image', priority: 3,
      render: () => (
        <span className="plb-menuwrap">
          <ToolButton icon="image" collapse onClick={() => toggleMenu(imgOpen, setImgOpen)} aria-label="Pull colours from an image" title="Pull colours from an image" aria-haspopup="dialog" aria-expanded={imgOpen}>From image</ToolButton>
        </span>
      ),
      menu: { label: 'From image', icon: 'image', onSelect: () => { closeAllMenus(); setImgOpen(true) } },
    }] : []),
    { id: 'system', priority: 1, render: () => systemSelect(), menu: (close) => systemSelect('plb-menu-select', close) },
    // `measure`: the trigger's width follows the mode name, so the row is measured again when it changes.
    { id: 'vision', priority: 0, measure: activeVision, render: () => visionSelect(), menu: (close) => visionSelect('plb-menu-select', close) },
    { id: 'div', priority: 2, divider: true },
    { id: 'undo', priority: 5, render: () => historyButton('undo'), menu: { label: 'Undo', icon: 'arrow-counter-clockwise', disabled: !canUndo, onSelect: undoPalette } },
    { id: 'redo', priority: 4, render: () => historyButton('redo'), menu: { label: 'Redo', icon: 'arrow-clockwise', disabled: !canRedo, onSelect: redoPalette } },
    {
      id: 'random', priority: 5,
      render: () => <ToolButton icon="shuffle" iconSize={14} kbd="SPACE" onClick={randomize} className="plb-random" aria-label="Randomise" collapse>Randomise</ToolButton>,
      menu: { label: 'Randomise', icon: 'shuffle', hint: 'SPACE', onSelect: randomize },
    },
    {
      id: 'explore', priority: 5, align: 'end',
      render: () => (
        <span className="plb-menuwrap">
          <ToolButton icon="swatches" collapse onClick={(e) => (galleryOpen ? closeAllMenus() : openGallery('variations', e.currentTarget, e.detail > 0))} aria-label="Explore palettes and brands" title="Explore palettes and brands" aria-haspopup="dialog" aria-expanded={galleryOpen}>Explore</ToolButton>
        </span>
      ),
      menu: { label: 'Explore palettes and brands', icon: 'swatches', onSelect: () => openGallery('variations') },
    },
    // Preview is a labelled button on the row where there is room, but it
    // leaves before Undo, Redo, Randomise and Suggest do (priority 3, under
    // Redo's 4). On a phone it is an Extra tools row only: a labelled button
    // does not fit beside those four there. `measure` makes the row measure
    // again when the phone breakpoint is crossed.
    {
      id: 'preview', priority: 3, align: 'end', inline: !phone, measure: phone ? 'phone' : null,
      render: () => (
        <ToolButton icon="eye" className="plb-preview-btn" {...warmPreview} onClick={openPreview} aria-label="Preview" title="Preview your palette on real designs" aria-haspopup="dialog" aria-expanded={!!preview}>Preview</ToolButton>
      ),
      menu: { label: 'Preview', icon: 'eye', onSelect: openPreview },
    },
    // Overflow only — never on the row.
    { id: 'gradient', inline: false, menu: { label: 'Open in Gradient', icon: 'arrows-left-right', onSelect: openInGradient } },
    { id: 'contrast', inline: false, menu: { label: 'Check contrast', icon: 'check-circle', onSelect: () => openInContrast() } },
    { id: 'history', inline: false, menu: { label: 'History', icon: 'arrow-counter-clockwise', onSelect: () => { closeAllMenus(); setHistOpen(true) } } },
    { id: 'reset', inline: false, menu: { label: 'Reset palette', icon: 'arrow-clockwise', onSelect: resetPalette } },
    // Not on a phone, which has no keys to press.
    ...(phone ? [] : [{ id: 'keys', inline: false, menu: { label: 'Keyboard shortcuts', icon: 'info', hint: '?', onSelect: () => { closeAllMenus(); setKeysOpen(true) } } }]),
  ]

  // At 1024px and wider the picked colour is whichever column has a tool open.
  const picked = pickerIdx ?? tintsIdx ?? valuesIdx ?? matchIdx
  const pickedTab = pickerIdx != null ? 'edit' : tintsIdx != null ? 'tints' : valuesIdx != null ? 'values' : 'near'
  const letGo = () => { setPickerIdx(null); setColPanel(null) }
  const showTab = (i, tab) => {
    panelOpenerRef.current = 'more'
    setCtxMenu(null)
    if (tab === 'edit') { setColPanel(null); if (pickerIdx !== i) openHctPicker(i); return }
    setPickerIdx(null)
    setColPanel({ kind: tab === 'near' ? 'match' : tab, i })
  }
  const back = backDestination(location.pathname)
  const barButton = (label, props, children) => (
    <button type="button" className="pal-b" aria-label={label} {...props}>{children}</button>
  )
  const barOpen = (kind, anchor, extra) => setBarMenu(cur => (cur?.kind === kind ? null : { kind, anchor, ...extra }))
  const barPick = (kind, label, name, value) => barButton(name, { 'aria-haspopup': 'menu', 'aria-expanded': barMenu?.kind === kind, className: barMenu?.kind === kind || (kind === 'vision' && activeVision !== 'normal') ? 'pal-b is-on' : 'pal-b', onClick: (e) => barOpen(kind, e.currentTarget) }, <>{label && <span className="pal-b-lbl">{label}</span>}<span>{value}</span><BoardIcon name="caret-down" size={14} /></>)
  const barHistory = (label, icon, can, run, keys) => barButton(label, { className: 'pal-b pal-b--icon', disabled: !can, onClick: run, title: `${label} (${mod}+${keys})` }, <BoardIcon name={icon} />)
  const systemName = systemOptions.find(o => o.value === harmony)?.label
  const visionName = visionOptions.find(o => o.value === activeVision)?.short
  const barParts = !desk ? null : {
    back: (iconOnly) => barButton(back.label, { onClick: () => navigate(back.to, { state: back.state }), title: back.label }, <><BoardIcon name="arrow-left" />{!iconOnly && 'All tools'}</>),
    seed: () => <span className="pal-bar-item pal-seed">{seedChip(false)}</span>,
    system: () => barPick('system', 'System', `Colour system: ${systemName}`, systemName),
    add: (iconOnly) => barButton('Add a colour', { onClick: addCol, className: iconOnly ? 'pal-b pal-b--icon' : 'pal-b' }, <><BoardIcon name="plus" />{!iconOnly && 'Add colour'}</>),
    undo: () => barHistory('Undo', 'arrow-u-up-left', canUndo, undoPalette, 'Z'),
    redo: () => barHistory('Redo', 'arrow-u-up-right', canRedo, redoPalette, 'Shift+Z'),
    roll: () => barButton('Randomise', { className: 'pal-b pal-b--out pal-roll', onClick: randomize }, <><BoardIcon name="shuffle" /><span>Randomise</span><span className="pal-key">Space</span></>),
    explore: () => <span className="plb-menuwrap">{barButton('Explore palettes and brands', { className: galleryOpen ? 'pal-b is-on' : 'pal-b', 'aria-haspopup': 'dialog', 'aria-expanded': galleryOpen, onClick: (e) => (galleryOpen ? closeAllMenus() : openGallery('variations', e.currentTarget, e.detail > 0)) }, 'Explore')}</span>,
    vision: () => barPick('vision', activeVision === 'normal' ? '' : 'Vision', `Colour vision check: ${visionName}`, activeVision === 'normal' ? 'Vision' : visionName),
    preview: () => barButton('Preview', { className: 'pal-b pal-b--out pal-pv', ...warmPreview, onClick: openPreview, 'aria-haspopup': 'dialog', 'aria-expanded': !!preview }, <><span className="pal-pw"><Suspense fallback={null}><ShirtRail colors={adjusted} theme={siteTheme === 'dark' ? 'dark' : 'light'} page={230} /></Suspense></span><span>Preview</span></>),
    save: () => (
      <span className="plb-menuwrap plb-savewrap">
        <button type="button" ref={saveButtonRef} className={`tl-btn pal-b${saveOpen ? '' : ' tl-btn--accent'}${coachOn && coachBeat === 1 ? ' is-coached' : ''}`} aria-label="Save or share" aria-haspopup="dialog" aria-expanded={saveOpen} onClick={() => toggleMenu(saveOpen, setSaveOpen)}>Save or share</button>
      </span>
    ),
  }
  const reopen = (kind, title) => () => setBarMenu({ kind, anchor: barMenu.anchor, title })
  const barMenus = {
    back: { id: 'back', label: back.label, icon: 'arrow-left', onSelect: () => navigate(back.to, { state: back.state }) },
    system: { id: 'system', label: 'System', icon: 'wheel', hint: systemName, kind: 'system' },
    vision: { id: 'vision', label: 'Vision', icon: 'eye', hint: visionName, kind: 'vision' },
    add: { id: 'add', label: 'Add colour', icon: 'plus', onSelect: addCol },
    explore: { id: 'explore', label: 'Explore', icon: 'ramp', onSelect: () => openGallery('variations') },
  }
  const barItems = () => {
    // eslint-disable-next-line react-hooks/refs -- False positive: refs are read on a press, never during render.
    if (barMenu.kind === 'system') return systemOptions.flatMap((o, k) => [...(k === 2 && !isPro ? ['sep'] : []), { id: o.value, label: o.label, note: o.note, detail: o.desc, lead: <SystemWheel system={o.value} seed={adjusted[0]} />, pro: !!o.mark, checked: o.value === harmony, onSelect: () => { const h = HARMONIES.find(x => x.id === o.value); if (h) pickHarmony(h) } }])
    if (barMenu.kind === 'vision') {
      return [
        // eslint-disable-next-line react-hooks/refs -- False positive: refs are read on a press, never during render.
        ...visionOptions.flatMap((o, k) => [...(k === 1 ? ['sep'] : []), { id: o.value, label: o.label, detail: o.desc, lead: <VisionStrip3 colors={adjusted} mode={o.value} />, checked: o.value === activeVision, onSelect: () => changeVision(o.value) }]),
        { node: () => <p className="pal-mfoot">{VISION_NOTE}</p> },
      ]
    }
    const folded = barMenu.folded.map(row => (row.kind ? { ...row, onSelect: reopen(row.kind, row.label) } : row))
    return [
      ...folded, ...(folded.length ? ['sep'] : []),
      { id: 'gradient', label: 'Open in Gradient', icon: 'gradient', onSelect: openInGradient },
      { id: 'contrast', label: 'Check contrast', icon: 'contrast', onSelect: () => openInContrast() },
      { id: 'history', label: 'History', icon: 'clock', onSelect: () => { closeAllMenus(); setHistOpen(true) } },
      'sep',
      // eslint-disable-next-line react-hooks/refs -- False positive: refs are read on a press, never during render.
      { id: 'reset', label: 'Reset palette', icon: 'arrow-counter-clockwise', onSelect: resetPalette },
      { id: 'keys', label: 'Keyboard shortcuts', icon: 'keyboard', hint: '?', onSelect: () => { closeAllMenus(); setKeysOpen(true) } },
      { id: 'feedback', label: 'Send feedback', icon: 'chat-text', onSelect: () => { if (requestFeedbackDialog()) navigate('/feedback') } },
    ]
  }
  const insertMany = (at, n) => {
    if (n > (isPro ? HARD_MAX : PRO_MAX) - colors.length) {
      openProModal({ gate: 'palette-colour-cap', eyebrow: 'Pro palettes', title: `Room for ${HARD_MAX} colours`, subtitle: `Your ${colors.length} colours stay as they are. Pro takes a palette up to ${HARD_MAX}.`, colors, limit: PRO_MAX, max: HARD_MAX })
      return
    }
    insertBetweenMany(at, n)
  }
  // The colour menu (and the menu on a join) at 1024px and wider.
  const colourMenu = () => {
    const { i, anchor } = ctxMenu
    if (ctxMenu.kind === 'gap') {
      const counts = [1, 2, 3, 4].filter(n => n <= HARD_MAX - colors.length)
      return (
        <BoardMenu label="Insert colours" width={232} anchor={columnRefs.current[i + 1]?.querySelector('.pal-gap')} onClose={() => setCtxMenu(null)}
          place={({ width }) => { const r = document.querySelectorAll('.pal-board .pal-gap')[i].getBoundingClientRect(); return { x: r.left + 14 - width / 2, y: r.top + r.height / 2 + 26 } }}
          items={[{ node: (run) => (counts.length === 0 ? <p className="pal-mfoot">Palette is full at {HARD_MAX} colours</p> : (
            <>
              <div className="pal-mh" aria-hidden="true">Add here</div>
              <div className="pal-adds">
                {counts.map(n => {
                  const pro = colors.length + n > (isPro ? HARD_MAX : PRO_MAX)
                  return <button key={n} type="button" role="menuitem" tabIndex={-1} aria-label={`Insert ${n} ${n === 1 ? 'colour' : 'colours'}${pro ? ', with Pro' : ''}`} onClick={run(() => insertMany(i, n))}><b>{n}</b>{pro && <span>Pro</span>}</button>
                })}
              </div>
              <p className="pal-mnote">New colours blend the two beside them.</p>
            </>
          )) }]} />
      )
    }
    const role = sentence(roleLabel(harmony, i))
    const row = (id, label, icon, onSelect, more) => ({ id, label, icon, onSelect, ...more })
    const insert = (side) => () => {
      const added = side < 0
        ? insertAt(i, midColor(colors[Math.max(0, i - 1)], colors[i]))
        : insertAt(i + 1, midColor(colors[i], colors[Math.min(colors.length - 1, i + 1)]))
      ctxReturnRef.current = side < 0 && added ? i + 1 : i
    }
    const at = ctxMenu
    return (
      <BoardMenu key={`${i}-${at.x}-${at.y}`} label={`${role}, ${adjusted[i].toUpperCase()}`} width={256} anchor={anchor} onClose={() => setCtxMenu(null)}
        place={({ height }) => {
          const spot = at.triggerTop != null
            ? (({ left, top }) => ({ x: left + 12, y: top + 44 }))(document.querySelectorAll('.pal-board .pal-col')[i].getBoundingClientRect())
            : { x: at.x, y: at.y }
          // It stays inside the colours, so the dock is never covered.
          const area = document.querySelector('.pal-board').getBoundingClientRect()
          const maxHeight = area.height - 16
          return { x: spot.x, y: Math.max(area.top + 8, Math.min(spot.y, area.bottom - 8 - Math.min(height, maxHeight))), maxHeight }
        }}
        items={[
          row('copy', 'Copy hex', 'copy', () => onCopy?.(adjusted[i])),
          row('edit', 'Edit colour', 'sliders-horizontal', () => showTab(i, 'edit')),
          row('tints', 'Tints', 'ramp', () => showTab(i, 'tints')),
          row('values', 'Values', 'code', () => showTab(i, 'values')),
          row('near', 'Nearest', 'tag', () => showTab(i, 'near'), { pro: planKnown && !isPro }),
          'sep',
          row('save', 'Save to project', 'bookmark', () => openSaveColour(i)),
          row('seed', 'Start from this', 'seed', () => setFromSeedInput(adjusted[i])),
          row('contrast', 'Check contrast', 'contrast', () => openInContrast(i)),
          row('lock', locked.has(i) ? 'Unlock' : 'Lock', locked.has(i) ? 'lock-simple' : 'lock-simple-open', () => toggleLock(i)),
          'sep',
          { dir: 'Move', icon: 'arrows-left-right', buttons: [
            { id: 'ml', label: 'Move left', icon: 'arrow-left', disabled: i === 0, onSelect: () => { swapCols(i, 'left'); ctxReturnRef.current = i - 1 } },
            { id: 'mr', label: 'Move right', icon: 'arrow-right', disabled: i === colors.length - 1, onSelect: () => { swapCols(i, 'right'); ctxReturnRef.current = i + 1 } },
          ] },
          { dir: 'Add', icon: 'plus', buttons: [
            { id: 'al', label: 'Add a colour to the left', text: 'Left', onSelect: insert(-1) },
            { id: 'ar', label: 'Add a colour to the right', text: 'Right', onSelect: insert(1) },
          ] },
          ...(colors.length > 2 ? ['sep', row('remove', 'Remove', 'trash', () => removeCol(i), { danger: true })] : []),
        ]} />
    )
  }

  return (
    // `data-board-source` is the instrumentation for
    // `palette-opens-with-wrong-state`: it names which of the four ways the
    // board was populated won (a ?c= link, a hand-off, this device's saved
    // project, a fresh draw), and `data-board-cols` the count. Inert.
    <ToolLayout
      className={desk ? 'plb pal-desk' : 'plb'}
      title="Palette Generator"
      titleId="plb-page-title"
      showTitle={false}
      back={false}
      bleed
      overflowLabel="Extra tools"
      data-coach-ring={coachOn && coachBeat === 0 && !seedOnRow ? 'more' : undefined}
      items={desk ? [] : toolbarItems}
      primary={desk ? null : (
        <span className="plb-menuwrap plb-savewrap">
          <ToolButton
            variant="accent"
            icon="bookmark-simple"
            className={`plb-save${coachOn && coachBeat === 1 ? ' is-coached' : ''}`}
            aria-label="Save or share"
            aria-haspopup="dialog"
            aria-expanded={saveOpen}
            // No gate here: this menu holds Copy rows, and copying is free
            // forever. The account is asked for at the save and at the PNG.
            onClick={() => toggleMenu(saveOpen, setSaveOpen)}
          >
            Save or share
          </ToolButton>
        </span>
      )}
      data-board-source={initial.source}
      data-board-cols={colors.length}
    >
      <p className="sr-only" aria-live="polite">{liveMsg}</p>
      {desk && <BoardToolbar parts={barParts} menuFor={barMenus} moreOpen={barMenu?.kind === 'more'} onMore={(anchor, folded) => barOpen('more', anchor, { folded })} measureKey={`${harmony}|${activeVision}`} />}
      {desk && barMenu && (
        <BoardMenu key={barMenu.kind} label={barMenu.kind === 'system' ? 'Colour system' : barMenu.kind === 'vision' ? 'Colour vision check' : 'More tools'} title={barMenu.title}
          width={barMenu.kind === 'system' ? 396 : barMenu.kind === 'vision' ? 364 : 268} anchor={barMenu.anchor} onClose={() => setBarMenu(null)} items={barItems()}
          place={({ width }) => { const r = barMenu.anchor.getBoundingClientRect(); return { x: barMenu.kind === 'more' || barMenu.title ? r.right - width : r.left, y: r.bottom + 6 } }} />
      )}
      {/* eslint-disable-next-line react-hooks/refs -- False positive: refs are read on a press, never during render. */}
      {desk && ctxMenu && colourMenu()}
      <input ref={fileRef} type="file" accept="image/*" className="plb-file" onChange={onImageFile} aria-hidden="true" tabIndex={-1} />

      {/* P-003: name the paid edge instead of quietly stepping around it. */}
      {collapsedSystem && (
        <div className="plb-collapsed" role="status">
          <span>
            Your saved palette is safe. It’s shown in Auto here;
            Pro shows it in <strong>{collapsedSystem}</strong>.
          </span>
          <button
            type="button"
            className="tl-btn plb-collapsed-cta"
            onClick={() => openProModal({
              gate: 'palette-system-collapse',
              eyebrow: 'Pro colour tools',
              title: `Build with ${collapsedSystem}`,
              subtitle: 'Analogous, complementary, triadic, tetradic and custom harmonies build richer palettes than the free Auto and Monochromatic systems.',
              system: harmony,
              name: collapsedSystem,
            })}
          >
            See what Pro adds
          </button>
        </div>
      )}

      {/* A colour-vision check is on: say so above the board and give a way out. */}
      {activeVision !== 'normal' && (
        <VisionStrip mode={activeVision} onTurnOff={turnOffVision} />
      )}

      {/* THE BOARD (D:1017-1043). The set is the named unit (role=group,
          named by the page's h1) and each colour an item inside it — never a
          landmark per swatch. */}
      <div className="plb-stage">
        {desk ? (
          <div className={allOn ? 'pal-board-wrap all-on' : 'pal-board-wrap'}>
            <BoardColumns
              colors={adjusted}
              names={columnNames}
              roles={adjusted.map((_, i) => sentence(roleLabel(harmony, i)))}
              sims={activeVision === 'normal' ? null : adjusted.map(c => simCvd(c, activeVision))}
              locked={locked}
              picked={picked}
              menuAt={ctxMenu?.kind === 'swatch' ? ctxMenu.i : null}
              columnRefs={columnRefs}
              animIdx={animIdx}
              outIdx={outIdx}
              onPick={(i) => (picked === i ? letGo() : showTab(i, 'edit'))}
              onEdit={(i) => showTab(i, 'edit')}
              onTints={(i) => { showTab(i, 'tints'); panelOpenerRef.current = 'ramp' }}
              onLock={toggleLock}
              onMove={swapCols}
              onDragMove={moveCol}
              onRemove={removeCol}
              onCopy={(hex) => onCopy?.(hex)}
              onSay={setLiveMsg}
              onInsert={insertBetween}
              onGapMenu={(i, pos) => { letGo(); setCtxMenu({ kind: 'gap', i, ...pos }) }}
              onMenu={(i, pos) => {
                if (!pos) { setCtxMenu(null); return }
                ctxTriggerRef.current = pos.anchor
                setCtxMenu({ kind: 'swatch', i, ...pos })
              }}
            />
          </div>
        ) : (
        <div className="plb-board" role="group" aria-labelledby="plb-page-title" data-roll-template={rollTemplate || undefined}>
          {/* eslint-disable-next-line react-hooks/refs -- False positive: runs on a press, never during render. */}
          {adjusted.map((c, i) => {
            // Vision check: the TOP half paints the real colour, the BOTTOM
            // half simulates it through the chosen colour-vision deficiency.
            const isSplit = activeVision !== 'normal'
            const sim = isSplit ? simCvd(c, activeVision) : c
            const ink = textColorForBg(sim)
            const anti = ink === '#000000' ? '#FFFFFF' : '#000000'
            const meta = columnMeta[i]
            const ramp = meta ? meta.ramp : swatchStripHexes(c)
            const name = columnNames[i]
            const role = roleLabel(harmony, i)
            const isLocked = locked.has(i)
            const ratio = contrastRatio(c, ink)
            const inkWord = ink === '#000000' ? 'dark text' : 'light text'
            const colClass = [
              'plb-col',
              isLocked && 'plb-col--locked',
              isSplit && 'plb-col--split',
              animIdx?.has(i) && 'plb-col--in',
              outIdx === i && 'plb-col--out',
              overIdx === i && dragFrom.current != null && 'plb-col--over',
              toolsIdx === i && 'plb-col--tools',
            ].filter(Boolean).join(' ')
            const actionsOpen = ctxMenu?.kind === 'swatch' && ctxMenu.i === i
            return (
              <div
                role="group"
                key={i}
                className={colClass}
                ref={(el) => { columnRefs.current[i] = el; colRef(c, ink, sim)(el); if (el) el.style.setProperty('--plb-anti', anti) }}
                aria-label={`${role} ${adjusted[i]}`}
                // Whole-swatch drag reorders; off while a tints or HCT popover
                // is open on this column so slider drags aren't hijacked.
                draggable={pickerIdx !== i && tintsIdx !== i && valuesIdx !== i && matchIdx !== i}
                onDragStart={(e) => {
                  dragFrom.current = i
                  e.dataTransfer.effectAllowed = 'move'
                  try { e.dataTransfer.setData('text/plain', String(i)) } catch { /* older engines */ }
                }}
                onDragEnd={() => { dragFrom.current = null; setOverIdx(null) }}
                // A tap on the bare swatch opens its quick tools where there is
                // no hover to show them. Controls and popovers handle their own
                // presses.
                onClick={(e) => {
                  if (e.target.closest('button, a, input, .plb-pop')) return
                  if (!window.matchMedia('(hover: none)').matches) return
                  setSwapIdx(null)
                  setToolsIdx(cur => (cur === i ? null : i))
                }}
                onContextMenu={(e) => {
                  // The browser's menu stays on links, fields (paste, spellcheck),
                  // the panels opened from the swatch, selected text, and on
                  // Shift+right-click.
                  if (isOnLink(e.target) || e.shiftKey) return
                  if (e.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"]), .plb-pop')) return
                  if (String(window.getSelection?.() || '').trim()) return
                  e.preventDefault()
                  ctxTriggerRef.current = e.currentTarget.querySelector('.plb-tool--more, [data-pal=more]')
                  setTintsIdx(null); setPickerIdx(null)
                  setCtxMenu({ kind: 'swatch', i, x: e.clientX, y: e.clientY, anchor: ctxTriggerRef.current })
                }}
                onDragOver={(e) => {
                  if (dragFrom.current == null) return
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  if (overIdx !== i) setOverIdx(i)
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  moveCol(dragFrom.current, i)
                  dragFrom.current = null
                  setOverIdx(null)
                }}
              >
                {/* Lock, quick actions, then More share one visual and Tab
                    order. Phones keep Lock and More; the menu holds every action. */}
                <div className="plb-col-tools">
                  <button
                    type="button"
                    className={isLocked ? 'plb-tool plb-tool--key plb-tool--on' : 'plb-tool plb-tool--key'}
                    aria-pressed={isLocked}
                    title={isLocked ? 'Unlock this colour' : 'Lock this colour'}
                    aria-label={isLocked ? `Unlock ${role}` : `Lock ${role}`}
                    onClick={() => toggleLock(i)}
                  >
                    <ToolIcon name={isLocked ? 'lock-simple' : 'lock-simple-open'} size={15} />
                  </button>
                  {/* Quick tools: the three actions people reach for most, one
                      press from the swatch. They show on hover or keyboard focus
                      (and on a tap of the swatch where there is no hover); each
                      is also an item in the Colour actions menu. */}
                  <div className="plb-col-quick">
                    <button
                      type="button"
                      className={pickerIdx === i ? 'plb-tool plb-tool--quick plb-tool--on' : 'plb-tool plb-tool--quick'}
                      title="Edit in HCT"
                      aria-label={`Edit ${role} in HCT`}
                      aria-haspopup="dialog"
                      aria-expanded={pickerIdx === i}
                      onClick={() => openHctPicker(i)}
                    >
                      <ToolIcon name="pencil-simple" size={15} />
                    </button>
                    {adjusted.length > 1 && (
                      <span className="plb-swapwrap">
                        <button
                          type="button"
                          className={swapIdx === i ? 'plb-tool plb-tool--quick plb-tool--swap plb-tool--on' : 'plb-tool plb-tool--quick plb-tool--swap'}
                          title="Choose a swap direction"
                          aria-label={`Choose a direction to swap ${role}`}
                          aria-haspopup="menu"
                          aria-expanded={swapIdx === i}
                          ref={swapIdx === i ? swapTriggerRef : undefined}
                          onClick={(e) => {
                            swapPointerRef.current = e.detail > 0
                            setTintsIdx(null); setPickerIdx(null); setCtxMenu(null)
                            setSwapIdx(cur => (cur === i ? null : i))
                          }}
                        >
                          <ToolIcon name="arrows-left-right" size={15} />
                        </button>
                        {swapIdx === i && (
                          <div className="plb-pop plb-swappop" role="menu" aria-label={`Swap ${role}`}>
                            {i > 0 && (
                              <button type="button" role="menuitem" className="plb-swapdir" onClick={() => { swapTriggerRef.current?.focus(); swapCols(i, 'left'); setSwapIdx(null); setToolsIdx(null) }}>
                                <IcoArrowLeft /> Swap left
                              </button>
                            )}
                            {i < colors.length - 1 && (
                              <button type="button" role="menuitem" className="plb-swapdir" onClick={() => { swapTriggerRef.current?.focus(); swapCols(i, 'right'); setSwapIdx(null); setToolsIdx(null) }}>
                                Swap right <IcoArrowRight />
                              </button>
                            )}
                          </div>
                        )}
                      </span>
                    )}
                    {adjusted.length > 2 && (
                      <button
                        type="button"
                        className="plb-tool plb-tool--quick"
                        title="Remove colour"
                        aria-label={`Remove ${role}`}
                        onClick={(e) => removeCol(i, e)}
                      >
                        <ToolIcon name="x" size={15} />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    className={actionsOpen ? 'plb-tool plb-tool--more plb-tool--on' : 'plb-tool plb-tool--more'}
                    title="More colour actions"
                    aria-label={`More actions for ${role}`}
                    aria-haspopup="menu"
                    aria-expanded={actionsOpen}
                    // a tap on a control that is still faded out must not act
                    onPointerDown={(e) => { moreHiddenAtPressRef.current = e.pointerType !== 'mouse' && parseFloat(getComputedStyle(e.currentTarget).opacity) < 0.5 }}
                    onPointerCancel={() => { moreHiddenAtPressRef.current = false }}
                    onClick={(e) => {
                      if (e.detail !== 0 && moreHiddenAtPressRef.current) { moreHiddenAtPressRef.current = false; return }
                      moreHiddenAtPressRef.current = false
                      // The updater runs after this handler returns, when currentTarget is null.
                      const btn = e.currentTarget
                      const keyboard = e.detail === 0
                      const r = btn.getBoundingClientRect()
                      ctxTriggerRef.current = btn
                      setTintsIdx(null); setPickerIdx(null)
                      setCtxMenu(cur => (cur && cur.kind === 'swatch' && cur.i === i) ? null : { kind: 'swatch', i, x: r.left, y: r.bottom + 6, triggerTop: r.top, keyboard, anchor: btn })
                    }}
                  >
                    <ToolIcon name="dots-three" size={15} />
                  </button>
                </div>

                {/* The 5-bar tint strip (D:1022-1026): one button — it opens
                    this colour's tints. */}
                <button
                  type="button"
                  className="plb-ramp"
                  title={`Tints of ${adjusted[i].toUpperCase()}, 100 to 900`}
                  aria-label={`Tints of ${adjusted[i].toUpperCase()}, 100 to 900, view all tints`}
                  onClick={() => { panelOpenerRef.current = 'ramp'; setPickerIdx(null); setCtxMenu(null); setTintsIdx(t => (t === i ? null : i)) }}
                >
                  {ramp.map((rc, k) => (
                    <span key={k} className="plb-ramp-bar" ref={barRef(rc)} aria-hidden="true" />
                  ))}
                </button>
                <div className="plb-col-body">
                  <div className="plb-name" title={name}><span className="plb-name-text">{name}</span></div>
                  {/* Canonical uppercase in the DOM: what a screen reader reads,
                      what the copy puts on the clipboard, what a test reads. */}
                  <div className="plb-hex-row">
                    <button type="button" className="plb-hex" title="Copy hex" onClick={() => onCopy?.(adjusted[i].toUpperCase())}>{adjusted[i].toUpperCase()}</button>
                    <button
                      type="button"
                      className={pickerIdx === i ? "plb-hex-edit plb-hex-edit--on" : "plb-hex-edit"}
                      title="Edit this colour"
                      aria-label={`Edit ${role} colour`}
                      aria-haspopup="dialog"
                      aria-expanded={pickerIdx === i}
                      onClick={() => openHctPicker(i)}
                    >
                      <ToolIcon name="pencil-simple" size={12} />
                    </button>
                  </div>
                  <div className="plb-role">{role}</div>
                </div>
                {/* THE AA CHIP (D:1032-1034): contrast is a core check, free for everyone. */}
                <span
                  className="plb-aa"
                  title={`${shownRatio(ratio)}:1 with ${inkWord}`}
                  aria-label={`${shownRatio(ratio, 1)}:1 contrast with ${inkWord}`}
                  role="img"
                >
                  <ToolIcon name={ratio >= 4.5 ? 'check-circle' : 'warning-circle'} size={12} />
                  {shownRatio(ratio, 1)}:1<span className="plb-aa-words"> with {inkWord}</span>
                </span>

                {tintsIdx === i && (
                  <div className="plb-pop plb-tintpop" role="dialog" aria-label={`Tints of ${adjusted[i]}`}>
                    <div className="plb-pop-head">
                      <span className="plb-pop-title">Tints</span>
                      <button type="button" className="plb-pop-x" aria-label="Close tints" onClick={closeColPanel}><IcoX /></button>
                    </div>
                    <div className="plb-tint-list">
                      {tintRampForHex(adjusted[i]).map(({ label, hex: tc }) => (
                        <button key={label} type="button" className="plb-tint-row" onClick={() => onCopy?.(normaliseHex(tc) || tc)}>
                          <span className="plb-tint-chip" ref={barRef(tc)} aria-hidden="true" />
                          <span className="plb-tint-tone">{label}</span>
                          <span className="plb-tint-hex">{(normaliseHex(tc) || tc)}</span>
                        </button>
                      ))}
                    </div>
                    <button type="button" className="btn btn-s plb-tintopen" onClick={() => openInTint(adjusted[i])}>
                      Open in Tint Generator
                    </button>
                  </div>
                )}

                {valuesIdx === i && (
                  // Shares the tints panel's anchoring (.plb-tintpop) and its
                  // dismissal; reached from the swatch's "..." menu, which is on
                  // screen on a phone.
                  <div className="plb-pop plb-tintpop plb-valpop" role="dialog" aria-label={`Colour values for ${adjusted[i]}`}>
                    <div className="plb-pop-head">
                      <span className="plb-pop-title">Colour values</span>
                      <button type="button" className="plb-pop-x" aria-label="Close colour values" onClick={closeColPanel}><IcoX /></button>
                    </div>
                    <ul className="plb-val-list">
                      {colourFormats(adjusted[i]).map(({ key, label, value }) => (
                        <li key={key} className="plb-val-row">
                          <span className="plb-val-k">{label}</span>
                          <code className="plb-val-v">{value}</code>
                          <button type="button" className="plb-val-copy" aria-label={`Copy ${label} ${value}`} title={`Copy ${label}`} onClick={() => onCopy?.(value)}><IcoCopy /></button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {matchIdx === i && (
                  // The same slot, anchoring and dismissal as Tints and Colour values.
                  <NearestMatchPanel
                    hex={adjusted[i]}
                    isPro={isPro}
                    planKnown={planKnown}
                    onCopy={(value) => onCopy?.(value)}
                    onClose={closeColPanel}
                    closeIcon={<IcoX />}
                    copyIcon={<IcoCopy />}
                  />
                )}

                {pickerIdx === i && (
                  <HctPicker key={i} hex={colors[i]} label={role} onChange={(hex) => setColorAt(i, hex)} onClose={() => setPickerIdx(null)} />
                )}

                {i < adjusted.length - 1 && (
                  <button
                    type="button"
                    className="plb-gap"
                    aria-label={`Insert a colour between position ${i + 1} and ${i + 2}. Right-click, or open the menu key, to insert more than one`}
                    title="Insert a colour here. Right-click for more"
                    onClick={() => insertBetween(i)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setTintsIdx(null); setPickerIdx(null)
                      const synthetic = (e.clientX === 0 && e.clientY === 0) || e.detail === 0
                      const pos = synthetic
                        ? (() => { const r = e.currentTarget.getBoundingClientRect(); return { x: r.left, y: r.bottom, triggerTop: r.top } })()
                        : { x: e.clientX, y: e.clientY }
                      setCtxMenu({ kind: 'gap', i, ...pos })
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== 'ContextMenu' && !(e.key === 'F10' && e.shiftKey)) return
                      e.preventDefault()
                      setTintsIdx(null); setPickerIdx(null)
                      const r = e.currentTarget.getBoundingClientRect()
                      setCtxMenu({ kind: 'gap', i, x: r.left, y: r.bottom, triggerTop: r.top })
                    }}
                  >
                    <span className="plb-gap-dot"><IcoPlus size={13} /></span>
                  </button>
                )}
              </div>
            )
          })}
        </div>
        )}
        {/* Suggest / Explore: one docked panel beside the board (a bottom dock below
            1024, a sheet on a phone). It pushes the board and never covers it.
            `.plb-menuwrap` keeps the page's dismiss layer from closing it on a press
            inside it. */}
        {/* eslint-disable-next-line react-hooks/refs -- False positive: runs on a press, never during render. */}
        {galleryOpen && (() => {
          const suggested = galleryTab === 'variations'
          const mineColors = trialSnap?.mine || adjusted
          const q = exQuery.trim().toLowerCase()
          const match = (n) => !q || String(n).toLowerCase().includes(q)
          const searchable = galleryTab === 'brands' || communityRows.length > 12
          const shownPalettes = communityRows.filter(r => match(r.name))
          const shownBrands = openBrands.filter(b => match(b.name))
          const shownLocked = lockedBrands.filter(p => match(p.label))
          const noun = galleryTab === 'brands' ? 'brands' : 'palettes'
          const noMatch = Boolean(q) && (galleryTab === 'brands' ? shownBrands.length + shownLocked.length : shownPalettes.length) === 0
          const rowLabel = (name, detail, on) => (on ? `${name}, on your board. Press again to go back to your palette.` : detail ? `${name}: ${detail}` : name)
          const clearSearch = () => { setExQuery(''); document.getElementById('plb-sx-search')?.focus() }
          return (
            <div
              className="plb-menuwrap plb-sx"
              ref={galleryRef}
              data-snap={sheetFull ? 'full' : 'peek'}
              role={wideDock ? 'complementary' : 'dialog'}
              aria-modal={wideDock ? undefined : 'false'}
              aria-label="Explore palettes and brands"
              data-lenis-prevent
            >
              <button type="button" className="plb-sx-handle" aria-label={sheetFull ? 'Collapse' : 'Expand'} onClick={() => setSheetFull(f => !f)}><span aria-hidden="true" /></button>
              <div className="plb-sx-head">
                <div className="plb-menu-title">Explore</div>
                <SlidePills className="tl-pills plb-sg-tabs" role="tablist" aria-label="Explore sections" onKeyDown={onExploreTabKey} value={galleryTab}>
                  {EXPLORE_TABS.map(({ id: tab, label }) => (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      id={`plb-ex-tab-${tab}`}
                      aria-selected={galleryTab === tab}
                      aria-controls={galleryTab === tab ? `plb-ex-panel-${tab}` : undefined}
                      tabIndex={galleryTab === tab ? 0 : -1}
                      className={galleryTab === tab ? 'tl-pill is-on' : 'tl-pill'}
                      onClick={() => setGalleryTab(tab)}
                    >
                      {label}
                    </button>
                  ))}
                </SlidePills>
                <button type="button" className="plb-pop-x" aria-label="Close" onClick={closeAllMenus}><IcoX /></button>
              </div>
              <YourPaletteRow
                colors={mineColors}
                detail={suggested ? `Balance ${trialSnap?.before ?? paletteScore}` : null}
                help={suggested ? 'It scores tone range, evenness, chroma profile and distinctness.' : null}
                onCompare={panelApplied?.compare ? () => { setGalleryOpen(false); setPreview({ mode: siteTheme, scene: DEFAULT_SCENE, compare: panelApplied.compare }) } : null}
                compareLabel={`Compare ${panelApplied?.name || 'the applied option'} with your palette`}
              />
              <div className="plb-sx-body" ref={scrollCue} role="tabpanel" id={`plb-ex-panel-${galleryTab}`} aria-labelledby={`plb-ex-tab-${galleryTab}`}>
                {suggested && (variations.length === 0 ? (
                  <p className="plb-sx-intro">Variations need at least two colours. Add another colour to the board to see them.</p>
                ) : (
                  <>
                    <p className="plb-sx-intro plb-sx-intro--sg">Each one reworks the colours on your board. Click one to try it, and click it again to go back.</p>
                    <RovingRows>
                      {variationGroups.map(group => (
                        <section key={group.label} aria-label={group.label}>
                          <h3 className="plb-sx-group">{group.label}</h3>
                          <ul className="plb-sw-list" role="list">
                            {group.items.map(v => {
                              const gated = !isPro && !freeVarIds.has(v.id)
                              const active = panelApplied?.kind === 'variation' && panelApplied.id === v.id
                              return (
                                <SwatchRow
                                  key={v.id}
                                  id={`var-${v.id}`}
                                  variant={gated ? 'gate' : 'press'}
                                  name={v.label}
                                  detail={v.desc}
                                  meta={v.score}
                                  colors={gated ? undefined : v.colors}
                                  slots={v.colors.length}
                                  applied={active}
                                  mine={mineColors}
                                  ariaLabel={gated ? `${v.label}, comes with Pro. Opens Pro plans.` : rowLabel(v.label, v.desc, active)}
                                  // eslint-disable-next-line react-hooks/refs -- False positive: runs on a press, never during render.
                                  onPress={() => pickVariation(v, gated)}
                                />
                              )
                            })}
                          </ul>
                        </section>
                      ))}
                    </RovingRows>
                    {!isPro && variations.length > freeVarIds.size && (
                      <ProBlock
                        heading={`${variations.length - freeVarIds.size} more ${variations.length - freeVarIds.size === 1 ? 'variation' : 'variations'} with Pro`}
                        body={`The ${freeVarIds.size} best-balanced ones are yours free.`}
                        gate="palette-variation-apply"
                        onNavigate={() => setGalleryOpen(false)}
                      />
                    )}
                  </>
                ))}

                {!suggested && (
                  <>
                    <p className="plb-sx-intro">{galleryTab === 'brands'
                      ? 'Loads a brand’s published colours and its colour system. Click it again to go back.'
                      : 'Loads a palette in place of yours. Click it again to go back.'}</p>
                    {searchable && (
                      <div className="plb-sx-search">
                        <IcoSearchSm />
                        <label className="sr-only" htmlFor="plb-sx-search">{`Search ${noun}`}</label>
                        <input
                          id="plb-sx-search"
                          type="search"
                          enterKeyHint="search"
                          autoComplete="off"
                          placeholder={`Search ${noun}`}
                          value={exQuery}
                          onFocus={() => { if (!wideDock && window.matchMedia?.('(max-width: 640px)').matches) setSheetFull(true) }}
                          onChange={(e) => setExQuery(e.target.value)}
                        />
                      </div>
                    )}
                    {noMatch ? (
                      <p className="plb-sx-note">No {noun} match &ldquo;{exQuery.trim()}&rdquo;. <button type="button" className="plb-sx-link" onClick={clearSearch}>Clear search</button></p>
                    ) : (
                      <RovingRows>
                        <ul className="plb-sw-list" role="list">
                          {galleryTab === 'community' && shownPalettes.map(p => {
                            const on = importedGalleryId === p.id
                            return (
                              <SwatchRow key={p.id} id={`pal-${p.id}`} name={p.name} colors={p.colors} applied={on} mine={mineColors}
                                // eslint-disable-next-line react-hooks/refs -- False positive: runs on a press, never during render.
                                ariaLabel={rowLabel(p.name, '', on)} onPress={() => importGalleryPalette(p.colors, p.name, p.id)} />
                            )
                          })}
                          {galleryTab === 'brands' && shownBrands.map(b => {
                            const on = importedGalleryId === brandTickId(b)
                            return (
                              <SwatchRow key={b.id} id={`brand-${b.id}`} name={b.name} colors={b.colors} applied={on} mine={mineColors}
                                // eslint-disable-next-line react-hooks/refs -- False positive: runs on a press, never during render.
                                ariaLabel={rowLabel(b.name, '', on)} onPress={() => pickBrand(b)} />
                            )
                          })}
                          {galleryTab === 'brands' && !proPending && shownLocked.map(p => (
                            <SwatchRow key={p.id} id={`lock-${p.id}`} variant="static" name={p.label} slots={p.slots} />
                          ))}
                        </ul>
                      </RovingRows>
                    )}
                    {proPending && <RowSkeletons />}
                    {proPending && <ProLibraryStatus library={proLib} noun={galleryTab === 'brands' ? 'brand library' : 'palette library'} />}
                    {!proPending && galleryTab === 'community' && communityLocked > 0 && (
                      <ProBlock
                        gate="palette-builder-community-lock"
                        heading={`Another ${communityLocked} ${communityLocked === 1 ? 'palette' : 'palettes'} with Pro`}
                        body={`Free covers ${communityRows.length} of the ${LIBRARY_TOTALS.curatedPalettes} curated palettes.`}
                      />
                    )}
                    {!proPending && galleryTab === 'brands' && lockedBrandCount > 0 && (
                      <ProBlock
                        gate="palette-builder-brand-lock"
                        heading={`Another ${lockedBrandCount} brand ${lockedBrandCount === 1 ? 'system' : 'systems'} with Pro`}
                        body="Each brand loads its whole colour system, not only its swatches."
                      />
                    )}
                    {galleryTab === 'community' && (
                      <div className="plb-sx-foot">Browse the full set in <Link to="/discover" onClick={() => setGalleryOpen(false)}>Discover</Link></div>
                    )}
                  </>
                )}
              </div>
            </div>
          )
        })()}
        {/* The ADD rail (D:1037-1040). */}
        <button type="button" className="plb-add" onClick={addCol} aria-label="Add a colour">
          <ToolIcon name="plus" size={19} />
          <span className="plb-add-label">Add</span>
        </button>
      </div>

      {/* ── Colour actions / insert menus (right-click and ⋯) ── */}
      {!desk && ctxMenu && ctxMenu.kind === 'gap' && (
        <div className="plb-pop plb-ctx" role="menu" aria-label="Insert colours" ref={ctxMenuRef}>
          {/* eslint-disable-next-line react-hooks/refs -- False positive: runs on a press, never during render. */}
          {(() => {
            const ceiling = isPro ? HARD_MAX : PRO_MAX
            const room = ceiling - colors.length
            const hardRoom = HARD_MAX - colors.length
            const counts = [1, 2, 3, 4].filter(n => n <= hardRoom)
            if (counts.length === 0) {
              return (
                <div className="plb-ctx-item plb-ctx-item--muted" role="menuitem" aria-disabled="true">
                  Palette is full at {HARD_MAX} colours
                </div>
              )
            }
            return counts.map(n => {
              const gated = n > room
              return (
                <button
                  key={n}
                  type="button"
                  role="menuitem"
                  className="plb-ctx-item"
                  onClick={() => {
                    const at = ctxMenu.i
                    setCtxMenu(null)
                    if (gated) {
                      openProModal({ gate: 'palette-colour-cap', eyebrow: 'Pro palettes', title: `Room for ${HARD_MAX} colours`, subtitle: `Your ${colors.length} colours stay as they are. Pro takes a palette up to ${HARD_MAX}.`, colors, limit: PRO_MAX, max: HARD_MAX })
                      return
                    }
                    insertBetweenMany(at, n)
                  }}
                >
                  <IcoPlus size={15} /> Insert {n} colour{n === 1 ? '' : 's'}
                  {gated && <span className="plb-ctx-pro">Pro</span>}
                </button>
              )
            })
          })()}
        </div>
      )}
      {/* Under 768px the colour actions are the shared bottom action sheet, the
          same one every other phone menu uses. The row callbacks touch refs, but
          only when a row is chosen, never during render. */}
      {/* eslint-disable-next-line react-hooks/refs */}
      {!desk && ctxMenu && ctxMenu.kind !== 'gap' && phone && (() => {
        const i = ctxMenu.i
        const stay = (fn) => () => { fn(); closeCtxMenu(i) }
        return (
          <Menu
            open
            onClose={() => setCtxMenu(null)}
            anchor={ctxMenu.anchor}
            viaKeyboard={!!ctxMenu.keyboard}
            label="Colour actions"
            items={[
              { id: 'copy', label: 'Copy hex', icon: <IcoCopy />, onSelect: stay(() => onCopy?.(adjusted[i])) },
              { id: 'save', label: 'Save to project', icon: <ToolIcon name="bookmark-simple" size={14} />, onSelect: () => openSaveColour(i) },
              { id: 'seed', label: 'Use as seed', icon: <IcoShuffle />, onSelect: stay(() => setFromSeedInput(adjusted[i])) },
              { id: 'hct', label: 'Edit in HCT', icon: <ToolIcon name="pencil-simple" size={15} />, onSelect: () => openHctPicker(i) },
              { id: 'tints', label: 'View tints', icon: <IcoEye />, onSelect: () => openColPanel('tints', i) },
              { id: 'values', label: 'Colour values', icon: <ToolIcon name="swatches" size={14} />, onSelect: () => openColPanel('values', i) },
              { id: 'match', label: 'Nearest named colours', icon: <ToolIcon name="tag" size={14} />, pro: planKnown && !isPro, onSelect: () => openColPanel('match', i) },
              { id: 'contrast', label: 'Check contrast', icon: <ToolIcon name="check-circle" size={14} />, onSelect: () => openInContrast(i) },
              { id: 'lock', label: locked.has(i) ? 'Unlock' : 'Lock', icon: <IcoLock open={locked.has(i)} size={15} />, onSelect: stay(() => toggleLock(i)) },
              'sep',
              ...(i > 0 ? [{ id: 'left', label: 'Swap left', icon: <IcoArrowLeft />, onSelect: () => { swapCols(i, 'left'); closeCtxMenu(i - 1) } }] : []),
              ...(i < colors.length - 1 ? [{ id: 'right', label: 'Swap right', icon: <IcoArrowRight />, onSelect: () => { swapCols(i, 'right'); closeCtxMenu(i + 1) } }] : []),
              { id: 'insl', label: 'Insert left', icon: <IcoPlus size={15} />, onSelect: () => closeCtxMenu(i + (insertAt(i, midColor(colors[Math.max(0, i - 1)], colors[i])) ? 1 : 0)) },
              { id: 'insr', label: 'Insert right', icon: <IcoPlus size={15} />, onSelect: stay(() => insertBetween(i)) },
              ...(colors.length > 2 ? [{ id: 'remove', label: 'Remove', icon: <IcoX />, danger: true, onSelect: () => removeCol(i, null, true) }] : []),
            ]}
          />
        )
      })()}
      {!desk && ctxMenu && ctxMenu.kind !== 'gap' && !phone && (
        <div className="plb-pop plb-ctx" role="menu" aria-label="Colour actions" ref={ctxMenuRef} tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              // Close without trapping: focus goes back to the trigger and this Tab carries on from it.
              if (ctxTriggerRef.current?.isConnected) ctxTriggerRef.current.focus({ preventScroll: true })
              setCtxMenu(null)
              return
            }
            if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
            e.preventDefault()
            const items = [...e.currentTarget.querySelectorAll('button[role="menuitem"]')]
            const current = items.indexOf(document.activeElement)
            // Focus on the menu itself (no row yet): Down enters at the top, Up at the bottom.
            const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1
              : current < 0 ? (e.key === 'ArrowDown' ? 0 : items.length - 1)
              : (current + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
            items[next]?.focus({ preventScroll: true })
            items[next]?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
          }}>
          <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => { onCopy?.(adjusted[ctxMenu.i]); closeCtxMenu(ctxMenu.i) }}><IcoCopy /> Copy hex</button>
          <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => openSaveColour(ctxMenu.i)}><ToolIcon name="bookmark-simple" size={14} /> Save to project</button>
          <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => { setFromSeedInput(adjusted[ctxMenu.i]); closeCtxMenu(ctxMenu.i) }}><IcoShuffle /> Use as seed</button>
          <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => openHctPicker(ctxMenu.i)}><ToolIcon name="pencil-simple" size={15} /> Edit in HCT</button>
          <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => openColPanel('tints', ctxMenu.i)}><IcoEye /> View tints</button>
          <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => openColPanel('values', ctxMenu.i)}><ToolIcon name="swatches" size={14} /> Colour values</button>
          <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => openColPanel('match', ctxMenu.i)}><ToolIcon name="tag" size={14} /> Nearest named colours{planKnown && !isPro && <span className="plb-ctx-pro">Pro</span>}</button>
          <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => openInContrast(ctxMenu.i)}><ToolIcon name="check-circle" size={14} /> Check contrast</button>
          <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => { toggleLock(ctxMenu.i); closeCtxMenu(ctxMenu.i) }}>
            <IcoLock open={locked.has(ctxMenu.i)} size={15} /> {locked.has(ctxMenu.i) ? 'Unlock' : 'Lock'}
          </button>
          <div className="plb-ctx-sep" aria-hidden="true" />
          {ctxMenu.i > 0 && (
            <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => { swapCols(ctxMenu.i, 'left'); closeCtxMenu(ctxMenu.i - 1) }}><IcoArrowLeft /> Swap left</button>
          )}
          {ctxMenu.i < colors.length - 1 && (
            <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => { swapCols(ctxMenu.i, 'right'); closeCtxMenu(ctxMenu.i + 1) }}><IcoArrowRight /> Swap right</button>
          )}
          <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => { closeCtxMenu(ctxMenu.i + (insertAt(ctxMenu.i, midColor(colors[Math.max(0, ctxMenu.i - 1)], colors[ctxMenu.i])) ? 1 : 0)) }}><IcoPlus size={15} /> Insert left</button>
          <button type="button" role="menuitem" className="plb-ctx-item" onClick={() => { insertBetween(ctxMenu.i); closeCtxMenu(ctxMenu.i) }}><IcoPlus size={15} /> Insert right</button>
          {colors.length > 2 && (
            <button type="button" role="menuitem" className="plb-ctx-item plb-ctx-item--danger" onClick={(e) => { removeCol(ctxMenu.i, e); setCtxMenu(null) }}><IcoX /> Remove</button>
          )}
        </div>
      )}

      {colourSaveIdx != null && adjusted[colourSaveIdx] && (
        <SaveColourDialog
          hex={adjusted[colourSaveIdx].toUpperCase()}
          name={columnNames[colourSaveIdx]}
          projects={projects}
          loading={projectsLoading}
          currentId={design?.source?.projectId}
          onChoose={chooseColourProject}
          onSavePalette={() => { setColourSaveIdx(null); afterDialogBack(coachSave) }}
          onClose={closeSaveColour}
        />
      )}

      {histOpen && (
        <div className="plb-menuwrap plb-float">
          <div className="plb-menu plb-histmenu" role="menu" aria-label="Palette history" data-lenis-prevent>
            <div className="plb-float-head">
              <div className="plb-menu-title">History</div>
              <button type="button" className="plb-pop-x" aria-label="Close" onClick={closeAllMenus}><IcoX /></button>
            </div>
            {history.length === 0 ? (
              <div className="plb-menu-sub">No history yet. Every palette you build lands here automatically</div>
            ) : (
              <>
                <div className="plb-scrolllist">
                  {history.map((h, i) => (
                    <button
                      key={`${h.at}-${i}`}
                      type="button"
                      role="menuitem"
                      className="plb-varrow"
                      onClick={() => {
                        applySnapshot(h)
                        setLiveMsg('Palette restored from history')
                        toast?.('Palette restored from history')
                        setHistOpen(false)
                      }}
                    >
                      <span className="plb-strip" aria-hidden="true">
                        {h.colors.slice(0, 6).map((c, k) => <span key={k} className="plb-strip-c" ref={barRef(c)} />)}
                      </span>
                      <span className="plb-varrow-name">{h.colors.length} colours<small>{timeAgo(h.at)}</small></span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="plb-menu-item plb-histclear"
                  onClick={() => { setHistory([]); try { localStorage.removeItem(HISTORY_KEY) } catch { /* disabled */ } }}
                >
                  Clear history
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {saveOpen && (
        <SaveShareMenu
          label="Save, share and export this palette"
          name={saveName}
          onNameChange={(v) => { setSaveName(v); setSaveNameError('') }}
          onSave={doSave}
          busy={authLoading}
          nameError={saveNameError}
          note={saveNote}
          saveError={saveError}
          refusalTestId="palette-save-refusal"
          focusOnOpen={saveFromCoach}
          selectOnFocus={saveFromCoach}
          projects={projects}
          current={projects.find((p) => p.id === design?.source?.projectId) || null}
          onOverwrite={(p) => saveOver(p, {
            // As for a new project: the colours on screen, not the ones from before the short save delay.
            patch: displayOnlyRef.current ? undefined : { palette: liveBoardRef.current },
            onDone: (result) => { if (result !== 'undone') closeSaveMenu() },
          })}
          onClose={closeAllMenus}
          share={(
            <button type="button" className="plb-menu-item" onClick={() => { onCopy?.(shareLink()); closeSaveMenu() }}><IcoCopy /> Copy link to this palette</button>
          )}
          exports={(
            <>
              <button type="button" className="plb-menu-item" onClick={() => { copyCssExport(); closeSaveMenu() }}><IcoCopy /> Copy CSS variables</button>
              {phone && (
                <button type="button" className="plb-menu-item" aria-haspopup="dialog" onClick={() => { closeSaveMenu(); setCssSheetOpen(true) }}><ToolIcon name="code" size={16} /> Show CSS</button>
              )}
              <button type="button" className="plb-menu-item" onClick={() => { onCopy?.(adjusted.join(', ')); closeSaveMenu() }}><IcoCopy /> Copy hex values</button>
              <button type="button" className="plb-menu-item" aria-haspopup="dialog" onClick={openPngSheet}><IcoDownload /> Download colour page</button>
            </>
          )}
          after={(
            <>
              <div className="plb-menu-sub">Community</div>
              <button
                type="button"
                className="plb-menu-item"
                onClick={openSubmit}
                disabled={authLoading}
                aria-busy={authLoading || undefined}
                title={authLoading ? 'Checking your account…' : undefined}
              ><IcoUsers /> Submit to the community…</button>
            </>
          )}
        />
      )}

      {/* ── From image ──
          The view is components/palette/FromImageDialog; the photo, markers and
          every action stay here because they read and write the board. Every
          marker is a normalised coordinate in the SOURCE and the stage takes the
          photo's own ratio, so the two coordinate spaces are the same space. */}
      {imgOpen && (
        <FromImageDialog
          dialogRef={imageDialogRef}
          onClose={closeImageDialog}
          phone={imgPhone}
          error={imgError}
          errorSeq={imgErrorSeq}
          loading={imgLoading}
          status={imgMax ? `${IMG_POINT_MAX} is the most. Remove one to add another.` : imgStatus}
          src={imgSrc}
          aspect={imgAspect}
          sample={imgSample}
          points={imgPoints}
          active={imgActive}
          epoch={imgEpoch}
          intro={imgIntro}
          stageRef={imgStageRef}
          loupeRef={imgLoupeRef}
          onStagePointerDown={onImageStageDown}
          onPointPointerDown={onImagePointDown}
          onPointFocus={onImagePointFocus}
          onPointKeyDown={onImagePointKey}
          onSelect={setImgActive}
          onRemovePoint={removeImagePoint}
          mood={imgMood}
          onMood={changeImageMood}
          clusters={imgClusters}
          count={imgPoints.length || imgWant}
          onStep={stepImageCount}
          canDec={imgSrc ? !imgLoading && imgPoints.length > 2 : imgWant > 2}
          canInc={imgSrc ? !imgLoading && Boolean(imgNext) : imgWant < IMG_POINT_MAX}
          maxPoints={IMG_POINT_MAX}
          fewColours={imgFew}
          lockedCount={imgPlan.locked.size}
          usedCount={imgPlan.used}
          trimmed={imgPlan.trimmed}
          ceiling={imgCeiling}
          addRoom={imgAddRoom}
          proHasRoom={!isPro && colors.length < HARD_MAX}
          onChoose={() => fileRef.current?.click()}
          onSample={loadSample}
          onReset={autoExtractImage}
          onRemovePhoto={clearImage}
          onAdd={() => applyImagePalette('add')}
          onReplace={() => applyImagePalette('replace')}
        />
      )}

      {/* ── Preview dialog ── */}
      {preview && (
        <Suspense fallback={null}>
          <PalettePreviewDialog
            preview={preview}
            onChange={(patch) => { if (patch.scene) setLastScene(patch.scene); setPreview((p) => (p ? { ...p, ...patch } : p)) }}
            onClose={closePreview}
            colors={adjusted}
            paletteScore={paletteScore}
            harmony={harmony}
            vision={activeVision}
            visionLabel={visionMode(activeVision).name}
            onResetVision={() => changeVision('normal')}
            isPro={isPro}
            planKnown={planKnown}
            onUnlock={(scene) => openProModal({ gate: 'palette-preview-scene', eyebrow: 'Pro palette previews', title: `Preview ${scene.name.toLowerCase()}`, subtitle: `See your palette on all ${PREVIEW_SCENES.length} previews, in light and dark.`, name: scene.name })}
            onUse={() => { applyPalette(preview.compare.colors, `Applied variation: ${preview.compare.label}`); setPreview(null) }}
          />
        </Suspense>
      )}

      {/* ── Submit-to-community popup (Wave 5 items 20–22) ──
          Only ever mounted for a signed-in user — see openSubmit above. */}
      {submitOpen && uid && (
        <div
          className="plb-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Submit palette to the community"
          tabIndex={-1}
          ref={submitDialogRef}
          onPointerDown={(e) => { if (e.target === e.currentTarget) setSubmitOpen(false) }}
        >
          <div className="plb-modal-card plb-submitcard">
            <div className="plb-modal-head">
              <span className="plb-pop-title">Submit to the community</span>
              <button type="button" className="plb-pop-x" aria-label="Close" onClick={() => setSubmitOpen(false)}><IcoX /></button>
            </div>

            {/* Palette preview */}
            <div className="plb-submit-strip" aria-hidden="true">
              {adjusted.map((c, i) => (
                <span key={i} className="plb-submit-sw" style={{ background: c }} />
              ))}
            </div>

            {!handle && !ownerHandle ? (
              <>
                <div className="plb-menu-sub">Choose your community handle</div>
                <p className="plb-submit-hint">This is the name shown on everything you post. Letters, numbers and underscores — pick it once.</p>
                <div className="plb-menu-row">
                  <input
                    type="text"
                    value={handleInput}
                    onChange={(e) => { setHandleInput(e.target.value); setHandleErr('') }}
                    onKeyDown={(e) => { if (e.key === 'Enter') saveHandle() }}
                    placeholder="yourhandle"
                    aria-label="Community handle"
                    maxLength={20}
                    spellCheck="false"
                    autoComplete="off"
                  />
                  <button type="button" className="btn btn-s btn-accent" onClick={saveHandle}>Set handle</button>
                </div>
                {handleErr && <p className="plb-submit-err" role="alert">{handleErr}</p>}
              </>
            ) : (
              <>
                <div className="plb-submit-as">
                  Posting as <strong>{ownerHandle?.publicHandle || `@${handle}`}</strong>
                  {!ownerHandle && <button type="button" className="plb-linkbtn" onClick={() => { setHandle(''); setHandleErr('') }}>change</button>}
                </div>
                <div className="plb-menu-sub">Palette name</div>
                <div className="plb-menu-row">
                  <input
                    type="text"
                    value={submitName}
                    onChange={(e) => { setSubmitName(e.target.value); setSubmitErr('') }}
                    onKeyDown={(e) => { if (e.key === 'Enter') submitToCommunity() }}
                    placeholder="Palette name…"
                    aria-label="Palette name for the community"
                  />
                  <button
                    type="button"
                    className="btn btn-s plb-dice"
                    onClick={() => { setSubmitName(randomPaletteName(adjusted)); setSubmitErr('') }}
                    title="Generate a themed name"
                    aria-label="Generate a themed name"
                  >
                    <IcoDice />
                  </button>
                </div>
                {submitErr && <p className="plb-submit-err" role="alert">{submitErr}</p>}
                <div className="plb-modal-actions">
                  <button type="button" className="btn btn-s btn-accent" onClick={submitToCommunity}>Submit palette</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── ADJUST BAR: one row, signed values ──
          The footer is a size container: from 720px wide it shows the four
          sliders in a row; narrower it shows a pill per field and the one slider
          the pill picks. Either way it is one row of controls and never wraps
          (see palette-builder.css). */}
      {desk && (
        <BoardDock
          colors={adjusted}
          role={picked != null ? sentence(roleLabel(harmony, picked)) : ''}
          picked={picked != null && picked < adjusted.length ? picked : null}
          tab={pickedTab}
          onTab={(tab) => showTab(picked, tab)}
          onDone={() => { const at = picked; letGo(); columnRefs.current[at]?.querySelector('[data-pal=hit]')?.focus({ preventScroll: true }) }}
          onDrag={setSliding}
          onColour={(hex) => setColorAt(picked, hex)}
          onCopy={(value) => onCopy?.(value)}
          onTint={openInTint}
          isPro={isPro}
          planKnown={planKnown}
          adjust={adjust}
          fields={ADJUST_FIELDS}
          tracks={trackGradients}
          dirty={adjustDirty}
          onAdjust={(key, v) => setAdjust(prev => ({ ...prev, [key]: v }))}
          onReset={() => setAdjust(ZERO_ADJUST)}
          onFocusAll={setAllOn}
        />
      )}
      {!desk && <footer className="plb-adjust" role="group" aria-label="Adjust every colour">
        <div className="plb-adjust-bar">
          <span className="plb-adjust-cell plb-adjust-cell--ico">
            <ToolIcon name="sliders-horizontal" size={16} className="plb-adjust-ico" />
            <span className="plb-adjust-caption">Adjusts every colour</span>
          </span>
          {/* One grid for the four sliders, so every field shares one column width.
              Below 720px only the chosen field's slider shows, so each id stays on
              its own slider and Hue, the default, keeps #plb-h on screen. */}
          <div className="plb-adjust-fields plb-adjust-one">
            {ADJUST_FIELDS.map(f => adjustSlider(f, `plb-${f.key}`, f.key === adjustField ? 'plb-adjust-field is-chosen' : 'plb-adjust-field'))}
          </div>
          <div className="plb-adjust-pick">
            <ToolPills
              label="Adjustment to show"
              shape="block"
              value={adjustField}
              onChange={setAdjustField}
              options={ADJUST_FIELDS.map(f => ({
                value: f.key,
                ariaLabel: adjust[f.key] !== 0 ? `${f.label}, changed` : f.label,
                label: <span className="plb-adjust-pill">{f.label}{adjust[f.key] !== 0 && <span className="plb-adjust-dot" aria-hidden="true" />}</span>,
              }))}
            />
          </div>
          {/* Always laid out, so that the first nudge of a slider does not
              reflow the bar under the pointer; hidden until there is something
              to reset. */}
          <span className="plb-adjust-cell plb-adjust-cell--reset">
            <button
              type="button"
              className={adjustDirty ? 'tl-btn plb-adjust-reset' : 'tl-btn plb-adjust-reset is-idle'}
              onClick={() => setAdjust(ZERO_ADJUST)}
              disabled={!adjustDirty}
              aria-hidden={!adjustDirty || undefined}
              tabIndex={adjustDirty ? undefined : -1}
              title="Reset all four adjustments to 0"
            >
              Reset all
            </button>
          </span>
        </div>
      </footer>}
      {keysOpen && (
        <div
          className="plb-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
          tabIndex={-1}
          ref={keysDialogRef}
          onPointerDown={(e) => { if (e.target === e.currentTarget) closeKeys() }}
        >
          <div className="plb-modal-card">
            <div className="plb-modal-head">
              <span className="plb-pop-title">Keyboard shortcuts</span>
              <button type="button" className="plb-pop-x" aria-label="Close" onClick={closeKeys}><IcoX /></button>
            </div>
            <dl className="plb-keys">
              {shortcutRows(mod).map(([keys, what]) => (
                <div className="plb-keys-row" key={keys}>
                  <dt>{what}</dt>
                  <dd><kbd>{keys}</kbd></dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
      {pngSheet && <KitPageSheet tool="palette" design={pngSheet.design} projectName={pngSheet.projectName} onClose={() => setPngSheet(null)} />}
      {phone && cssSheetOpen && (
        <PaletteCssSheet
          css={cssExport}
          onClose={closeCssSheet}
          onCopy={async () => {
            // Shut the sheet only once the copy has gone through; a refused
            // copy keeps it open beside the toast that says why.
            if (await copyCssExport() === true) setCssSheetOpen(false)
          }}
        />
      )}

      {/* Step 1 of the brand-kit walkthrough; renders nothing unless the
          visitor is in the flow. */}
      <UIKitGuide step="color" linked={initial.source === 'query' || initial.source === 'handoff'} />

      {coachOn && (
        <ChunkBoundary fallback={null}><Suspense fallback={null}><PaletteCoach
          beat={coachBeat}
          onNext={() => setCoachBeat(1)}
          onSave={coachSave}
          onDismiss={closeCoach}
          anchorSelector=".plb-adjust"
        />
        </Suspense></ChunkBoundary>
      )}
    </ToolLayout>
  )
}
