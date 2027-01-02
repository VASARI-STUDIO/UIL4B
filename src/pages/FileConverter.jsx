import MenuSelect from '../components/tool/MenuSelect'
import { useState, useCallback, useId, useMemo, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import useMediaQuery from '../hooks/useMediaQuery'
import JSZip from 'jszip'
import { ToolLayout, ToolButton } from '../components/tool/ToolLayout'
import SnapSlider from '../components/SnapSlider'
import ColorPickerPop from '../components/ColorPickerPop'
import DropZone from '../components/converter/DropZone'
import AnimationBuilder from '../components/converter/AnimationBuilder'
import EditBar from '../components/converter/EditBar'
import useEditHistory from '../components/converter/useEditHistory'
import {
  claimKept, enforceKeptLimit, releaseKept, takeTooBig, useKept, useKeptGeneration,
  useStoppedByLeaving, watchAccount,
} from '../components/converter/keptStore'
import JobStatus from '../components/converter/JobStatus'
import {
  REVEAL_QUERY, loadImage, revealResult, scrollDocTo, stickyTopOffset, useActionBarLift, useClipReveal, useGatedDownload,
} from '../components/converter/shared'
import {
  DRAFT_FORMATS,
  DRAFT_RESOLUTIONS,
  consumeImageHandoff,
  describeCompressionLimit,
  draftToConverterSettings,
  readImageHandoff,
} from '../utils/imageHandoff'
import {
  EXPORT_SCALES,
  SIZE_PRESETS,
  exceedsCanvasLimit,
} from '../utils/imageResize'
import {
  RADIUS_MAX, STILL_DEFAULTS, STILL_FITS, STILL_SPEC, STILL_TURNS,
  cleanSide, clampRadius, cropRect, drawStill, orientedSize, planStill, reorientBox, scalePlan, sizeWarning,
} from '../utils/stillEdit'
import { COLOURS_MAX, COLOURS_MIN, encodeIndexedPng, quantise } from '../utils/pngQuantise'
import { KB_MAX, KB_MIN, fitSummary, fitUnderBytes, targetBytes } from '../utils/fitUnderBytes'
import Segmented from '../components/converter/Segmented'
import ToolRail from '../components/converter/ToolRail'
import usePinnedPicture from '../components/converter/usePinnedPicture'
import { SIZE_DEFAULTS, activeOf, groupMarks, presentGroups, railPanelId } from '../components/converter/railGroups'
import CropBox from '../components/converter/CropBox'
import ResultPreview from '../components/converter/ResultPreview'
import {
  ADJUST_DEFAULTS, ADJUST_FIELDS, ANIMATION_FORMATS, AUDIO_FORMATS, CENSOR_DEFAULTS, CENSOR_MODES, CENSOR_STRENGTH, CORNER_DEFAULT, CORNER_MAX, CORNER_MIN, CROP_SHAPES, CUTOUTS, DIRECTIONS, DITHERS, FIT_MODES,
  FALLBACK_FPS, FPS_MAX, FPS_MIN, FRAME_EXPORTS, GIF_COLOURS_MAX, GIF_COLOURS_MIN,
  MAX_ANIMATION_SIDE, MAX_FRAMES as ENGINE_MAX_FRAMES, PLAY_OPTIONS, PROBE_MAX_BYTES, QUALITY_LEVELS, SPEEDS, TRANSPARENT, TURNS,
  adjustChanged, adjustCss, animatedImageSeconds, clampAdjust, clampBox, commitNumber, cropPlan, findVideoFormat, formatBytes, formatTime,
  KEY_DEFAULTS, KEY_TOLERANCE, fileFrameRate, fileHasSound, isHexColour, keepsSource, keptFrames, outputFrames, outputSize, ratePlan, resolveFill, reverseFits, soundState, spriteFits, spriteLayout, splitPngStream,
  VIDEO_FILE_FORMATS, videoToAnimationArgs, widthPlan,
} from '../utils/mediaEncode'
import { isAnimatedFile } from '../utils/animatedFile'
import { engineLoaded, getFfmpeg, resetFfmpeg, runJob } from '../utils/ffmpegEngine'
import {
  avifEncodeKnown, blobMatches, canEncodeAvif, usableFormat, withAvifIf,
} from '../utils/avifSupport'
// The stylesheet families this surface needs, split out of the one
// render-blocking global sheet (see src/styles/deferred/). They ride this
// route's own lazy chunk, so they arrive with it and never with the homepage.
// file-converter.css is the page's own sheet and holds every `fc` rule; it is
// root-scoped under `.fc`, which is what lets it win — import order does not.
import '../styles/deferred/studio.css'
import { useAuth } from '../contexts/AuthContext'
import AccountHint from '../components/tool/AccountHint'
import '../styles/deferred/tool-shell.css'
import '../styles/pages/file-converter.css'

// ── Constants ────────────────────────────────────────────────────────────────
const MODES = [
  { id: 'image', label: 'Image' },
  { id: 'animation', label: 'Animation' },
  { id: 'video', label: 'Video' },
  { id: 'frames', label: 'Extract frames' },
]

const OUTPUT_FORMATS = [
  { id: 'image/png', label: 'PNG', ext: 'png', lossy: false },
  { id: 'image/jpeg', label: 'JPEG', ext: 'jpg', lossy: true },
  { id: 'image/webp', label: 'WebP', ext: 'webp', lossy: true },
  { id: 'image/avif', label: 'AVIF', ext: 'avif', lossy: true },
  // ICO is assembled by hand (multi-size favicon of embedded PNGs), not by
  // canvas.toBlob — see encodeIco. Sizing/scale settings don't apply to it.
  { id: 'ico', label: 'ICO (favicon)', ext: 'ico', lossy: false, ico: true },
]

// Formats supported by the canvas frame encoder (Video → Frames). AVIF is
// excluded here on purpose, whatever the browser can do, to keep batch frame
// extraction on the formats every browser encodes; ICO only makes sense for
// still images. The still-image picker offers AVIF only where it is confirmed
// (see utils/avifSupport.js).
const FRAME_FORMATS = OUTPUT_FORMATS.filter(f => f.id !== 'image/avif' && !f.ico)

const ACCEPT_IMAGE = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/bmp,image/avif,image/x-icon,image/vnd.microsoft.icon,.png,.jpg,.jpeg,.webp,.gif,.svg,.bmp,.avif,.ico'
const ACCEPT_VIDEO = 'video/*,.mp4,.webm,.mov,.avi,.gif,.webp'

// Whether this browser can encode AVIF: null until the one-off probe answers,
// then true/false. A returning visit reads the remembered answer on first
// render, so the picker never changes shape after the first visit.
function useAvifEncode() {
  const [ok, setOk] = useState(avifEncodeKnown)
  useEffect(() => {
    if (ok !== null) return undefined
    let live = true
    canEncodeAvif().then(v => { if (live) setOk(v) })
    return () => { live = false }
  }, [ok])
  return ok
}

const LARGE_FILE_BYTES = 50 * 1024 * 1024 // 50 MB warning threshold
const MAX_FRAMES = 500 // frames per Extract run: a long clip at a high FPS can't freeze the tab
// How many frames a run over [from, to) makes at `fps` (before the cap): one per
// 1/fps step from `from`, so a 10.5 s clip at 1 fps is 11. The run, its toast and
// the estimate line all read this one number.
const frameCountFor = (from, to, fps) => Math.max(1, Math.ceil((to - from) * Math.max(0.1, Math.min(30, fps)) - 1e-9))

const QUALITY_SNAPS = [25, 50, 75, 90]
const QUALITY_DEFAULT = 90

// EXPORT_SCALES, SIZE_PRESETS, MAX_CANVAS_DIM and the sizing arithmetic all
// live in utils/imageResize.js — the encoder and the new output readout have to
// agree, and the order the two size controls apply in is a decision worth
// stating once rather than inlining twice.

// canvas.toBlob never settling (seen with some format/browser combos) would
// leave the converter stuck in its busy state, disabling every control. Fail
// the item instead so the batch — and the UI — always finishes.
const ENCODE_TIMEOUT_MS = 30000

// The ffmpeg.wasm engine — pinned, fetched from jsDelivr on first use, never
// from our origin, single-threaded on purpose — lives in utils/ffmpegEngine.js
// with the full reasoning. The animation builder is its second caller.

// ── Helpers ──────────────────────────────────────────────────────────────────
// Describes the size change between the original and converted file.
// dir: 'down' (smaller, good), 'up' (larger), 'same'.
function sizeDelta(orig, out) {
  if (!orig || out == null) return null
  const pct = Math.round((1 - out / orig) * 100)
  // The ink is picked by `dir` in file-converter.css (.fc-delta--down/up/same)
  // rather than returned here as an inline colour. It is the -strong inks, not
  // the raw state colours: this is 12px TEXT and the batch line sits on the
  // page ground, where --ok measured 4.32:1 in light (2026-09-09, every
  // width). --ok-strong is the text-grade step of the same hue in both themes.
  if (pct > 0) return { pct, dir: 'down', label: `${pct}% smaller` }
  if (pct < 0) return { pct, dir: 'up', label: `${Math.abs(pct)}% larger` }
  return { pct: 0, dir: 'same', label: 'same size' }
}

// Assembles a multi-size Windows ICO (favicon) from the source image: each
// entry is a PNG (valid in ICO since Vista), contain-fit on a transparent
// square so non-square sources aren't distorted.
const ICO_SIZES = [16, 32, 48]

async function encodeIco(img, iw, ih) {
  const pngs = []
  for (const s of ICO_SIZES) {
    const c = document.createElement('canvas')
    c.width = s
    c.height = s
    const ctx = c.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    const r = Math.min(s / iw, s / ih)
    const w = Math.max(1, Math.round(iw * r))
    const h = Math.max(1, Math.round(ih * r))
    ctx.drawImage(img, Math.round((s - w) / 2), Math.round((s - h) / 2), w, h)
    const blob = await new Promise((resolve, reject) => {
      c.toBlob(b => (b ? resolve(b) : reject(new Error('ICO export failed to encode'))), 'image/png')
    })
    pngs.push({ size: s, buf: new Uint8Array(await blob.arrayBuffer()) })
  }
  const headerSize = 6 + 16 * pngs.length
  const out = new Uint8Array(headerSize + pngs.reduce((sum, p) => sum + p.buf.length, 0))
  const dv = new DataView(out.buffer)
  dv.setUint16(2, 1, true) // type: icon
  dv.setUint16(4, pngs.length, true)
  let offset = headerSize
  pngs.forEach((p, i) => {
    const e = 6 + i * 16
    out[e] = p.size // width (0 would mean 256)
    out[e + 1] = p.size // height
    dv.setUint16(e + 4, 1, true) // colour planes
    dv.setUint16(e + 6, 32, true) // bits per pixel
    dv.setUint32(e + 8, p.buf.length, true)
    dv.setUint32(e + 12, offset, true)
    out.set(p.buf, offset)
    offset += p.buf.length
  })
  return new Blob([out], { type: 'image/x-icon' })
}

// Air left between the sticky chrome (app header plus tool toolbar) and a
// node scrolled up under it.
const STICKY_GAP = 16

// Frames are under a second apart, so their labels carry hundredths.
function formatFrameTime(seconds) {
  const cs = Math.round(seconds * 100)
  const two = n => String(n).padStart(2, '0')
  return `${Math.floor(cs / 6000)}:${two(Math.floor(cs / 100) % 60)}.${two(cs % 100)}`
}

// Land the visitor on their own images after a homepage hand-off: focus the
// queue region (so assistive tech is told the viewport moved and where to) and
// scroll it clear of the sticky bar. Called only once, only for a hand-off that
// produced at least one real item.
function revealQueue(node) {
  // Never yank focus out of a control the visitor already started using — this
  // fires a frame after mount, so in practice nothing is focused yet.
  const active = document.activeElement
  if (!active || active === document.body || active === document.documentElement) {
    // preventScroll: the browser's own focus scroll ignores the sticky bar, so
    // we do the positioning ourselves below.
    node.focus({ preventScroll: true })
  }
  scrollDocTo(Math.max(0, node.getBoundingClientRect().top + window.scrollY - stickyTopOffset() - STICKY_GAP))
}

// ── Component ────────────────────────────────────────────────────────────────
export default function FileConverter({ toast }) {
  // Pick up anything handed over in memory — the dashboard's quick-upload tile
  // (files only) or the homepage Image panel (files plus an output draft).
  //
  // Read during render, consume on commit: React can discard a render and run it
  // again, so emptying the slot in the initialiser would lose the payload before
  // the real mount. The commit effect below empties it exactly once, after which
  // a remount, Back/Forward navigation or a second visit sees nothing. A reload
  // or a direct visit legitimately finds nothing and shows the normal empty
  // choose/drop state — no picker is ever opened on mount.
  // Dropped as soon as its files are queued: from then on they are the queue's,
  // and a panel that starts afresh must not add them a second time.
  const [handoff, setHandoff] = useState(readImageHandoff)
  const dropHandoff = useCallback(() => setHandoff(null), [])
  useEffect(() => { consumeImageHandoff() }, [])
  // Files, settings and results are kept for this visit (keptStore). Claimed
  // during render so another account never sees a frame of the last one's.
  const { user, loading: authLoading } = useAuth()
  if (!authLoading) claimKept(user?.uid)
  const generation = useKeptGeneration()
  // A new hand-off is a new batch: it replaces whatever the Image tab held.
  useState(() => { if (handoff?.files?.length) releaseKept('img.') })
  useEffect(() => {
    watchAccount()
    if (takeTooBig()) toast('Those files were too large to keep while you were away. Add them again.', 'info')
    return () => enforceKeptLimit()
  }, [toast])
  // Image is the default tab; handed-over images therefore land on it. A known
  // ?mode= in the URL picks another tab once, on mount; anything else is ignored.
  // A hand-off or a ?mode= link says which tab; otherwise the one left open.
  const [askedMode] = useState(() => {
    if (handoff?.files?.length) return 'image'
    const asked = new URLSearchParams(window.location.search).get('mode')
    return MODES.some((m) => m.id === asked) ? asked : null
  })
  useState(() => { if (askedMode) releaseKept('page.mode') })
  const [mode, setMode] = useKept('page.mode', askedMode || 'image', true)
  const tabRefs = useRef({})

  // THE ARIA TABS PATTERN, including the keyboard half. These were four
  // buttons with aria-pressed — a toggle group — for what is a set of
  // mutually exclusive views, each replacing the one below. Arrow keys move
  // between tabs and select them; only the current tab is in the Tab order.
  const onTabKey = (e, i) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    let next = null
    if (step) next = (i + step + MODES.length) % MODES.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = MODES.length - 1
    if (next == null) return
    e.preventDefault()
    setMode(MODES[next].id)
    tabRefs.current[MODES[next].id]?.focus()
  }

  const navigate = useNavigate()
  const panelRef = useRef(null)
  useActionBarLift(panelRef)

  // A mode that holds files stays mounted, hidden, so changing tabs loses
  // nothing. An empty mode is not kept, which leaves one drop zone on the page.
  const [held, setHeld] = useState({})
  const holdImage = useCallback((on) => setHeld(h => (h.image === on ? h : { ...h, image: on })), [])
  const holdAnimation = useCallback((on) => setHeld(h => (h.animation === on ? h : { ...h, animation: on })), [])
  const holdVideo = useCallback((on) => setHeld(h => (h.video === on ? h : { ...h, video: on })), [])
  const holdFrames = useCallback((on) => setHeld(h => (h.frames === on ? h : { ...h, frames: on })), [])
  useEffect(() => {
    panelRef.current?.querySelectorAll('[hidden] video, [hidden] audio').forEach(el => el.pause())
  }, [mode])
  const modePanel = (id, node) => ((mode === id || held[id]) && (
    <div key={`${id}-${generation}`} className="fc-mode" data-fc-mode={id} hidden={mode !== id}>{node}</div>
  ))

  // An animated file sent across from the Image tab, until the Video tab has it.
  const [toVideo, setToVideo] = useState(null)
  // The button pressed goes with its tab, so focus moves to the tab that opens.
  const openInVideo = useCallback((file) => { setToVideo(file); setMode('video'); tabRefs.current.video?.focus() }, [setMode])
  const tookVideo = useCallback(() => setToVideo(null), [])

  return (
    <ToolLayout
      className="fc"
      title="File Converter"
      titleId="fc-title"
      items={[
        // 3D files are converted by their own tool; this action links to it.
        {
          id: '3d',
          align: 'end',
          priority: 1,
          render: () => (
            <ToolButton as={Link} to="/create/3d-converter" aria-label="Open the 3D Model Converter">
              3D Model Converter
            </ToolButton>
          ),
          menu: { label: 'Open the 3D Model Converter', onSelect: () => navigate('/create/3d-converter') },
        },
      ]}
    >
      <div className="fc-modes">
        <div className="fc-tabs" role="tablist" aria-label="Converter mode">
          {MODES.map((m, i) => (
            <button
              key={m.id}
              ref={el => { tabRefs.current[m.id] = el }}
              type="button"
              role="tab"
              id={`fc-tab-${m.id}`}
              aria-selected={mode === m.id}
              aria-controls={`fc-panel-${m.id}`}
              tabIndex={mode === m.id ? 0 : -1}
              className="fc-tab"
              onClick={() => setMode(m.id)}
              onKeyDown={e => onTabKey(e, i)}
            >
              {m.label}
            </button>
          ))}
        </div>
        {/* One intro at every width: a closed "How it works" row, so the tool is
            the first thing on screen and the copy is one tap away. */}
        <details className="fc-howto">
          <summary>How it works</summary>
          <div className="fc-about">
            <p>
              Convert images between PNG, JPEG, WebP and favicon ICO (and to AVIF
              where your browser can make it), build animations from frames, edit
              videos and GIFs (crop, turn, speed, reverse) and save them as GIF, WebP,
              APNG, MP4 or WebM, or pull frames out of a video.
            </p>
            <p>
              It all runs in your browser and your files are never uploaded. Image
              conversion works offline. The video tools download a converter engine,
              about 9 MB, from a public code CDN the first time you use one, then keep
              it cached.
            </p>
            {/* A .blend file is written only by Blender itself. */}
            <p>
              3D models have their own tool: the{' '}
              <Link to="/create/3d-converter">3D Model Converter</Link>. Writing
              Blender&apos;s .blend needs Blender running on a server, so it is not
              offered.
            </p>
          </div>
        </details>
      </div>

      <div className="fc-panel" ref={panelRef} role="tabpanel" id={`fc-panel-${mode}`} aria-labelledby={`fc-tab-${mode}`}>
        {modePanel('image', <ImageConvert toast={toast} initialFiles={handoff?.files} initialDraft={handoff?.draft} onSeeded={dropHandoff} visible={mode === 'image'} onHold={holdImage} onOpenInVideo={openInVideo} />)}
        {modePanel('animation', <AnimationBuilder toast={toast} onHold={holdAnimation} />)}
        {modePanel('video', <VideoConvert toast={toast} visible={mode === 'video'} onHold={holdVideo} incoming={toVideo} onTaken={tookVideo} />)}
        {modePanel('frames', <VideoFrames toast={toast} visible={mode === 'frames'} onHold={holdFrames} />)}
      </div>
    </ToolLayout>
  )
}

/** A size change as text plus its direction, which picks the ink. */
function Delta({ orig, out }) {
  const d = sizeDelta(orig, out)
  return d ? <span className={`fc-delta fc-delta--${d.dir}`}> · {d.label}</span> : null
}

const FIT_KB_DEFAULT = 100
const STAGE_MAX_SIDE = 960 // longest side of the crop preview, in canvas pixels

// canvas.toBlob yields null — or quietly a PNG — when the browser can't encode
// the requested format, and a callback that never fires would wedge a batch.
function canvasBlob(canvas, format, quality, label) {
  return new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error(`${label} export timed out`)), ENCODE_TIMEOUT_MS)
    canvas.toBlob(b => {
      clearTimeout(to)
      if (blobMatches(b, format)) resolve(b)
      else reject(new Error(`${label} export not supported by this browser`))
    }, format, quality)
  })
}

// ── Mode 1: Image format conversion ──────────────────────────────────────────
// The engine cannot read an animated WebP, so only GIF and animated PNG are
// offered the Video tab.
const isWebp = (f) => f.type === 'image/webp' || /\.webp$/i.test(f.name)
const isPng = (f) => /^image\/a?png$/.test(f.type) || /\.a?png$/i.test(f.name)

function AnimatedNote({ file, name, disabled, onOpen }) {
  const noteId = useId()
  if (isWebp(file)) return <p className="fc-note fc-note--warn">This is animated. Converting here keeps the first frame.</p>
  return (
    <>
      <p id={noteId} className="fc-note fc-note--warn">This is animated. Converting here keeps the first frame. Use the Video tab to keep it moving.</p>
      <button type="button" className="fc-btn" onClick={() => onOpen(file)} disabled={disabled} aria-label={`Open ${name} in the Video tab`} aria-describedby={noteId}>
        Open in Video tab
      </button>
    </>
  )
}

function ImageConvert({ toast, initialFiles, initialDraft, onSeeded, visible, onHold, onOpenInVideo }) {
  const gatedDownload = useGatedDownload()
  // Held by this panel, so its note stays once the hand-off itself is dropped.
  const [draft] = useState(initialDraft)
  // A homepage output draft is applied to the real controls once, on mount, and
  // then belongs to the visitor — nothing here keeps re-asserting it.
  const seeded = draft ? draftToConverterSettings(draft) : null
  const [items, setItems] = useKept('img.items', []) // { id, name, srcUrl, file, out:{blob,url,bytes,w,h} }
  // AVIF is offered only where the browser really encodes it. A handed-over
  // AVIF draft is held as asked and resolved below: it applies once the check
  // says yes, and quietly becomes WebP if it says no.
  const avifOk = useAvifEncode()
  const [chosenFormat, setFormat] = useKept('img.chosenFormat', () => seeded?.format ?? 'image/webp')
  const pickedFormat = usableFormat(chosenFormat, avifOk, 'image/webp')
  const outputFormats = withAvifIf(OUTPUT_FORMATS, avifOk)
  const [quality, setQuality] = useKept('img.quality', () => seeded?.quality ?? QUALITY_DEFAULT)
  const [maxDim, setMaxDim] = useKept('img.maxDim', () => seeded?.maxDim ?? 0) // 0 = keep original size
  const [renderScale, setRenderScale] = useKept('img.renderScale', 1) // @1x / @2x export
  const [jpegBg, setJpegBg] = useKept('img.jpegBg', '#ffffff') // fill behind transparency (JPEG has no alpha)
  const [busy, setBusy] = useState(false)
  const [zipping, setZipping] = useState(false)
  // The still editor's edits as one value, which Undo and Redo watch. The other
  // output settings stay plain state.
  const [edit, setEdit] = useKept('img.edit', STILL_DEFAULTS)
  const patch = useCallback((p) => setEdit(e => ({ ...e, ...p })), [setEdit])
  const [pngColours, setPngColours] = useKept('img.pngColours', 0) // 0 = full colour
  const [fitOn, setFitOn] = useKept('img.fitOn', false)
  const [fitKb, setFitKb] = useKept('img.fitKb', FIT_KB_DEFAULT)
  // Rounded corners need transparency, which JPEG lacks, so they save as PNG.
  const roundedForcesPng = edit.radius > 0 && pickedFormat === 'image/jpeg'
  const format = roundedForcesPng ? 'image/png' : pickedFormat
  const history = useEditHistory(edit, setEdit, visible && items.length > 0 && !busy, STILL_SPEC)
  const holds = items.length > 0
  useEffect(() => { onHold(holds) }, [holds, onHold])
  // The region holding the uploaded items + their output settings — the thing a
  // hand-off visitor actually came to look at.
  const queueRef = useRef(null)
  const gridRef = useRef(null)
  const revealNext = useRef(false)

  // Set while a batch runs. Still set on arrival means leaving stopped one.
  const [cut, setCut] = useKept('img.cut', false)
  useEffect(() => {
    if (!cut) return
    setCut(false)
    const left = items.filter(it => !it.out && !it.error).length
    if (left) toast(`Converting stopped when you left. ${left} image${left > 1 ? 's' : ''} still to convert.`, 'info')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Leaving stops a running batch. Its object URLs stay: the items are kept.
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  // THE SOURCE SIZE, READ ONCE, AS SOON AS THE FILE LANDS.
  //
  // Without it the panel could not say what "Size limit" and "Export Scale"
  // were going to do to an image — the user picked two multipliers against an
  // unknown and found out afterwards. Probing costs one decode per file and
  // it is what makes the output readout below possible.
  //
  // Failure is silent on purpose: a file the browser cannot decode will fail
  // again, loudly and with a real message, during conversion. Losing the
  // readout is not a reason to refuse the file.
  const probe = useCallback((item) => {
    // Only the first frame of an animation is converted here, so the card says so.
    if (item.file) isAnimatedFile(item.file).catch(() => false).then((animated) => {
      if (animated) setItems(prev => prev.map(it => (it.id === item.id ? { ...it, animated: true } : it)))
    })
    loadImage(item.srcUrl).then((img) => {
      const srcW = img.naturalWidth || img.width || 0
      const srcH = img.naturalHeight || img.height || 0
      if (!srcW || !srcH) return
      setItems(prev => prev.map(it => (it.id === item.id ? { ...it, srcW, srcH } : it)))
    }).catch(() => {
      setItems(prev => prev.map(it => (it.id === item.id ? { ...it, unreadable: true, error: 'This file could not be read as an image. Remove it or try another copy.' } : it)))
    })
  }, [setItems])
  // Files kept before their size had been read are read again.
  useEffect(() => {
    items.filter(it => !it.srcW && !it.error).forEach(probe)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Returns how many files were actually queued, so a caller can tell an
  // accepted batch from a wholly rejected one.
  const addFiles = useCallback((files) => {
    const arr = Array.from(files)
    const imgs = arr.filter(f => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp|avif|ico)$/i.test(f.name))
    if (!imgs.length) { toast('Please choose PNG, JPEG, WebP, GIF, SVG, BMP, AVIF or ICO images', 'error'); return 0 }
    const big = imgs.find(f => f.size > LARGE_FILE_BYTES)
    if (big) toast(`Heads up: ${big.name} is over 50 MB. It may be slow`, 'info')
    const next = imgs.map(f => ({
      id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2, 7)}`,
      name: f.name,
      file: f,
      srcUrl: URL.createObjectURL(f),
      out: null,
      error: null,
    }))
    setItems(prev => [...prev, ...next])

    next.forEach(probe)
    return imgs.length
  }, [toast, probe, setItems])

  // Seed from the hand-off exactly once on mount, then land the visitor on their
  // own images. They already did the "upload" on the homepage, so the drop zone
  // is the one thing they don't need to look at.
  //
  // This ONLY runs for a hand-off arrival. A direct visit, a reload, a Back/
  // Forward return and every manual drop/browse upload have no initialFiles and
  // never move the viewport. A hand-off whose files all fail validation queues
  // nothing, so we leave the visitor at the top with the toast — never scrolled
  // to an empty queue.
  useEffect(() => {
    if (!initialFiles?.length) return undefined
    const queued = addFiles(initialFiles)
    onSeeded()
    if (!queued) return undefined
    // The queue only exists after the seeding commit, and its cards need real
    // height before scrolling to them means anything. Wait for a laid-out node
    // rather than guessing a delay, and give up rather than spin forever.
    let raf = 0
    let frames = 0
    const whenLaidOut = () => {
      const node = queueRef.current
      if ((!node || node.getBoundingClientRect().height < 1) && frames++ < 30) {
        raf = requestAnimationFrame(whenLaidOut)
        return
      }
      if (node) revealQueue(node)
    }
    raf = requestAnimationFrame(whenLaidOut)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The pressed button leaves with its card, so focus moves to the card that
  // took its place, or to the drop zone when the queue is empty.
  const focusQueue = useCallback((index) => {
    requestAnimationFrame(() => {
      const removes = gridRef.current?.isConnected ? gridRef.current.querySelectorAll('.fc-remove') : []
      if (removes.length) removes[Math.min(index, removes.length - 1)].focus()
      else document.querySelector('.fc-mode:not([hidden])')?.querySelector('.fc-drop')?.focus()
    })
  }, [])

  const removeItem = useCallback((id, index) => {
    focusQueue(index)
    setItems(prev => prev.filter(it => {
      if (it.id === id) {
        if (it.srcUrl) URL.revokeObjectURL(it.srcUrl)
        if (it.out?.url) URL.revokeObjectURL(it.out.url)
        return false
      }
      return true
    }))
  }, [focusQueue, setItems])

  const clearAll = useCallback(() => {
    items.forEach(it => {
      if (it.srcUrl) URL.revokeObjectURL(it.srcUrl)
      if (it.out?.url) URL.revokeObjectURL(it.out.url)
    })
    setItems([])
    focusQueue(0)
  }, [items, focusQueue, setItems])

  // The crop box lives in the first image's picture (turned and flipped), and
  // every image in the batch is cut the same relative way (utils/stillEdit.js).
  // The crop and size controls read the first file that is not broken, so one
  // bad file at the head of a batch does not block them.
  const first = items.find(it => !it.unreadable) || items[0]
  const firstId = first?.id
  const firstUrl = first?.srcUrl
  const firstW = first?.srcW || 0
  const firstH = first?.srcH || 0
  const ref = firstW > 0 && firstH > 0 ? orientedSize(firstW, firstH, edit.turn) : null
  const refW = ref ? ref.w : 0
  const refH = ref ? ref.h : 0
  const cropOn = !!edit.box
  const stageRef = useRef(null)
  const lastFirst = useRef(firstId)
  const exactSize = edit.outW > 0 || edit.outH > 0
  const bothSides = edit.outW > 0 && edit.outH > 0

  // A different first image (or none) means the box no longer describes it.
  useEffect(() => {
    if (lastFirst.current !== firstId && edit.box) patch({ box: null })
    lastFirst.current = firstId
  }, [firstId, edit.box, patch])

  // Turning or flipping carries the box with the picture.
  const setLook = (next) => {
    setEdit(e => {
      const to = { ...e, ...next }
      if (!e.box || !firstW) return to
      return { ...to, box: reorientBox(e.box, firstW, firstH, e, to) }
    })
  }
  const setBoxField = (key, raw) => {
    if (!ref || !edit.box) return
    const room = { x: ref.w - edit.box.w, y: ref.h - edit.box.h, w: ref.w - edit.box.x, h: ref.h - edit.box.y }[key]
    const next = commitNumber(raw, { min: key === 'x' || key === 'y' ? 0 : 2, max: Math.max(0, room), fallback: edit.box[key] })
    patch({ box: clampBox({ ...edit.box, [key]: next }, ref.w, ref.h) })
  }
  const defaultBox = ref
    ? clampBox({ x: ref.w * 0.1, y: ref.h * 0.1, w: ref.w * 0.8, h: ref.h * 0.8 }, ref.w, ref.h)
    : null
  const setOutSide = (key, raw) => patch({ [key]: String(raw).trim() === '' ? 0 : cleanSide(raw) })

  // The crop stage: the first image, turned and flipped as set, drawn small.
  useEffect(() => {
    const canvas = stageRef.current
    if (!cropOn || !canvas || !firstUrl || !refW || !refH) return undefined
    let live = true
    loadImage(firstUrl).then((img) => {
      if (!live) return
      const k = Math.min(1, STAGE_MAX_SIDE / Math.max(refW, refH))
      const w = Math.max(1, Math.round(refW * k))
      const h = Math.max(1, Math.round(refH * k))
      canvas.width = w
      canvas.height = h
      const plan = { w, h, src: { x: 0, y: 0, w: refW, h: refH }, dest: { x: 0, y: 0, w, h } }
      drawStill(canvas.getContext('2d'), img, firstW, firstH, plan, { turn: edit.turn, flipH: edit.flipH, flipV: edit.flipV })
    }).catch(() => {})
    return () => { live = false }
  }, [cropOn, firstUrl, firstW, firstH, refW, refH, edit.turn, edit.flipH, edit.flipV])

  const convertOne = useCallback(async (item) => {
    const img = await loadImage(item.srcUrl)
    // SVGs without an intrinsic size can report 0×0 — rasterise those at 1024.
    const iw = img.naturalWidth || img.width || 1024
    const ih = img.naturalHeight || img.height || 1024
    if (format === 'ico') {
      const blob = await encodeIco(img, iw, ih)
      return { blob, url: URL.createObjectURL(blob), bytes: blob.size, w: 48, h: 48, note: `favicon • ${ICO_SIZES.join(' + ')} px`, noPreview: true }
    }
    const turned = orientedSize(iw, ih, edit.turn)
    const plan = planStill({
      srcW: iw,
      srcH: ih,
      turn: edit.turn,
      crop: cropRect(edit.box, refW, refH, turned.w, turned.h),
      outW: edit.outW,
      outH: edit.outH,
      fit: edit.fit,
      maxDim,
      renderScale,
    })
    if (exceedsCanvasLimit(plan.w, plan.h)) {
      throw new Error(plan.exact ? 'Too large to export. Pick a smaller size' : `Too large to export at @${renderScale}x. Pick a smaller size`)
    }
    // canvas.toBlob yields null — or quietly a PNG — when the browser can't
    // encode the requested format (notably AVIF in some browsers), and a
    // callback that never fires would wedge the whole batch in its busy state.
    // canvasBlob guards all three so each item records a clear error and the
    // batch keeps going, and nothing is saved under a name that isn't its real format.
    const label = OUTPUT_FORMATS.find(f => f.id === format)?.label || format
    const paint = (p, factor = 1) => {
      const canvas = document.createElement('canvas')
      canvas.width = p.w
      canvas.height = p.h
      drawStill(canvas.getContext('2d', { willReadFrequently: true }), img, iw, ih, p, {
        turn: edit.turn,
        flipH: edit.flipH,
        flipV: edit.flipV,
        radius: edit.radius * factor,
        background: format === 'image/jpeg' ? jpegBg : null,
      })
      return canvas
    }
    const lossy = async (q) => {
      const blob = await canvasBlob(paint(plan), format, q / 100, label)
      return { blob, bytes: blob.size, w: plan.w, h: plan.h }
    }
    // colours 0 is full colour (the browser's own PNG); anything else is the
    // median-cut palette written as an indexed PNG.
    const png = async (colours, scale = 100) => {
      const p = scalePlan(plan, scale / 100)
      const canvas = paint(p, scale / 100)
      let blob
      if (colours) {
        const { data } = canvas.getContext('2d').getImageData(0, 0, p.w, p.h)
        const q = quantise(data, colours)
        blob = new Blob([await encodeIndexedPng(p.w, p.h, q.indices, q.palette)], { type: 'image/png' })
      } else {
        blob = await canvasBlob(canvas, format, undefined, label)
      }
      return { blob, bytes: blob.size, w: p.w, h: p.h }
    }
    const isPng = format === 'image/png'
    const target = fitOn ? targetBytes(fitKb) : 0
    let made
    let detail = ''
    let missed = false
    if (target) {
      const found = await fitUnderBytes({
        target,
        kind: isPng ? 'png' : 'lossy',
        encode: isPng ? ({ colours, scale }) => png(colours, scale) : ({ quality: q }) => lossy(q),
      })
      made = found.result
      missed = !found.ok
      detail = fitSummary({ ok: found.ok, bytes: made.bytes, params: found.params }, target)
    } else if (isPng) {
      made = await png(pngColours)
      if (pngColours) detail = `Reduced to ${pngColours} colours`
    } else {
      made = await lossy(quality)
    }
    return { blob: made.blob, url: URL.createObjectURL(made.blob), bytes: made.bytes, w: made.w, h: made.h, detail, missed }
  }, [format, quality, maxDim, renderScale, jpegBg, edit, refW, refH, pngColours, fitOn, fitKb])

  const [convertProgress, setConvertProgress] = useState({ done: 0, total: 0 })

  // What a result was made with; a different value later marks it out of date.
  const settingsKey = JSON.stringify([format, quality, maxDim, renderScale, jpegBg, edit, pngColours, fitOn, fitKb])

  // `only` is the retry of skipped files; a click event means the whole queue.
  const convertAll = useCallback(async (only) => {
    const list = Array.isArray(only) ? only : items
    if (!list.length || busy) return
    const madeAs = OUTPUT_FORMATS.find(f => f.id === format)
    setBusy(true)
    setCut(true)
    setConvertProgress({ done: 0, total: list.length })
    let ok = 0
    let missed = 0
    for (let i = 0; i < list.length; i++) {
      const item = list[i]
      try {
        const out = { ...await convertOne(item), ext: madeAs.ext, label: madeAs.label, madeWith: settingsKey }
        if (!alive.current) { URL.revokeObjectURL(out.url); return }
        if (item.out?.url) URL.revokeObjectURL(item.out.url)
        ok++
        if (out.missed) missed++
        setItems(prev => prev.map(it => it.id === item.id ? { ...it, out, error: null, unreadable: false } : it))
        if (!item.srcW) probe(item)
      } catch (err) {
        if (!alive.current) return
        if (item.out?.url) URL.revokeObjectURL(item.out.url)
        setItems(prev => prev.map(it => it.id === item.id ? { ...it, out: null, error: err.message } : it))
      }
      setConvertProgress({ done: i + 1, total: list.length })
    }
    setBusy(false)
    setCut(false)
    const note = missed ? `. ${missed} couldn’t get under ${formatBytes(targetBytes(fitKb))}` : ''
    const skipped = list.length - ok
    toast(ok ? `Converted ${ok} image${ok > 1 ? 's' : ''}${skipped ? `. ${skipped} skipped` : ''}${note}` : 'Conversion failed', ok ? (missed || skipped ? 'info' : 'success') : 'error')
    revealNext.current = true
  }, [items, busy, convertOne, probe, toast, fitKb, format, settingsKey, setItems, setCut])

  // The converted files are the cards above the settings; on a one-column
  // bench the press happened below them. Measured once the finished cards are
  // drawn: a moment sooner, a card has no Download button yet and seems to fit.
  useEffect(() => {
    if (busy || !revealNext.current) return undefined
    revealNext.current = false
    const raf = requestAnimationFrame(() => revealResult(gridRef.current))
    return () => cancelAnimationFrame(raf)
  }, [busy])

  const fmt = OUTPUT_FORMATS.find(f => f.id === format)

  // Every item whose real pixel size is known, with the size it will come out
  // at under the CURRENT settings. Derived on render rather than stored: the
  // settings change far more often than the file list does, and a stored copy
  // is a second answer waiting to disagree with the encoder.
  const sized = items
    .filter(it => it.srcW > 0 && it.srcH > 0)
    .map(it => {
      const turned = orientedSize(it.srcW, it.srcH, edit.turn)
      const out = planStill({
        srcW: it.srcW,
        srcH: it.srcH,
        turn: edit.turn,
        crop: cropRect(edit.box, refW, refH, turned.w, turned.h),
        outW: edit.outW,
        outH: edit.outH,
        fit: edit.fit,
        maxDim,
        renderScale,
      })
      return { ...it, out }
    })
  const roundedHeld = sized.length && edit.radius > 0 ? clampRadius(edit.radius, sized[0].out.w, sized[0].out.h) : 0
  const widestOut = sized.length ? Math.max(...sized.map(it => Math.max(it.out.w, it.out.h))) : 0
  const anyCapped = sized.some(it => it.out.capped)
  const sizeNote = sizeWarning(edit, sized.map(it => it.out))

  // What a homepage output draft actually became here. Stated explicitly rather
  // than applied silently — including the part this converter cannot honour, so
  // "Lossless" is never implied where only a quality setting exists.
  // An AVIF draft is described only once the browser has said whether it can
  // deliver it, so the note never claims AVIF and then changes its mind.
  const draftWaitsOnAvif = draft?.format === 'image/avif' && avifOk === null
  const draftFormat = draft && DRAFT_FORMATS.find(f => f.id === usableFormat(draft.format, avifOk, 'image/webp'))
  const draftNotice = draft && !draftWaitsOnAvif && {
    applied: [
      draftFormat?.label || draft.format,
      DRAFT_RESOLUTIONS.find(r => r.id === draft.resolution)?.detail || 'source size',
      draftFormat?.lossless ? 'lossless' : `quality ${seeded.quality}%`,
    ].join(' · '),
    limit: describeCompressionLimit(draftFormat?.id ?? draft.format, draft.compression),
  }

  const downloadOne = useCallback((item) => {
    if (!item.out) return
    const base = item.name.replace(/\.[^.]+$/, '')
    gatedDownload(item.out.blob, `${base}.${item.out.ext}`, 'download the converted image')
  }, [gatedDownload])

  const downloadAll = useCallback(async () => {
    const ready = items.filter(it => it.out)
    if (!ready.length) return
    if (ready.length === 1) { downloadOne(ready[0]); return }
    setZipping(true)
    try {
      const zip = new JSZip()
      const used = new Set()
      ready.forEach(it => {
        let base = it.name.replace(/\.[^.]+$/, '')
        const { ext } = it.out
        let name = `${base}.${ext}`
        let n = 1
        while (used.has(name)) name = `${base}-${n++}.${ext}`
        used.add(name)
        zip.file(name, it.out.blob)
      })
      const content = await zip.generateAsync({ type: 'blob' })
      // Awaited, and the toast is conditional on it: the gate may open a signup
      // dialog and never download anything.
      const exts = new Set(ready.map(it => it.out.ext))
      const zipName = `converted-${exts.size === 1 ? [...exts][0] : 'images'}.zip`
      if (await gatedDownload(content, zipName, 'download the converted images')) {
        toast(`Downloaded ZIP with ${ready.length} images`)
      }
    } catch {
      toast('Failed to create ZIP file', 'error')
    }
    setZipping(false)
  }, [items, downloadOne, toast, gatedDownload])

  const readyCount = items.filter(it => it.out).length
  const stale = items.some(it => it.out && it.out.madeWith !== settingsKey)
  // Once everything that can convert has, the next thing to do is take it: on a
  // one-column bench Download leads the pinned bar and Convert steps back.
  const oneColumn = useMediaQuery(REVEAL_QUERY)
  const failed = items.filter(it => it.error)
  const moving = items.filter(it => it.animated)
  const convertible = items.filter(it => !it.unreadable).length || items.length
  const done = oneColumn && !busy && !stale && readyCount > 0 && items.every(it => it.out || it.error)
  // The size handed to the Aspect tool: the first finished image's own.
  const handoverItem = items.find(it => it.out && !it.out.noPreview) || items.find(it => it.out && it.srcW)
  const handoverW = handoverItem && (handoverItem.out.noPreview ? handoverItem.srcW : handoverItem.out.w)
  const handoverH = handoverItem && (handoverItem.out.noPreview ? handoverItem.srcH : handoverItem.out.h)
  const nextLinks = readyCount > 0 && (
    <p className="fc-next">
      Next: <Link to={handoverItem ? `/create/aspect-ratio?w=${handoverW}&h=${handoverH}` : '/create/aspect-ratio'}>resize with Aspect and Resolution</Link> or <Link to="/create/alt-text">write alt text</Link>
    </p>
  )
  const converted = items.filter(it => it.out)
  const totalOrig = converted.reduce((s, it) => s + it.file.size, 0)
  const totalOut = converted.reduce((s, it) => s + it.out.bytes, 0)
  const pct = convertProgress.total ? Math.round((convertProgress.done / convertProgress.total) * 100) : 0

  const drop = (
    <DropZone
      accept={ACCEPT_IMAGE}
      multiple
      onFiles={addFiles}
      compact={items.length > 0}
      hint={items.length ? 'Add more images' : 'Drop images here or click to browse'}
      sub="PNG, JPEG, WebP, GIF, SVG, BMP, AVIF, ICO. Batch supported"
      lead="Convert a whole batch at once."
      formats={['PNG', 'JPEG', 'WebP', 'GIF', 'SVG', 'BMP', 'AVIF', 'ICO']}
    />
  )

  return (
    <>
      {!items.length && drop}
      {/* Always in the page, so a file found to be animated is read out. */}
      <p className="sr-only" role="status">
        {moving.length > 0 && `${moving.map(it => it.name).join(', ')}: animated. Converting here keeps the first frame.`}
      </p>
      {draftNotice && (
        <div className="fc-draft-note" role="status">
          <strong>Output settings from your homepage draft: {draftNotice.applied}.</strong>
          {draftNotice.limit ? ` ${draftNotice.limit}` : ' Change any of them below before converting.'}
        </div>
      )}

      {items.length > 0 && (
        <section
          className="fc-queue fc-bench"
          ref={queueRef}
          tabIndex={-1}
          aria-label={`Your ${items.length} image${items.length > 1 ? 's' : ''} and output settings`}
        >
          {/* THE OBJECT COMES FIRST, THEN THE DECISION, THEN THE ACTION.
              This block used to sit BELOW Output Settings and below the
              Convert button that acts on it. Measured at 390x844 after adding
              one file: dropzone at 381, Output Settings at 576, "Convert 1
              image" at 839, and the uploaded file row at 915 - past the fold,
              and 76px BELOW its own action. Mobbin, platform web: Whop
              (flows/80a82326-1858-49db-99c4-7a0db3ab755a), Magnific
              (flows/f1270478-c7b4-47f4-a263-3fad86a795a9) and Sana AI
              (flows/600fc54e-85d7-4f81-98c1-4d4361343b91) all run object,
              then decision, then action.
              SPECTRUM, 2026-09-23: the same order, laid out as the app file's
              tool grid — the files on the left, a 336px inspector on the right
              — which collapses back to object, decision, action in one column
              under 900px. The empty-state drop zone gives way to a slim "Add
              more" strip once the visitor's own files are on screen. */}
          <div className="fc-bench-main">
            {cropOn && ref && !fmt.ico && (
              <div className="fc-crop-stage">
                <div className="fc-vstage" style={{ '--src-w': ref.w, '--src-h': ref.h }}>
                  <canvas ref={stageRef} role="img" aria-label={`Crop preview of ${first.name}`} />
                  <CropBox box={edit.box} size={ref} onChange={box => patch({ box })} disabled={busy} />
                </div>
              </div>
            )}
            <ul className="fc-grid" aria-label="Queued images" ref={gridRef}>
              {items.map((it, index) => (
                <li key={it.id} className="fc-card">
                  <button type="button" className="fc-remove" onClick={() => removeItem(it.id, index)} title="Remove" aria-label={`Remove ${it.name}`} disabled={busy}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
                  </button>
                  <div className="fc-thumb">
                    <img src={(it.out && !it.out.noPreview && it.out.url) || it.srcUrl} alt={it.name} />
                  </div>
                  <div className="fc-name" title={it.name}>{it.name}</div>
                  {it.animated && <AnimatedNote file={it.file} name={it.name} disabled={busy} onOpen={onOpenInVideo} />}
                  {it.error ? (
                    <div className="fc-meta fc-meta--err">{it.error}</div>
                  ) : it.out ? (
                    <>
                      <div className="fc-meta">{it.out.note || `${it.out.w}×${it.out.h}`}</div>
                      <div className="fc-meta">
                        {formatBytes(it.file.size)} → {formatBytes(it.out.bytes)}
                        <Delta orig={it.file.size} out={it.out.bytes} />
                      </div>
                      {it.out.detail && <div className={`fc-meta${it.out.missed ? ' fc-meta--warn' : ''}`}>{it.out.detail}</div>}
                      <button type="button" className="fc-btn fc-btn--primary fc-dl" onClick={() => downloadOne(it)}>
                        Download {it.out.label}<AccountHint />
                      </button>
                    </>
                  ) : (
                    <div className="fc-meta">
                      {it.srcW ? `${it.srcW}×${it.srcH} · ` : ''}{formatBytes(it.file.size)}
                      {it.file.size > LARGE_FILE_BYTES ? ' · Over 50 MB, may be slow' : ''}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {oneColumn && nextLinks}
            {drop}
          </div>

          <div className="fc-side">
          <aside className="fc-inspector" aria-label="Output settings">
            <div className="fc-insp-sec">
              <label className="fc-eyebrow" htmlFor="fc-img-format">Output format</label>
              <MenuSelect label="Output format" id="fc-img-format" className="fc-field" value={pickedFormat} onChange={nextValue => setFormat(nextValue)} disabled={busy}>
                {outputFormats.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
              </MenuSelect>
              {fmt.ico && <p className="fc-note">Multi-size favicon: {ICO_SIZES.join(', ')} px in one file</p>}
              {fmt.ico && history.edits.length > 0 && <p className="fc-note">Crop, turn, size and corners don’t apply to a favicon.</p>}
              {roundedForcesPng && <p className="fc-note fc-note--warn">Rounded corners need transparency, so this saves as PNG.</p>}
              {format === 'image/jpeg' && (
                <div className="fc-row">
                  {/* The shared picker. Note that this control exists PRECISELY
                      because JPEG has no alpha — which is also the panel's own
                      reason for not offering an alpha slider. */}
                  <ColorPickerPop
                    value={jpegBg}
                    onChange={setJpegBg}
                    disabled={busy}
                    ariaLabel="JPEG background colour"
                    triggerClassName="fc-bg-pick"
                  />
                  <p className="fc-note">Background: fills transparency, JPEG has no alpha</p>
                </div>
              )}
            </div>

            <div className="fc-insp-sec">
              <span className="fc-eyebrow" id="fc-img-quality">Quality</span>
              <SnapSlider
                min={1} max={100} value={quality} defaultValue={QUALITY_DEFAULT}
                snaps={QUALITY_SNAPS} unit="%"
                onChange={setQuality}
                disabled={busy || !fmt.lossy || fitOn}
                ariaLabel="Output quality"
              />
              {!fmt.lossy && <p className="fc-note">{fmt.label} is lossless, so quality doesn&apos;t apply</p>}
              {fmt.lossy && fitOn && <p className="fc-note">Fit under a size picks the quality.</p>}
            </div>

            {!fmt.ico && (
              <div className="fc-insp-sec">
                <div className="fc-pair fc-pair--size">
                  <div>
                    <label className="fc-eyebrow" htmlFor="fc-img-size">Size limit</label>
                    <MenuSelect label="Output size limit" id="fc-img-size" className="fc-field" value={maxDim} onChange={nextValue => setMaxDim(+nextValue)} disabled={busy || exactSize} aria-label="Output size limit">
                      {SIZE_PRESETS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </MenuSelect>
                  </div>
                  <div>
                    <label className="fc-eyebrow" htmlFor="fc-img-scale">Export scale</label>
                    <MenuSelect label="Export render scale" id="fc-img-scale" className="fc-field" value={renderScale} onChange={nextValue => setRenderScale(+nextValue)} disabled={busy || exactSize} aria-label="Export render scale">
                      {EXPORT_SCALES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </MenuSelect>
                  </div>
                </div>

                {/* WHAT YOU ARE ABOUT TO GET, stated before you press the button.
                    Size limit and Export Scale are both relative to a source
                    size the tool never showed, and they interact — a scale
                    above the limit is clamped BY it. Reading one line beats
                    reasoning about two multipliers. */}
                {sized.length > 0 && (
                  <div className="fc-outsize" aria-live="polite">
                    <div className="fc-outsize-line">
                      <span className="fc-outsize-k">Output</span>
                      {sized.length === 1 ? (
                        <span className="fc-outsize-v">
                          {sized[0].srcW}×{sized[0].srcH}
                          {/* Drawn as an arrow, spoken as "to": the arrow alone
                              left a screen reader with two sizes and no link. */}
                          <span className="fc-outsize-arrow" aria-hidden="true"> → </span>
                          <span className="sr-only"> to </span>
                          <strong>{sized[0].out.w}×{sized[0].out.h}</strong> px
                        </span>
                      ) : (
                        <span className="fc-outsize-v">
                          {sized.length} images, longest side <strong>{widestOut}</strong> px
                        </span>
                      )}
                    </div>
                    {/* Always one line tall, so the note arriving does not push
                        the Convert button down. */}
                    <span className="fc-note fc-outsize-cap">{exactSize ? 'set by the exact size below' : anyCapped ? 'held to the size limit' : ''}</span>
                  </div>
                )}
              </div>
            )}

            {!fmt.ico && (
              <>
                <div className="fc-insp-sec">
                  <EditBar history={history} disabled={busy} />
                  <span className="fc-eyebrow">Crop</span>
                  <button
                    type="button" id="fc-img-crop" className="fc-btn fc-toggle" aria-pressed={cropOn}
                    disabled={busy || !ref} onClick={() => patch({ box: cropOn ? null : defaultBox })}
                  >
                    Crop the picture
                  </button>
                  {!ref && <p className="fc-note">Crop is ready once the first image has been read.</p>}
                  {cropOn && ref && (
                    <>
                      <div className="fc-box-grid">
                        {[['x', 'Left'], ['y', 'Top'], ['w', 'Width'], ['h', 'Height']].map(([key, label]) => (
                          <div key={key}>
                            <label className="fc-eyebrow" htmlFor={`fc-img-box-${key}`}>{label} (px)</label>
                            <DraftNumber
                              id={`fc-img-box-${key}`} className="fc-field fc-field--num" disabled={busy}
                              shown={edit.box[key]} onCommit={raw => setBoxField(key, raw)}
                            />
                          </div>
                        ))}
                      </div>
                      <p className="fc-note">Drag the box on the preview, or type its numbers. They are pixels of {first.name}, {ref.w} × {ref.h}. Every image is cut the same way.</p>
                      <button type="button" className="fc-btn fc-btn--quiet" onClick={() => patch({ box: defaultBox })} disabled={busy}>Reset box</button>
                    </>
                  )}
                </div>

                <div className="fc-insp-sec">
                  <Segmented id="fc-img-turn" label="Turn" options={STILL_TURNS} value={edit.turn} onChange={turn => setLook({ turn })} disabled={busy} />
                  <div className="fc-flip-pair">
                    <button
                      type="button" id="fc-img-flip-h" className="fc-btn fc-toggle" aria-pressed={edit.flipH}
                      disabled={busy} onClick={() => setLook({ flipH: !edit.flipH })}
                    >
                      Flip horizontal
                    </button>
                    <button
                      type="button" id="fc-img-flip-v" className="fc-btn fc-toggle" aria-pressed={edit.flipV}
                      disabled={busy} onClick={() => setLook({ flipV: !edit.flipV })}
                    >
                      Flip vertical
                    </button>
                  </div>
                </div>

                <div className="fc-insp-sec">
                  <span className="fc-eyebrow" id="fc-img-exact">Exact size</span>
                  <div className="fc-box-grid" role="group" aria-labelledby="fc-img-exact">
                    <div>
                      <label className="fc-eyebrow" htmlFor="fc-img-out-w">Width (px)</label>
                      <DraftNumber
                        id="fc-img-out-w" className="fc-field fc-field--num" disabled={busy}
                        shown={edit.outW || ''} onCommit={raw => setOutSide('outW', raw)}
                      />
                    </div>
                    <div>
                      <label className="fc-eyebrow" htmlFor="fc-img-out-h">Height (px)</label>
                      <DraftNumber
                        id="fc-img-out-h" className="fc-field fc-field--num" disabled={busy}
                        shown={edit.outH || ''} onCommit={raw => setOutSide('outH', raw)}
                      />
                    </div>
                  </div>
                  {sizeNote && <p className="fc-note" role="status">{sizeNote}</p>}
                  <p className="fc-note">Leave a side blank to keep the proportions. A size here replaces the size limit and scale.</p>
                  <Segmented id="fc-img-fit" label="Fit to size" options={STILL_FITS} value={edit.fit} onChange={fit => patch({ fit })} disabled={busy || !bothSides} />
                  <p className="fc-note">
                    {!bothSides
                      ? 'Fit, Fill and Stretch apply once both sides are set.'
                      : edit.fit === 'fit'
                        ? 'Fit keeps the whole picture and leaves empty space to reach the size.'
                        : edit.fit === 'fill'
                          ? 'Fill covers the whole size and trims what overflows.'
                          : 'Stretch reaches the size by squashing the picture.'}
                  </p>
                </div>

                <div className="fc-insp-sec">
                  <label className="fc-eyebrow" htmlFor="fc-img-radius">Corner radius (px)</label>
                  <DraftNumber
                    id="fc-img-radius" className="fc-field fc-field--num" disabled={busy}
                    shown={edit.radius} onCommit={raw => patch({ radius: commitNumber(raw, { min: 0, max: RADIUS_MAX, fallback: edit.radius }) })}
                  />
                  <p className="fc-note">
                    {edit.radius > 0
                      ? `The corners come out transparent.${roundedHeld && roundedHeld < edit.radius ? ` Held to ${roundedHeld} px, half the shorter side.` : ''}`
                      : '0 keeps square corners.'}
                  </p>
                </div>

                <div className="fc-insp-sec">
                  {format === 'image/png' && (
                    <>
                      <label className="fc-eyebrow" htmlFor="fc-img-colours">PNG colours ({COLOURS_MIN} to {COLOURS_MAX})</label>
                      <DraftNumber
                        id="fc-img-colours" className="fc-field fc-field--num" disabled={busy || fitOn}
                        shown={pngColours || ''}
                        onCommit={raw => setPngColours(String(raw).trim() === '' ? 0 : commitNumber(raw, { min: COLOURS_MIN, max: COLOURS_MAX, fallback: pngColours || COLOURS_MAX }))}
                      />
                      <p className="fc-note">{fitOn ? 'Fit under a size picks the colours.' : 'Blank keeps every colour. Fewer colours make a smaller file.'}</p>
                    </>
                  )}
                  <span className="fc-eyebrow">File size</span>
                  <button
                    type="button" id="fc-img-fit-on" className="fc-btn fc-toggle" aria-pressed={fitOn}
                    disabled={busy} onClick={() => setFitOn(on => !on)}
                  >
                    Fit under a size
                  </button>
                  {fitOn && (
                    <>
                      <label className="fc-eyebrow" htmlFor="fc-img-fit-kb">Largest size (KB)</label>
                      <DraftNumber
                        id="fc-img-fit-kb" className="fc-field fc-field--num" disabled={busy}
                        shown={fitKb} onCommit={raw => setFitKb(commitNumber(raw, { min: KB_MIN, max: KB_MAX, fallback: fitKb }))}
                      />
                      <p className="fc-note">
                        {format === 'image/png'
                          ? 'Tries full colour, then fewer colours, then a smaller picture, and keeps the largest result under the limit.'
                          : 'Finds the highest quality that stays under the limit.'}
                      </p>
                    </>
                  )}
                </div>
              </>
            )}

          </aside>

          {/* The run's action bar: under the settings in the side card, and
              pinned to the bottom of the screen on a one-column bench. */}
          <div className="fc-actionbar fc-actions">
            <div className="fc-actionbar-row">
              {done && (
                <button type="button" className="fc-btn fc-btn--primary fc-btn--wide" onClick={downloadAll} disabled={zipping}>
                  {zipping ? 'Creating ZIP…' : <>{readyCount > 1 ? `Download ZIP (${readyCount})` : 'Download'}<AccountHint /></>}
                </button>
              )}
              <button type="button" className={done ? 'fc-btn' : 'fc-btn fc-btn--primary fc-btn--wide'} onClick={convertAll} disabled={busy}>
                {busy ? 'Converting…' : done ? 'Convert again' : `Convert ${convertible} image${convertible > 1 ? 's' : ''}`}
              </button>
              {!done && readyCount > 0 && (
                <button type="button" className="fc-btn" onClick={downloadAll} disabled={zipping}>
                  {zipping ? 'Creating ZIP…' : <>{readyCount > 1 ? `Download all (${readyCount}) as ZIP` : 'Download'}<AccountHint /></>}
                </button>
              )}
              <button type="button" className="fc-btn" onClick={clearAll} disabled={busy}>Clear</button>
            </div>
            {!busy && readyCount > 0 && failed.length > 0 && (
              <div className="fc-skipped" role="status">
                <p className="fc-note fc-note--warn">{failed.length} skipped: {failed.map(it => it.name).join(', ')}</p>
                <button type="button" className="fc-btn fc-btn--quiet" onClick={() => { queueRef.current?.focus({ preventScroll: true }); convertAll(failed) }}>Retry</button>
              </div>
            )}
            {stale && !busy && (
              <p className="fc-note fc-note--warn" role="status">Settings changed since these were made. Convert again to apply them.</p>
            )}
            {busy && items.length > 1 && (
              <div className="fc-progress" role="progressbar" aria-label="Images converted" aria-valuemin={0} aria-valuemax={convertProgress.total} aria-valuenow={convertProgress.done}>
                <div className="fc-progress-bar" style={{ '--fc-pct': `${pct}%` }} />
              </div>
            )}
            {readyCount > 1 && (
              <p className="fc-batch">
                {readyCount} files: {formatBytes(totalOrig)} → {formatBytes(totalOut)}
                <Delta orig={totalOrig} out={totalOut} />
              </p>
            )}
            {!oneColumn && nextLinks}
          </div>
          </div>
        </section>
      )}
    </>
  )
}

const playOrPause = (video) => {
  if (video?.paused) video.play().catch(() => {})
  else video?.pause()
}

/** Play for the small pinned picture on a phone, which has no room for the browser's own controls. */
function SmallPlay({ videoRef }) {
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    const video = videoRef.current
    if (!video) return undefined
    const read = () => setPlaying(!video.paused)
    read()
    const news = ['play', 'pause', 'ended', 'emptied']
    news.forEach((type) => video.addEventListener(type, read))
    return () => news.forEach((type) => video.removeEventListener(type, read))
  }, [videoRef])
  return (
    <button type="button" className="fc-hold-play" onClick={() => playOrPause(videoRef.current)} aria-label={playing ? 'Pause the clip' : 'Play the clip'}>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
        <path d={playing ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5v14l11-7z'} />
      </svg>
    </button>
  )
}

/**
 * A video's source panel: the player, then the facts about the file. With
 * `editor` (the Video tab) the media sits in a stage that has the media's own
 * ratio, so the crop overlay's percentages land on the picture and not on
 * letterbox bars. Without it (Extract frames) it is the plain player.
 */
function VideoSource({ srcUrl, videoRef, imgRef, onLoadedMetadata, onError, facts, onReplace, busy, editor, toggle, after, edits }) {
  const size = editor?.size
  const crop = editor?.crop
  const onTap = editor && !editor.isImage ? () => playOrPause(videoRef.current) : undefined
  return (
    <div className="fc-source">
      {toggle}
      {editor ? (
        <div className="fc-hold" hidden={editor.hidden}>
          <div className="fc-vstage" hidden={editor.hidden} style={size ? { '--src-w': size.w, '--src-h': size.h } : undefined}>
            {editor.isImage ? (
              <img
                ref={imgRef}
                src={srcUrl}
                alt="Animation preview"
                onLoad={e => editor.onImageLoad(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
                onError={onError}
              />
            ) : (
              <video ref={videoRef} src={srcUrl} controls muted playsInline aria-label="Video preview" onLoadedMetadata={onLoadedMetadata} onError={onError} />
            )}
            {editor.censor && size && (
              <CropBox
                box={editor.censor.box} size={size} onChange={editor.censor.onBox} onTap={onTap} disabled={editor.disabled}
                ariaLabel="Censor box. Arrow keys move it, Alt with the arrow keys resizes it." tone="censor"
              />
            )}
            {!editor.censor && editor.box && size ? (
              <CropBox box={editor.box} size={size} onChange={editor.onBox} onTap={onTap} disabled={editor.disabled} />
            ) : crop && size && (
              <div
                className="fc-crop-keep"
                aria-hidden="true"
                style={{
                  left: `${(crop.x / size.w) * 100}%`,
                  top: `${(crop.y / size.h) * 100}%`,
                  width: `${(crop.w / size.w) * 100}%`,
                  height: `${(crop.h / size.h) * 100}%`,
                }}
              />
            )}
          </div>
          {!editor.isImage && <SmallPlay videoRef={videoRef} />}
        </div>
      ) : (
        <video ref={videoRef} src={srcUrl} controls muted className="fc-video" aria-label="Video preview" onLoadedMetadata={onLoadedMetadata} onError={onError} />
      )}
      {after}
      {edits}
      <div className="fc-source-card">
        <dl className="fc-facts">
          {facts.map(([k, v]) => (
            <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
        {onReplace && (
          <button type="button" className="fc-btn" onClick={onReplace} disabled={busy}>
            Choose different file
          </button>
        )}
      </div>
    </div>
  )
}

/**
 * A number field that lets the visitor clear it and retype. The draft lives
 * here while the field is being edited; blur or Enter hands it to `onCommit`
 * (which decides what an empty or out-of-range draft means), and Escape drops
 * the draft and shows the last committed value again.
 */
function DraftNumber({ shown, onCommit, inputMode = 'numeric', ...rest }) {
  const [draft, setDraft] = useState(null)
  const done = () => {
    if (draft === null) return
    const raw = draft
    setDraft(null)
    onCommit(raw)
  }
  return (
    <input
      {...rest}
      type="text"
      inputMode={inputMode}
      autoComplete="off"
      value={draft ?? String(shown)}
      onChange={e => setDraft(e.target.value)}
      // Words stand in for a number the file does not give; typing replaces them.
      onFocus={e => { if (typeof shown === 'string') e.target.select() }}
      onBlur={done}
      onKeyDown={e => {
        if (e.key === 'Enter') { e.preventDefault(); done() }
        else if (e.key === 'Escape') setDraft(null)
      }}
    />
  )
}

/** One shape's glyph: a 16 x 16 outline in the shape's own proportions. */
function ShapeGlyph({ w, h, dashed }) {
  return (
    <svg className="fc-seg-glyph" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <rect
        x={(16 - w) / 2} y={(16 - h) / 2} width={w} height={h} rx="2"
        fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray={dashed ? '2 2' : undefined}
      />
    </svg>
  )
}

const SHAPE_GLYPH_SIZE = { '1:1': [12, 12], '4:5': [11, 14], '16:9': [16, 9], '9:16': [9, 16], custom: [12, 9] }
// The cut-outs, drawn as the outline they leave.
const CUT_GLYPH = {
  none: <rect x="2" y="3" width="12" height="10" rx="0" />,
  circle: <circle cx="8" cy="8" r="5.5" />,
  oval: <ellipse cx="8" cy="8" rx="6.5" ry="4.5" />,
  rounded: <rect x="2" y="3" width="12" height="10" rx="4" />,
}
const cutGlyph = (id) => (
  <svg className="fc-seg-glyph" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.5">
    {CUT_GLYPH[id]}
  </svg>
)
const FILL_MODES = [{ id: 'clear', label: 'Transparent' }, { id: 'colour', label: 'Colour' }]
const VIEW_MODES = [{ id: 'before', label: 'Before' }, { id: 'after', label: 'After' }]
const FRAME_NOUN = { frames: 'frames ZIP', sprite: 'sprite sheet' }
const FRAMES_NOTE = 'Every frame the edits make, as numbered PNG files in one ZIP.'
const SPRITE_UNKNOWN_NOTE = 'A sprite sheet needs to know how long the clip is, and this file doesn’t say, so it’s off.'
const SPRITE_BIG_NOTE = 'That is too many frames for one sheet. Shorten the clip, lower the frame rate or make it narrower.'
const ANCHOR_LABELS = {
  x: [{ id: 'start', label: 'Left' }, { id: 'centre', label: 'Centre' }, { id: 'end', label: 'Right' }],
  y: [{ id: 'start', label: 'Top' }, { id: 'centre', label: 'Centre' }, { id: 'end', label: 'Bottom' }],
}
const FLIP_ID = { h: 'fc-vid-flip-h', v: 'fc-vid-flip-v' }
const REVERSE_OFF_NOTE = 'Reverse keeps every frame in memory, so it’s off for a clip this long. Shorten the clip, lower the frame rate or make it narrower.'
const REVERSE_UNKNOWN_NOTE = 'Reverse needs to know how long the clip is, and this file doesn’t say, so it’s off.'
const NO_PREVIEW_NOTE = 'Can’t preview this file, so crop is unavailable. You can still try to convert it.'
const UNREADABLE_VIDEO_NOTE = 'This file could not be read as a video. Try saving it again as MP4 or WebM.'
const SAME_AS_VIDEO = 'Same as video' // in a number field, until one is typed
// A file the browser can’t play (an AVI, say) may never report its size. After
// this long the panel stops saying "Reading the file…"; a late answer still wins.
const READ_TIMEOUT_MS = 5000

// ── Mode 3: Video → an animated file ─────────────────────────────────────────
// This was "Video → GIF". The engine it already loaded writes four more
// formats for the cost of a different argument list (utils/mediaEncode.js), so
// the same panel now offers GIF, animated WebP, APNG, MP4, WebM, MOV and MKV,
// plus the sound alone as MP3. GIF stays the default and its command is
// unchanged for the default settings, which tests/unit/media-encode.test.js
// pins. Sound is kept in the video files when "Keep sound" is on (AAC in MP4,
// MOV and MKV, Opus in WebM); GIF, WebP and APNG cannot hold it, and say so.
//
// It is also a small editor: crop to a shape, turn and flip, change speed, play
// forward, backward or as a boomerang, and (for GIF) choose colours and
// dither. Every one of those is an argument in mediaEncode.js, not a
// separate pass, so the clip is encoded once.
function VideoConvert({ toast, visible, onHold, incoming, onTaken }) {
  const gatedDownload = useGatedDownload()
  const [file, setFile] = useKept('vid.file', null)
  const [srcUrl, setSrcUrl] = useKept('vid.srcUrl', null)
  const [isImage, setIsImage] = useKept('vid.isImage', false) // a GIF or animated WebP, shown as an <img>
  const [srcSize, setSrcSize] = useKept('vid.srcSize', null) // { w, h } once the file has said
  const [srcFailed, setSrcFailed] = useState(false) // the browser errored, or said nothing for READ_TIMEOUT_MS
  const [imageLen, setImageLen] = useKept('vid.imageLen', null) // seconds read from a GIF/WebP's own header; null = still reading, 0 = can't tell
  const [format, setFormat] = useKept('vid.format', 'gif')
  // null until a number is typed; ratePlan and widthPlan say what null comes to for each format.
  const [fps, setFps] = useKept('vid.fps', SIZE_DEFAULTS.fps)
  const [width, setWidth] = useKept('vid.width', SIZE_DEFAULTS.width)
  const [quality, setQuality] = useKept('vid.quality', SIZE_DEFAULTS.quality)
  const [plays, setPlays] = useKept('vid.plays', SIZE_DEFAULTS.plays)
  const [duration, setDuration] = useKept('vid.duration', 0)
  const [trimStart, setTrimStart] = useKept('vid.trimStart', 0)
  const [trimEnd, setTrimEnd] = useKept('vid.trimEnd', null) // null = to the end
  const [shape, setShape] = useKept('vid.shape', 'original')
  const [anchor, setAnchor] = useKept('vid.anchor', 'centre')
  const [box, setBox] = useKept('vid.box', null) // the custom crop box, in source pixels
  const [fit, setFit] = useKept('vid.fit', 'crop') // 'crop' cuts to the shape, 'fit' adds bars
  const [cut, setCut] = useKept('vid.cut', 'none')
  const [radius, setRadius] = useKept('vid.radius', CORNER_DEFAULT)
  const [fill, setFill] = useKept('vid.fill', TRANSPARENT) // the colour outside bars and cut-outs
  const [fillColour, setFillColour] = useKept('vid.fillColour', '#000000')
  const [view, setView] = useKept('vid.view', 'before')
  const imgRef = useRef(null)
  const [turn, setTurn] = useKept('vid.turn', 0)
  const [flipH, setFlipH] = useKept('vid.flipH', false)
  const [flipV, setFlipV] = useKept('vid.flipV', false)
  const [speed, setSpeed] = useKept('vid.speed', 1)
  const [direction, setDirection] = useKept('vid.direction', 'forward')
  const [adjust, setAdjust] = useKept('vid.adjust', ADJUST_DEFAULTS) // the Look group: colour, hue, blur, fades
  const [censor, setCensor] = useKept('vid.censor', CENSOR_DEFAULTS) // the Add group: one region pixelated or blurred
  const [colourKey, setColourKey] = useKept('vid.colourKey', KEY_DEFAULTS) // the Add group: one colour made clear
  const [sound, setSound] = useKept('vid.sound', true) // keep the clip's sound where the format can hold it
  const [soundProbe, setSoundProbe] = useState({ file: null, has: null }) // what the file's header says about sound
  const [rateProbe, setRateProbe] = useState({ file: null, rate: 0 }) // the frame rate its header gives, 0 when it gives none
  const [colours, setColours] = useKept('vid.colours', SIZE_DEFAULTS.colours)
  const [dither, setDither] = useKept('vid.dither', SIZE_DEFAULTS.dither)
  // The tool rail: which group of controls is open, and where the rail sits.
  // Wide: a column left of the stage. Tablet: a row above the settings. Phone:
  // a pinned row of five slots. The DOM follows the screen, so the tab order
  // is the order on screen at every width.
  const [group, setGroup] = useKept('vid.group', 'crop') // always present, so the open group never jumps when Clip appears
  const railWide = useMediaQuery('(min-width: 961px)')
  const railPhone = useMediaQuery('(max-width: 767px)')
  const railLayout = railWide ? 'side' : railPhone ? 'bar' : 'row'
  const [job, setJob] = useState(null)
  const [engineFailed, setEngineFailed] = useState(false)
  const [result, setResult] = useKept('vid.result', null) // { url, blob, bytes, format, sig }
  // The edits as one value, for Undo and Redo. The controls above stay plain
  // state; stepping back writes an earlier recipe into them all at once.
  const recipe = useMemo(
    () => ({ trimStart, trimEnd, shape, anchor, box, fit, cut, radius, fill, fillColour, turn, flipH, flipV, speed, direction, adjust, censor, colourKey }),
    [trimStart, trimEnd, shape, anchor, box, fit, cut, radius, fill, fillColour, turn, flipH, flipV, speed, direction, adjust, censor, colourKey],
  )
  const history = useEditHistory(recipe, (r) => {
    setTrimStart(r.trimStart)
    setTrimEnd(r.trimEnd)
    setShape(r.shape)
    setAnchor(r.anchor)
    setBox(r.box)
    setFit(r.fit)
    setCut(r.cut)
    setRadius(r.radius)
    setFill(r.fill)
    setFillColour(r.fillColour)
    setTurn(r.turn)
    setFlipH(r.flipH)
    setFlipV(r.flipV)
    setSpeed(r.speed)
    setDirection(r.direction)
    setAdjust(r.adjust)
    setCensor(r.censor)
    setColourKey(r.colourKey)
  }, visible && !!srcUrl && !job)
  const holds = !!file
  useEffect(() => { onHold(holds) }, [holds, onHold])
  const resetEdits = history.reset
  const videoRef = useRef(null)
  // One token per run. Cancel (and unmount) bumps it, and so does every new run,
  // so a run can only ever act while it is the latest one. A shared boolean,
  // which the next run reset to false, let a cancelled run wake up and encode.
  const runRef = useRef(0)
  const fmt = findVideoFormat(format)
  const working = !!job
  const resultRef = useRef(null)
  const revealNext = useRef(false)
  useEffect(() => {
    if (!result || !revealNext.current) return undefined
    revealNext.current = false
    // A video or picture has no height until it has loaded, and whether the
    // result already fits can only be judged once it does.
    const media = resultRef.current?.querySelector('video, img')
    const isVideo = media?.tagName === 'VIDEO'
    const waiting = !!media && (isVideo ? media.readyState < 1 : !media.complete)
    const event = isVideo ? 'loadedmetadata' : 'load'
    let raf = 0
    const reveal = () => { raf = requestAnimationFrame(() => revealResult(resultRef.current)) }
    if (waiting) media.addEventListener(event, reveal, { once: true })
    else reveal()
    return () => {
      cancelAnimationFrame(raf)
      media?.removeEventListener(event, reveal)
    }
  }, [result])

  useStoppedByLeaving('vid.running', working, () => toast('Converting stopped when you left. Your file and settings are still here.', 'info'))

  // An encode still running in the worker is stopped on leaving rather than
  // left to finish for nobody. The file and any finished result are kept.
  const liveRef = useRef({})
  useEffect(() => { liveRef.current = { job } })
  useEffect(() => () => {
    if (liveRef.current.job) { runRef.current++; resetFfmpeg() }
  }, [])

  // The preview plays at the chosen speed. A media element goes back to its
  // default rate whenever it loads a source, so both rates are set together
  // here and again when its metadata arrives.
  const applyRate = useCallback(() => {
    const v = videoRef.current
    if (v) { v.defaultPlaybackRate = speed; v.playbackRate = speed }
  }, [speed])
  useEffect(() => { applyRate() }, [applyRate, srcUrl])

  // A file the browser can't play never fires loadedmetadata, and some browsers
  // fire no error either, so a timer ends the wait.
  useEffect(() => {
    if (!srcUrl || srcSize) return undefined
    const t = setTimeout(() => setSrcFailed(true), READ_TIMEOUT_MS)
    return () => clearTimeout(t)
  }, [srcUrl, srcSize])

  // An <img> hides its length, so a GIF or animated WebP is read for it (header
  // bytes only). Reverse needs the length to stay inside the memory budget.
  useEffect(() => {
    if (!file || !isImage) return undefined
    let live = true
    ;(file.size > PROBE_MAX_BYTES ? Promise.resolve(0) : file.arrayBuffer().then(animatedImageSeconds))
      .catch(() => 0)
      .then(s => { if (live) setImageLen(s) })
    return () => { live = false }
  }, [file, isImage, setImageLen])

  // Whether the file has a sound track: read from the container's header, as a
  // browser will not say. null (could not tell) leaves the toggle on.
  useEffect(() => {
    if (!file || isImage) return undefined
    let live = true
    fileHasSound(file).catch(() => null).then(has => { if (live) setSoundProbe({ file, has }) })
    return () => { live = false }
  }, [file, isImage])

  // The clip's own frame rate, from the same headers. A video file keeps it
  // until another is typed.
  useEffect(() => {
    if (!file) return undefined
    let live = true
    fileFrameRate(file).catch(() => 0).then(rate => { if (live) setRateProbe({ file, rate }) })
    return () => { live = false }
  }, [file])

  const armClipReveal = useClipReveal(srcSize, [videoRef, imgRef])

  // `animated` is true for a file already found to move, which lets a PNG in.
  const onFiles = useCallback((files, animated = false) => {
    const f = Array.from(files)[0]
    if (!f) return
    const apng = /\.apng$/i.test(f.name) || (animated === true && isPng(f))
    const animImage = apng || /^image\/(gif|webp)$/.test(f.type) || /\.(gif|webp)$/i.test(f.name)
    const okType = apng || f.type.startsWith('video/') || /\.(mp4|webm|mov|avi|gif|webp)$/i.test(f.name)
    if (!okType) { toast('Please choose a video, animated GIF or animated WebP', 'error'); return }
    if (f.size > LARGE_FILE_BYTES) toast('Heads up: file is over 50 MB. Conversion may be slow or run out of memory', 'info')
    if (srcUrl) URL.revokeObjectURL(srcUrl)
    if (result?.url) URL.revokeObjectURL(result.url)
    armClipReveal()
    setFile(f)
    setSrcUrl(URL.createObjectURL(f))
    setIsImage(animImage)
    setSrcSize(null)
    setSrcFailed(false)
    setImageLen(null)
    setResult(null)
    setDuration(0)
    setTrimStart(0)
    setTrimEnd(null)
    setShape('original')
    setAnchor('centre')
    setBox(null)
    setFit('crop')
    setView('before')
    // The edits above are the new file's starting point, not steps to undo.
    // The censor box is in this file's pixels, so it does not carry over.
    setCensor(CENSOR_DEFAULTS)
    resetEdits({ trimStart: 0, trimEnd: null, shape: 'original', anchor: 'centre', box: null, fit: 'crop', censor: CENSOR_DEFAULTS })
  }, [srcUrl, result, toast, armClipReveal, resetEdits, setAnchor, setBox, setCensor, setDuration, setFile, setFit, setImageLen, setIsImage, setResult, setShape, setSrcSize, setSrcUrl, setTrimEnd, setTrimStart, setView])

  // A file sent across from the Image tab replaces what this tab held.
  useEffect(() => {
    if (!incoming) return
    const id = setTimeout(() => {
      onTaken()
      if (working) toast('This tab is still converting. Open the file again when it has finished.', 'info')
      else onFiles([incoming], true)
    }, 0)
    return () => clearTimeout(id)
  }, [incoming, working, onFiles, onTaken, toast])

  // Picking Custom starts a box a tenth in from every edge, so there is
  // something to drag; the typed fields and the drag edit the same box.
  const pickShape = (id) => {
    setShape(id)
    if (id === 'custom' && !box && srcSize) {
      setBox(clampBox({ x: srcSize.w * 0.1, y: srcSize.h * 0.1, w: srcSize.w * 0.8, h: srcSize.h * 0.8 }, srcSize.w, srcSize.h))
    }
  }

  // ── What the settings come to ──────────────────────────────────────────────
  const start = Math.max(0, Math.min(trimStart || 0, duration || Infinity))
  const end = trimEnd == null ? duration : Math.min(trimEnd, duration || trimEnd)
  const clipLen = duration && end > start ? end - start : 0
  const trimmed = clipLen > 0 && (start > 0 || end < duration)
  const trimInvalid = duration > 0 && end <= start

  const plan = srcSize
    ? cropPlan(srcSize.w, srcSize.h, { shape, anchor, box, fit })
    : { crop: null, pad: null, frame: null }
  const crop = plan.crop
  const pad = plan.pad
  const wide = widthPlan(fmt, { typed: width, frame: plan.frame || srcSize, turn })
  const outSize = srcSize ? outputSize(srcSize.w, srcSize.h, { crop: plan.frame, turn, width: wide.width }) : null
  // Transparent only where the format can hold it; MP4 gets the colour.
  const outside = resolveFill(fmt, fill === TRANSPARENT && fmt.alpha ? TRANSPARENT : fillColour)
  // Censor and colour key apply to the picture, so a sound-only output has neither. The censor
  // box is held to the picture here, so a stale box can never reach the encoder.
  const censorOn = censor.on
  const censorMode = censor.mode
  const censorStrength = censor.strength
  const censorBox = censor.box
  const soundOnlyOut = fmt.kind === 'audio'
  const cen = useMemo(() => {
    const held = !soundOnlyOut && censorOn && censorBox && srcSize ? clampBox(censorBox, srcSize.w, srcSize.h) : null
    return held ? { on: true, mode: censorMode, strength: censorStrength, box: held } : null
  }, [soundOnlyOut, censorOn, censorMode, censorStrength, censorBox, srcSize])
  const keyOn = !soundOnlyOut && colourKey.on && isHexColour(colourKey.colour) ? colourKey : null
  const outsideShown = !!pad || cut !== 'none' || !!keyOn
  const unreadable = srcFailed && !srcSize
  // The length Reverse is measured against: the clip for a video, the header's
  // sum of frame delays for a GIF or WebP. 0 means it is not known.
  const secs = clipLen > 0 ? clipLen : isImage ? imageLen || 0 : 0
  // Reverse is measured at the rate a reversed clip is written at.
  const forwardFrames = secs > 0 ? outputFrames(secs, speed, ratePlan(fmt, { typed: fps, direction: 'reverse' }).fps, 'forward') : 0
  // Reverse is on only when the clip is measured and fits. An unknown length is
  // treated as over budget (a long GIF would run the tab out of memory), and
  // while the file is still being read it stays off without a note.
  const lengthPending = !unreadable && (!srcSize || (isImage && imageLen === null))
  const reverseWhy = trimInvalid ? null
    : lengthPending ? 'pending'
      : secs <= 0 || !outSize ? 'unknown'
        : reverseFits(forwardFrames, outSize.w, outSize.h) ? null : 'long'
  const reverseOk = reverseWhy === null
  const isAudio = fmt.kind === 'audio'
  const dir = reverseOk && !isAudio ? direction : 'forward'
  // A direction that no longer fits falls back to Forward (adjusted during
  // render, the supported way to derive state from a change in other state).
  if (!reverseOk && direction !== 'forward') setDirection('forward')
  const timing = ratePlan(fmt, { typed: fps, source: rateProbe.file === file ? rateProbe.rate : 0, direction: dir })
  // 0 when the length is not known, or the clip keeps a frame rate its file does not give.
  const frames = !(secs > 0 && timing.rate) ? 0
    : timing.fps == null ? keptFrames(secs, speed, timing.rate) : outputFrames(secs, speed, timing.fps, dir)
  const outSeconds = timing.fps == null ? secs / speed : frames / timing.fps
  const isGif = fmt.id === 'gif'
  const isFramesOut = fmt.id === 'frames'
  const isSprite = fmt.id === 'sprite'
  const isFrameExport = isFramesOut || isSprite
  // Sound: true or false when the file's header said, null when it did not. A GIF
  // or WebP has none to keep.
  const hasSound = isImage ? false : soundProbe.file === file ? soundProbe.has : null
  const snd = soundState(fmt, { hasSound, direction: dir })
  const soundOn = isAudio || (sound && snd.ok)
  // The Look group's values, or null while they are all untouched (then no filter is built).
  const adj = !isAudio && adjustChanged(adjust) ? clampAdjust(adjust) : null
  const setAdj = (id, value) => setAdjust(a => ({ ...a, [id]: value }))
  // Turning Censor on gives it a box to drag, a third of the picture in the middle.
  const toggleCensor = () => setCensor(c => {
    if (c.on) return { ...c, on: false }
    const s = srcSize
    const box = c.box || (s ? clampBox({ x: s.w / 3, y: s.h / 3, w: s.w / 3, h: s.h / 3 }, s.w, s.h) : null)
    return { ...c, on: true, box }
  })
  // The sheet's grid, from how many frames the edits make (the engine writes at
  // most ENGINE_MAX_FRAMES). Not known while the clip's length is not.
  const sheet = isSprite && frames > 0 && outSize ? spriteLayout(Math.min(frames, ENGINE_MAX_FRAMES), outSize.w, outSize.h) : null
  const sheetWhy = !isSprite || trimInvalid ? null : !sheet ? (lengthPending ? null : 'unknown') : spriteFits(sheet) ? null : 'big'

  // Everything a result depends on. A result made from a different signature is
  // labelled out of date rather than presented as the current one.
  const sig = JSON.stringify([
    format, fps, width, isGif || isFrameExport ? 0 : quality, plays, trimStart, trimEnd, shape, anchor, turn, flipH, flipV, speed, dir,
    isGif ? colours : 0, isGif ? dither : 0, shape === 'custom' ? box : 0, shape === 'original' ? 0 : fit, cut, cut === 'rounded' ? radius : 0, outsideShown ? outside : 0,
    soundOn, adj, cen, keyOn,
  ])

  const convert = useCallback(async () => {
    if (!file || working) return
    if (trimInvalid) {
      toast('Trim end must be after trim start', 'error')
      return
    }
    if (!engineLoaded() && !navigator.onLine) {
      toast('You appear to be offline. The converter engine needs a connection to load', 'error')
      return
    }
    const run = ++runRef.current
    const stale = () => runRef.current !== run
    setEngineFailed(false)
    setResult(prev => { if (prev?.url) URL.revokeObjectURL(prev.url); return null })
    const target = fmt
    let ffmpeg
    try {
      // The 9 MB sentence is the promise; the share arrived is the evidence.
      // Measured 2026-09-09: the engine download showed a spinner and that one
      // sentence for its whole duration, at every width — on a phone connection
      // that is a minute of nothing moving. JobStatus shows the count against
      // the stated total whenever the CDN's total can be trusted.
      if (!engineLoaded()) setJob({ stage: 'engine', received: 0, bytesTotal: 0 })
      ffmpeg = await getFfmpeg(({ received, total }) => {
        if (!stale()) setJob({ stage: 'engine', received, bytesTotal: total })
      })
    } catch (err) {
      if (stale()) return
      setJob(null)
      setEngineFailed(true)
      // A core that fails its pinned SHA-256 was never run; say that, not "offline".
      toast(err?.name === 'IntegrityError'
        ? 'The converter download failed a safety check, so it was not run. Try again later, or use the Image tab.'
        : 'Could not load the converter engine. Check your connection or try the Image tab.', 'error')
      return
    }
    if (stale()) return

    // ffmpeg's time= counts OUTPUT time, so after a speed change the bar's
    // total is the length of what comes out, not of what goes in.
    const total = outSeconds
    // A PNG named .png would be read as one still picture; .apng reads every frame.
    const inName = 'input' + (isImage && isPng(file) ? '.apng' : file.name.match(/\.[^.]+$/)?.[0] || '.mp4')
    setJob({ stage: 'encode', done: 0, total, unit: 'time' })
    try {
      const bytes = await runJob(ffmpeg, {
        inputs: [{ name: inName, data: file }],
        args: videoToAnimationArgs({
          format: target.id, input: inName, fps: timing.fps, width: wide.width, within: wide.within, plays, quality,
          height: outSize?.h, sourceRate: timing.rate,
          start, length: trimmed ? clipLen : 0,
          crop, pad, turn, flipH, flipV, speed, direction: dir, colours, dither, sound: soundOn, adjust: adj, seconds: outSeconds, censor: cen, key: keyOn,
          fill: outside.transparent ? TRANSPARENT : outside.colour, cut, radius, sheet, maxFrames: ENGINE_MAX_FRAMES,
        }),
        output: `output.${target.engineExt || target.ext}`,
        onTime: (t) => { if (!stale()) setJob({ stage: 'encode', done: t, total, unit: 'time' }) },
      })
      if (stale()) return
      let blob
      let count = 0
      if (target.id === 'frames') {
        // The engine wrote the frames as one PNG stream; each goes in the ZIP
        // as its own numbered file. PNGs are already compressed, so they are stored.
        const pngs = splitPngStream(bytes)
        if (!pngs.length) throw new Error('the encoder produced no frames')
        const zip = new JSZip()
        const stem = (file.name || 'video').replace(/.[^.]+$/, '')
        pngs.forEach((png, i) => zip.file(`${stem}-${String(i + 1).padStart(4, '0')}.png`, png))
        blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' })
        count = pngs.length
        if (stale()) return
      } else {
        blob = new Blob([bytes], { type: target.mime })
      }
      revealNext.current = true
      setResult({ url: URL.createObjectURL(blob), blob, bytes: blob.size, format: target.id, sig, count, sound: soundOn && !isAudio, sheet: target.id === 'sprite' ? sheet : null, size: outSize })
      setJob(null)
      toast(`${target.label} ready`)
    } catch (err) {
      if (stale()) return
      setJob(null)
      toast(dir !== 'forward'
        ? 'Conversion failed. Reverse keeps every frame in memory; try a shorter clip or a narrower width.'
        : /encoder stopped with code/.test(err?.message || '')
          ? UNREADABLE_VIDEO_NOTE
          : 'Conversion failed: ' + (err?.message || 'unknown error'), 'error')
    }
  }, [file, working, fmt, wide.width, wide.within, timing.fps, timing.rate, plays, quality, trimInvalid, trimmed, clipLen, start, crop, pad, turn, flipH, flipV, speed, dir, colours, dither, outside, cut, radius, sheet, outSize, sig, soundOn, isAudio, isImage, adj, outSeconds, cen, keyOn, toast, setResult])

  const cancel = () => {
    runRef.current++
    resetFfmpeg()
    setJob(null)
    toast('Conversion cancelled', 'info')
  }

  // The result's blob: URL goes too: it pins the whole encoded file until
  // revoked, and a replaced source leaves nothing that could show it again.
  const clearFile = () => {
    setFile(null)
    if (srcUrl) URL.revokeObjectURL(srcUrl)
    setSrcUrl(null)
    setResult(prev => { if (prev?.url) URL.revokeObjectURL(prev.url); return null })
    resetEdits({})
  }
  const resultFmt = result ? findVideoFormat(result.format) : null
  const base = (file?.name || 'video').replace(/\.[^.]+$/, '')

  // ── The controls' options ──────────────────────────────────────────────────
  const srcRatio = srcSize ? srcSize.w / srcSize.h : 1
  const shapeOptions = CROP_SHAPES.map(s => {
    let glyph
    if (s.id === 'original') {
      glyph = srcRatio >= 1 ? <ShapeGlyph w={16} h={16 / srcRatio} dashed /> : <ShapeGlyph w={16 * srcRatio} h={16} dashed />
    } else {
      const [gw, gh] = SHAPE_GLYPH_SIZE[s.id]
      glyph = <ShapeGlyph w={gw} h={gh} />
    }
    return { id: s.id, label: s.label, glyph }
  })
  const anchorOptions = ANCHOR_LABELS[(crop || pad)?.axis || 'x']
  const cutOptions = CUTOUTS.map(c => ({ id: c.id, label: c.label, glyph: cutGlyph(c.id) }))
  const setBoxField = (key, raw) => {
    if (!srcSize || !box) return
    const room = { x: srcSize.w - box.w, y: srcSize.h - box.h, w: srcSize.w - box.x, h: srcSize.h - box.y }[key]
    const next = commitNumber(raw, { min: key === 'x' || key === 'y' ? 0 : 2, max: Math.max(0, room), fallback: box[key] })
    setBox(clampBox({ ...box, [key]: next }, srcSize.w, srcSize.h))
  }
  const defaultBox = srcSize
    ? clampBox({ x: srcSize.w * 0.1, y: srcSize.h * 0.1, w: srcSize.w * 0.8, h: srcSize.h * 0.8 }, srcSize.w, srcSize.h)
    : null
  const switchView = (v) => {
    setView(v)
    if (v === 'after') videoRef.current?.pause()
  }
  const previewReady = view === 'after' && !!srcSize && !!outSize && !unreadable && !isAudio
  const speedOptions = SPEEDS.map(s => ({ id: s.id, label: s.label, name: s.name }))
  const flipBtn = (axis, on, set) => (
    <button
      type="button"
      id={FLIP_ID[axis]}
      className="fc-btn fc-toggle"
      aria-pressed={on}
      disabled={working}
      onClick={() => set(!on)}
    >
      {axis === 'h' ? 'Flip horizontal' : 'Flip vertical'}
    </button>
  )

  // A named shape cannot always land on whole (even) pixels; say so when it misses.
  const [shapeW, shapeH] = /^\d+:\d+$/.test(shape) ? shape.split(':').map(Number) : [0, 0]
  const nearShape = shapeW && outSize && outSize.w * shapeH !== outSize.h * shapeW ? ` · nearest whole size to ${shape}` : ''
  const consequence = !srcSize
    ? (unreadable ? NO_PREVIEW_NOTE : 'Reading the file…')
    : isAudio
      ? (hasSound === false ? 'This file has no sound to save' : `MP3 · sound only${outSeconds > 0 ? ` · ${outSeconds.toFixed(1)} s` : ''}`)
      : isSprite && sheet
      ? `${sheet.cols} × ${sheet.rows} sheet · ${sheet.w} × ${sheet.h} px`
      : isFramesOut && frames > 0
        ? `${Math.min(frames, ENGINE_MAX_FRAMES)} PNG${frames === 1 ? '' : 's'} · ${outSize.w} × ${outSize.h} px each`
        : `${outSize.w} × ${outSize.h} px` + (outSeconds > 0 ? ` · ${outSeconds.toFixed(1)} s` : '') + (frames > 0 ? ` · ${frames} frame${frames === 1 ? '' : 's'}` : '') + (soundOn ? ' · with sound' : '') + nearShape
  const actionLabel = isFrameExport ? `Make ${FRAME_NOUN[fmt.id]}` : isAudio ? 'Save sound as MP3' : `Convert to ${fmt.label}`
  const resultName = result?.format === 'frames' ? `${base}-frames.zip` : result?.format === 'sprite' ? `${base}-sprite.png` : `${base}.${resultFmt?.ext}`
  const resultNoun = FRAME_NOUN[result?.format] || resultFmt?.label
  // On a one-column bench a fresh result's Download moves into the pinned bar.
  const downloadInBar = railLayout !== 'side' && !working && !!result && !!resultFmt && result.sig === sig
  const downloadResult = result && (
    <button type="button" className={`fc-btn${downloadInBar || railLayout === 'side' ? ' fc-btn--primary' : ''}${downloadInBar ? ' fc-btn--wide' : ''}`} onClick={() => gatedDownload(result.blob, resultName, `download the ${resultNoun}`)}>
      Download {resultNoun}<AccountHint />
    </button>
  )

  // The rail. Every group's controls stay mounted (a hidden panel keeps its
  // fields and their state), so nothing is lost by closing a group; the open
  // one is the only one shown. A group with no controls is left out: the Clip
  // group only exists once the length is known.
  const groups = presentGroups({ hasDuration: duration > 0, audioOnly: isAudio })
  const openGroup = activeOf(groups, group)?.id
  const marks = groupMarks({
    trimStart, trimEnd, shape, cut, turn, flipH, flipV, speed, direction, adjust, censor, colourKey,
    fps, width, quality, plays, colours, dither,
  })
  const panel = (id, body) => (
    <div
      key={id} role="tabpanel" id={railPanelId('fc-vid', id)} aria-label={groups.find(g => g.id === id)?.label}
      className="fc-panel" data-group={id} hidden={openGroup !== id}
    >
      {body}
    </div>
  )
  // On a phone the rail is pinned to the bottom and the panels sit higher up
  // the page; on a tablet the panels sit under the rail and the Convert bar
  // is pinned below them. Either way a picked group is brought into view
  // clear of what is pinned (each panel's scroll-margin-bottom says how much).
  // The picture stays in view above the controls until its finished file is on the page.
  const benchRef = useRef(null)
  const pinnedTop = usePinnedPicture(benchRef, railLayout === 'bar' && !!srcSize && !isAudio && !downloadInBar)
  const selectGroup = (id) => {
    setGroup(id)
    if (railLayout === 'side') return
    // A pick from the More sheet lands while the sheet still holds the page
    // still, so the scroll waits a few frames for that hold to let go.
    let frames = 0
    const bringIntoView = () => {
      if (document.documentElement.style.overflow === 'hidden' && frames++ < 30) {
        requestAnimationFrame(bringIntoView)
        return
      }
      const el = document.getElementById(railPanelId('fc-vid', id))
      if (!el || el.hidden) return
      // The panel's scroll-margin-bottom is the height of the pinned stack.
      const r = el.getBoundingClientRect()
      const bottomLimit = window.innerHeight - (parseFloat(getComputedStyle(el).scrollMarginBottom) || 0)
      const topLimit = pinnedTop() + 12
      let delta = r.bottom > bottomLimit ? r.bottom - bottomLimit : 0
      if (r.top - delta < topLimit) delta = r.top - topLimit
      if (Math.abs(delta) > 1) scrollDocTo(window.scrollY + delta)
    }
    requestAnimationFrame(bringIntoView)
  }
  const rail = (
    <ToolRail groups={groups} active={openGroup} onSelect={selectGroup} marks={marks} layout={railLayout} base="fc-vid" />
  )

  return (
    <>
      {!srcUrl ? (
        <DropZone
          accept={ACCEPT_VIDEO}
          onFiles={onFiles}
          hint="Drop a video or GIF to edit and convert"
          sub="MP4, WebM, MOV, AVI, GIF or animated WebP. Crop, turn, change the speed or reverse it, then save as GIF, WebP, APNG, MP4, WebM, MOV or MKV, or keep just the sound as MP3."
          lead="Crop, turn, change the speed or reverse it."
          formats={['MP4', 'WebM', 'MOV', 'AVI', 'GIF', 'WebP']}
        />
      ) : (
        <div className="fc-bench fc-bench--rail" ref={benchRef}>
          {railLayout === 'side' && rail}
          <div className="fc-bench-main">
            <VideoSource
              srcUrl={srcUrl}
              videoRef={videoRef}
              imgRef={imgRef}
              toggle={srcSize && !unreadable && !isAudio ? (
                <Segmented id="fc-vid-view" label="Preview" options={VIEW_MODES} value={view} onChange={switchView} className="fc-seg--view" />
              ) : null}
              after={previewReady ? (
                <ResultPreview
                  mediaRef={isImage ? imgRef : videoRef} isImage={isImage} srcSize={srcSize} plan={plan}
                  turn={turn} flipH={flipH} flipV={flipV} cut={cut} radius={radius} outside={outside}
                  outSize={outSize} dir={dir} speed={speed} fps={timing.rate || FALLBACK_FPS} start={start} len={secs} facts={consequence}
                  filter={adj && outSize ? adjustCss(adj, { scale: Math.min(1, 560 / outSize.w) }) : ''}
                />
              ) : null}
              edits={<EditBar history={history} disabled={working} />}
              // A recorded WebM often reports Infinity until it is played
              // through; treat that as unknown rather than as a length.
              onError={() => setSrcFailed(true)}
              onLoadedMetadata={e => {
                const v = e.target
                setDuration(Number.isFinite(v.duration) ? v.duration : 0)
                if (v.videoWidth > 0 && v.videoHeight > 0) setSrcSize({ w: v.videoWidth, h: v.videoHeight })
                applyRate()
              }}
              editor={{
                isImage,
                size: srcSize,
                crop,
                box: shape === 'custom' && !isAudio ? box : null,
                onBox: setBox,
                // The censor box is drawn only while the Add group is open, in place of the crop box.
                censor: openGroup === 'add' && !isAudio && !isImage && censor.on && censor.box
                  ? { box: censor.box, onBox: b => setCensor(c => ({ ...c, box: b })) }
                  : null,
                disabled: working,
                hidden: previewReady,
                onImageLoad: (w, h) => { if (w > 0 && h > 0) setSrcSize({ w, h }) },
              }}
              facts={[
                ['File', file?.name],
                ['Size', formatBytes(file?.size)],
                ...(isImage && srcSize ? [['Dimensions', `${srcSize.w} × ${srcSize.h}`]] : []),
                ...(duration > 0 ? [['Duration', formatTime(duration)]] : []),
              ]}
              onReplace={clearFile}
              busy={working}
            />
            {result && (
              <section className="fc-result" aria-label="Result" ref={resultRef}>
                <h2 className="fc-eyebrow">Result</h2>
                {resultFmt.kind === 'video' ? (
                  <video className="fc-result-media" src={result.url} controls loop muted={!result.sound} playsInline aria-label={`${resultFmt.label} result`} />
                ) : resultFmt.kind === 'audio' ? (
                  <audio className="fc-result-media" src={result.url} controls aria-label={`${resultFmt.label} result`} />
                ) : resultFmt.kind === 'frames' ? null : (
                  <img className="fc-result-media" src={result.url} alt={`${resultFmt.label} result`} />
                )}
                <p className="fc-meta">
                  {resultFmt.label} · {file?.size ? <>{formatBytes(file.size)} → {formatBytes(result.bytes)}</> : formatBytes(result.bytes)}
                  {file?.size ? <Delta orig={file.size} out={result.bytes} /> : null}
                </p>
                {(result.format === 'mov' || result.format === 'mkv') && (
                  <p className="fc-note">Some browsers can’t play {resultFmt.label.slice(0, 3)} here. The file is fine; open it in a video player.</p>
                )}
                {result.format === 'frames' && result.size && (
                  <p className="fc-note">{result.count} numbered PNG file{result.count === 1 ? '' : 's'}, {result.size.w} × {result.size.h} px each.</p>
                )}
                {result.format === 'sprite' && result.sheet && result.size && (
                  <p className="fc-note">{result.sheet.cols} across, {result.sheet.rows} down. Each frame is {result.size.w} × {result.size.h} px.</p>
                )}
                {result.sig !== sig && (
                  <p className="fc-note fc-note--warn">Settings changed since this was made. Convert again to update it.</p>
                )}
                {!downloadInBar && downloadResult}
              </section>
            )}
          </div>

          <div className="fc-side">
          {railLayout === 'row' && rail}
          <aside className="fc-inspector" aria-label="Conversion settings">
            {/* The format stays on screen whichever group is open: it decides
                what the other groups can do, and the Convert button names it. */}
            <div className="fc-insp-sec fc-insp-format">
              <label className="fc-eyebrow" htmlFor="fc-vid-format">Output format</label>
              <MenuSelect label="Output format" id="fc-vid-format" className="fc-field" value={format} onChange={nextValue => setFormat(nextValue)} disabled={working}>
                <optgroup label="Animation">
                  {ANIMATION_FORMATS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                </optgroup>
                <optgroup label="Video file">
                  {VIDEO_FILE_FORMATS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                </optgroup>
                <optgroup label="Sound">
                  {AUDIO_FORMATS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                </optgroup>
                <optgroup label="Frames">
                  {FRAME_EXPORTS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                </optgroup>
              </MenuSelect>
              {isFramesOut && <p className="fc-note">{FRAMES_NOTE}{frames > ENGINE_MAX_FRAMES ? ` The first ${ENGINE_MAX_FRAMES} of ${frames} are saved.` : ''}</p>}
              {isSprite && (
                <p className="fc-note">
                  {sheetWhy === 'unknown' ? SPRITE_UNKNOWN_NOTE
                    : sheetWhy === 'big' ? SPRITE_BIG_NOTE
                      : sheet ? `One PNG: ${sheet.cols} across, ${sheet.rows} down, each frame ${outSize.w} × ${outSize.h} px.`
                        : 'Every frame the edits make, tiled in one PNG.'}
                </p>
              )}
              {isAudio ? (
                <p className="fc-note">{hasSound === false ? 'This file has no sound, so there is nothing to save as MP3.' : 'Saves the sound only, with no picture.'}</p>
              ) : !isFrameExport && (
                <>
                  <button
                    type="button" id="fc-vid-sound" className="fc-btn fc-toggle" aria-pressed={soundOn}
                    disabled={working || !snd.ok} onClick={() => setSound(!sound)}
                  >
                    Keep sound
                  </button>
                  <p className="fc-note">
                    {!snd.ok ? `${snd.why}.` : sound ? `Sound is kept as ${fmt.sound}.` : 'Sound is removed.'}
                  </p>
                </>
              )}
            </div>
            {duration > 0 && panel('clip', (
              <div className="fc-insp-sec">
                <span className="fc-eyebrow">Trim (seconds)</span>
                <div className="fc-range">
                  <DraftNumber
                    className="fc-field fc-field--num" inputMode="decimal" disabled={working}
                    aria-label="Trim start (seconds)"
                    shown={trimStart}
                    onCommit={raw => setTrimStart(commitNumber(raw, { min: 0, max: duration, fallback: trimStart, decimals: 1 }))}
                  />
                  <span className="fc-range-arrow" aria-hidden="true">→</span>
                  <DraftNumber
                    className="fc-field fc-field--num" inputMode="decimal" disabled={working}
                    aria-label="Trim end (seconds)"
                    shown={trimEnd == null ? +duration.toFixed(1) : trimEnd}
                    onCommit={raw => setTrimEnd(String(raw).trim() === '' ? null : commitNumber(raw, { min: 0, max: duration, fallback: null, decimals: 1 }))}
                  />
                </div>
                {trimInvalid ? (
                  <p className="fc-note fc-note--warn">The end is before the start. Change one of them.</p>
                ) : (
                  <p className="fc-note">
                    clip: {formatTime(Math.max(0, end - start))} of {formatTime(duration)}
                  </p>
                )}
              </div>
            ))}
            {panel('crop', (<>
            <div className="fc-insp-sec">
              <Segmented
                id="fc-vid-shape" label="Shape" options={shapeOptions} value={shape} onChange={pickShape}
                disabled={working || !srcSize} className="fc-seg--shape"
              />
              {!srcSize && <p className="fc-note">{unreadable ? NO_PREVIEW_NOTE : 'Reading the file…'}</p>}
              {shape === 'custom' && box && srcSize && (
                <>
                  <div className="fc-box-grid">
                    {[['x', 'Left'], ['y', 'Top'], ['w', 'Width'], ['h', 'Height']].map(([key, label]) => (
                      <div key={key}>
                        <label className="fc-eyebrow" htmlFor={`fc-vid-box-${key}`}>{label} (px)</label>
                        <DraftNumber
                          id={`fc-vid-box-${key}`} className="fc-field fc-field--num" disabled={working}
                          shown={box[key]} onCommit={raw => setBoxField(key, raw)}
                        />
                      </div>
                    ))}
                  </div>
                  <p className="fc-note">Drag the box on the preview, or type its numbers. They are pixels of the original, {srcSize.w} × {srcSize.h}.</p>
                  <button type="button" className="fc-btn fc-btn--quiet" onClick={() => setBox(defaultBox)} disabled={working}>Reset box</button>
                  {!crop && <p className="fc-note">The box covers the whole picture, so nothing is cut.</p>}
                </>
              )}
              {shape !== 'original' && shape !== 'custom' && (
                <>
                  <Segmented id="fc-vid-fit" label="Crop or fit" options={FIT_MODES} value={fit} onChange={setFit} disabled={working} />
                  <p className="fc-note">{fit === 'fit' ? 'Fit keeps the whole picture and adds bars to reach the shape. Check them in After.' : 'Crop cuts off what does not fit the shape.'}</p>
                  <Segmented
                    id="fc-vid-anchor" label="Position" options={anchorOptions} value={anchor} onChange={setAnchor}
                    disabled={working || !(crop || pad)}
                  />
                  {!(crop || pad) && <p className="fc-note">{fit === 'fit' ? 'Already this shape, so no bars are added' : 'Nothing to cut at this shape'}</p>}
                </>
              )}
            </div>
            <div className="fc-insp-sec">
              <Segmented id="fc-vid-cut" label="Cut-out" options={cutOptions} value={cut} onChange={setCut} disabled={working} className="fc-seg--shape" />
              {cut === 'rounded' && (
                <div className="fc-pair">
                  <div>
                    <label className="fc-eyebrow" htmlFor="fc-vid-radius">Corner radius (%)</label>
                    <DraftNumber
                      id="fc-vid-radius" className="fc-field fc-field--num" disabled={working}
                      shown={radius} onCommit={raw => setRadius(commitNumber(raw, { min: CORNER_MIN, max: CORNER_MAX, fallback: radius }))}
                    />
                  </div>
                </div>
              )}
              {cut !== 'none' && <p className="fc-note">Everything outside the {cut === 'rounded' ? 'rounded corners' : cut} is cleared or filled.</p>}
              {outsideShown && (
                <>
                  <Segmented
                    id="fc-vid-outside" label="Outside" options={FILL_MODES} value={outside.transparent ? 'clear' : 'colour'}
                    onChange={id => setFill(id === 'clear' ? TRANSPARENT : 'colour')} disabled={working}
                    isOptionDisabled={o => o.id === 'clear' && !fmt.alpha}
                  />
                  {!outside.transparent && (
                    <div className="fc-row">
                      <ColorPickerPop
                        value={fillColour} onChange={setFillColour} disabled={working}
                        ariaLabel="Outside colour" triggerClassName="fc-bg-pick"
                      />
                      <p className="fc-note">{pad ? 'Colour of the bars' : cut !== 'none' ? 'Colour outside the cut-out' : 'Colour shown where the removed colour was'}</p>
                    </div>
                  )}
                  {!fmt.alpha && <p className="fc-note">{fmt.label} has no transparency, so the outside is filled with a colour.</p>}
                  {fmt.id === 'gif' && outside.transparent && <p className="fc-note">GIF transparency is on or off, so the edge of a cut-out is not smooth.</p>}
                </>
              )}
            </div>
            </>))}
            {panel('turn', (
            <div className="fc-insp-sec">
              <Segmented id="fc-vid-turn" label="Turn" options={TURNS} value={turn} onChange={setTurn} disabled={working} />
              <div className="fc-flip-pair">
                {flipBtn('h', flipH, setFlipH)}
                {flipBtn('v', flipV, setFlipV)}
              </div>
              {(turn !== 0 || flipH || flipV) && <p className="fc-note">Turn and flip show in the result, not the preview.</p>}
            </div>
            ))}
            {panel('look', (
            <div className="fc-insp-sec">
              {ADJUST_FIELDS.map(f => {
                const v = clampAdjust(adjust)[f.id]
                return (
                  <div className="fc-adj" key={f.id}>
                    <div className="fc-adj-head">
                      <label className="fc-eyebrow" htmlFor={`fc-vid-adj-${f.id}`}>{f.label}</label>
                      <output className="fc-adj-val" htmlFor={`fc-vid-adj-${f.id}`}>{f.signed && v > 0 ? '+' : ''}{v}{f.unit}</output>
                    </div>
                    <input
                      id={`fc-vid-adj-${f.id}`} type="range" className="fc-scrub fc-adj-range"
                      min={f.min} max={f.max} step={f.step} value={v} disabled={working}
                      onChange={e => setAdj(f.id, Number(e.target.value))}
                    />
                  </div>
                )
              })}
              <button type="button" className="fc-btn fc-btn--quiet" onClick={() => setAdjust(ADJUST_DEFAULTS)} disabled={working || !adjustChanged(adjust)}>
                Reset adjustments
              </button>
              <p className="fc-note">
                {adjustChanged(adjust) ? 'Colour, hue and blur show in the After preview (blur is approximate). ' : ''}
                Fades show in the saved file only.
                {clampAdjust(adjust).fadeOut > 0 && !(outSeconds > 0) ? ' Fade out needs this file’s length, which it does not give, so it is left out.' : ''}
              </p>
            </div>
            ))}
            {panel('add', (
            <>
            <div className="fc-insp-sec">
              <button
                type="button" id="fc-vid-censor" className="fc-btn fc-toggle" aria-pressed={censor.on}
                disabled={working || !srcSize || isImage} onClick={toggleCensor}
              >
                Censor a region
              </button>
              {censor.on && (
                <>
                  <Segmented id="fc-vid-censor-mode" label="Style" options={CENSOR_MODES} value={censor.mode} onChange={id => setCensor(c => ({ ...c, mode: id }))} disabled={working} />
                  <label className="fc-eyebrow" htmlFor="fc-vid-censor-strength">Strength</label>
                  <input
                    id="fc-vid-censor-strength" type="range" className="fc-scrub fc-adj-range"
                    min={CENSOR_STRENGTH.min} max={CENSOR_STRENGTH.max} step={1} value={censor.strength} disabled={working}
                    onChange={e => setCensor(c => ({ ...c, strength: Number(e.target.value) }))}
                  />
                </>
              )}
              <p className="fc-note">
                {isImage ? 'Censor works on video files, not on an animated image.'
                  : censor.on ? 'Drag the box on the preview, or move it with the arrow keys. It shows in the saved file, not the preview.'
                    : 'Pixelate or blur one rectangle of every frame, such as a face or a plate.'}
              </p>
            </div>
            <div className="fc-insp-sec">
              <button
                type="button" id="fc-vid-key" className="fc-btn fc-toggle" aria-pressed={colourKey.on}
                disabled={working || isAudio} onClick={() => setColourKey(k => ({ ...k, on: !k.on }))}
              >
                Remove a colour
              </button>
              {colourKey.on && (
                <>
                  <div className="fc-row">
                    <ColorPickerPop
                      value={colourKey.colour} onChange={c => setColourKey(k => ({ ...k, colour: c }))} disabled={working}
                      ariaLabel="Colour to remove" triggerClassName="fc-bg-pick"
                    />
                    <p className="fc-note">The colour made clear, such as a green screen</p>
                  </div>
                  <div className="fc-adj-head">
                    <label className="fc-eyebrow" htmlFor="fc-vid-key-tol">Tolerance</label>
                    <output className="fc-adj-val" htmlFor="fc-vid-key-tol">{colourKey.tolerance}%</output>
                  </div>
                  <input
                    id="fc-vid-key-tol" type="range" className="fc-scrub fc-adj-range"
                    min={KEY_TOLERANCE.min} max={KEY_TOLERANCE.max} step={1} value={colourKey.tolerance} disabled={working}
                    onChange={e => setColourKey(k => ({ ...k, tolerance: Number(e.target.value) }))}
                  />
                </>
              )}
              <p className="fc-note">
                {colourKey.on
                  ? (outside.transparent ? 'The colour becomes clear in the saved file.' : `${fmt.label} has no transparency, so the colour is replaced by the Outside colour (set it in Crop).`)
                  : 'Make one colour see-through, or replace it with the Outside colour where the format cannot be clear.'}
              </p>
            </div>
            </>
            ))}
            {panel('time', (
            <div className="fc-insp-sec">
              <Segmented id="fc-vid-speed" label="Speed" options={speedOptions} value={speed} onChange={setSpeed} disabled={working} className="fc-seg--speed" />
              <p className="fc-note">{isImage ? 'Speed shows in the result.' : 'The preview plays at this speed.'}</p>
              {!isAudio && (
              <Segmented
                id="fc-vid-direction" label="Direction" options={DIRECTIONS} value={dir} onChange={setDirection} disabled={working}
                isOptionDisabled={o => o.id !== 'forward' && !reverseOk}
              />
              )}
              {isAudio ? null : reverseWhy === 'long' ? (
                <p className="fc-note">{REVERSE_OFF_NOTE}</p>
              ) : reverseWhy === 'unknown' ? (
                <p className="fc-note">{REVERSE_UNKNOWN_NOTE}</p>
              ) : dir !== 'forward' ? (
                <p className="fc-note">Shows in the result, not the preview. The sound is removed.</p>
              ) : null}
            </div>
            ))}
            {panel('size', (<>
            <div className="fc-insp-sec">
              <div className="fc-pair">
                <div>
                  <label className="fc-eyebrow" htmlFor="fc-vid-fps">Frame rate (fps)</label>
                  <DraftNumber
                    id="fc-vid-fps" className="fc-field fc-field--num" disabled={working}
                    shown={timing.rate ? +timing.rate.toFixed(2) : SAME_AS_VIDEO}
                    onCommit={raw => setFps(raw.trim() ? commitNumber(raw, { min: FPS_MIN, max: FPS_MAX, fallback: fps }) : null)}
                  />
                </div>
                <div>
                  <label className="fc-eyebrow" htmlFor="fc-vid-loop">Loop</label>
                  <MenuSelect label="Loop" id="fc-vid-loop" className="fc-field" value={fmt.loops ? plays : 0} onChange={nextValue => setPlays(+nextValue)} disabled={working || !fmt.loops}>
                    {PLAY_OPTIONS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </MenuSelect>
                </div>
              </div>
              {!fmt.loops && !isFrameExport && <p className="fc-note">Video files store no loop count. The player decides</p>}
            </div>
            <div className="fc-insp-sec">
              <div className="fc-pair">
                <div>
                  <label className="fc-eyebrow" htmlFor="fc-vid-width">Width (px)</label>
                  <DraftNumber
                    id="fc-vid-width" className="fc-field fc-field--num" disabled={working}
                    shown={width ?? outSize?.w ?? (keepsSource(fmt) ? SAME_AS_VIDEO : wide.width)}
                    onCommit={raw => setWidth(raw.trim() ? commitNumber(raw, { min: 16, max: MAX_ANIMATION_SIDE, fallback: width }) : null)}
                  />
                </div>
              </div>
              <p className="fc-note">Up to {MAX_ANIMATION_SIDE} px on the longer side. Height follows the crop and turn. Clear a field to go back to its default.</p>
              {isGif ? (
                <>
                  <div className="fc-pair">
                    <div>
                      <label className="fc-eyebrow" htmlFor="fc-vid-colours">Colours</label>
                      <DraftNumber
                        id="fc-vid-colours" className="fc-field fc-field--num" disabled={working}
                        shown={colours}
                        onCommit={raw => setColours(commitNumber(raw, { min: GIF_COLOURS_MIN, max: GIF_COLOURS_MAX, fallback: colours }))}
                      />
                    </div>
                  </div>
                  <p className="fc-note">Up to 256. Fewer colours make a smaller file.</p>
                  <Segmented id="fc-vid-dither" label="Dither" options={DITHERS} value={dither} onChange={setDither} disabled={working} />
                  <p className="fc-note">Pattern is Bayer, Diffusion is Floyd-Steinberg.</p>
                </>
              ) : isFrameExport ? (
                <p className="fc-note">PNG frames are lossless, so colours and quality do not apply.</p>
              ) : (
                <>
                  <div className="fc-pair">
                    <div>
                      <label className="fc-eyebrow" htmlFor="fc-vid-quality">Quality</label>
                      <MenuSelect label="Quality" id="fc-vid-quality" className="fc-field" value={quality} onChange={nextValue => setQuality(nextValue)} disabled={working || fmt.id === 'apng'}>
                        {QUALITY_LEVELS.map(q => <option key={q.id} value={q.id}>{q.label}</option>)}
                      </MenuSelect>
                    </div>
                  </div>
                  {fmt.id === 'apng' && <p className="fc-note">APNG is lossless, so quality doesn&apos;t apply</p>}
                </>
              )}
            </div>
            </>))}
          </aside>
          {railLayout === 'bar' && rail}
          <div className="fc-actionbar fc-actions">
            <p className="fc-note fc-consequence" aria-live="polite">{consequence}</p>
            <div className="fc-actionbar-row">
              {downloadInBar && downloadResult}
              <button type="button" className={downloadInBar ? 'fc-btn' : 'fc-btn fc-btn--primary fc-btn--wide'} onClick={convert} disabled={working || trimInvalid || (isSprite && (!sheet || !!sheetWhy)) || (isAudio && hasSound === false)}>
                {working ? (job.stage === 'engine' ? 'Loading engine…' : 'Converting…') : downloadInBar ? 'Convert again' : actionLabel}
              </button>
            </div>
            <JobStatus job={job} engineFailed={engineFailed} onCancel={working ? cancel : null} />
          </div>
          </div>
        </div>
      )}
    </>
  )
}

// ── Mode 4: Video → Frames (HTML5 video + canvas seek) ───────────────────────

// Waits for a media event, but lets the run's AbortSignal cut the wait short so
// a pending seek or load can't keep a cancelled or unmounted run alive.
// `attach(ok, fail)` wires the event handlers; the timeout is optional.
function waitFor(signal, attach, timeoutMs = 0, timeoutMessage = 'Timed out') {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Aborted', 'AbortError')); return }
    let timer = 0
    const settle = { onAbort: null }
    const finish = (fn, value) => {
      clearTimeout(timer)
      signal.removeEventListener('abort', settle.onAbort)
      fn(value)
    }
    settle.onAbort = () => finish(reject, new DOMException('Aborted', 'AbortError'))
    signal.addEventListener('abort', settle.onAbort, { once: true })
    if (timeoutMs) timer = setTimeout(() => finish(reject, new Error(timeoutMessage)), timeoutMs)
    attach(() => finish(resolve), err => finish(reject, err))
  })
}

// Stops the decoder and drops the file reference so the element can be collected.
function releaseVideo(video) {
  video.onloadeddata = null
  video.onseeked = null
  video.onerror = null
  video.pause()
  video.removeAttribute('src')
  video.load()
}

function VideoFrames({ toast, visible, onHold }) {
  const { user, loading: authLoading } = useAuth()
  const showHint = !user && !authLoading
  const gatedDownload = useGatedDownload()
  const [file, setFile] = useKept('fr.file', null)
  const [srcUrl, setSrcUrl] = useKept('fr.srcUrl', null)
  const [meta, setMeta] = useKept('fr.meta', null)
  const [fps, setFps] = useKept('fr.fps', 2)
  const [scale, setScale] = useKept('fr.scale', 1)
  const [format, setFormat] = useKept('fr.format', 'image/png')
  const [quality, setQuality] = useKept('fr.quality', QUALITY_DEFAULT)
  const [rangeStart, setRangeStart] = useKept('fr.rangeStart', 0)
  const [rangeEnd, setRangeEnd] = useKept('fr.rangeEnd', null) // null = to the end
  const [extracting, setExtracting] = useState(false)
  useStoppedByLeaving('fr.running', extracting, () => toast('Extracting stopped when you left. Your video and settings are still here.', 'info'))
  const [progress, setProgress] = useState(0)
  const [frames, setFrames] = useKept('fr.frames', [])
  const [zipping, setZipping] = useState(false)
  const videoRef = useRef(null)
  const framesRef = useRef(null)
  const [unreadable, setUnreadable] = useState(false)
  const holds = !!file
  useEffect(() => { onHold(holds) }, [holds, onHold])
  useEffect(() => {
    if (!srcUrl || meta) return undefined
    const t = setTimeout(() => setUnreadable(true), READ_TIMEOUT_MS)
    return () => clearTimeout(t)
  }, [srcUrl, meta])
  const revealNext = useRef(false)
  useEffect(() => {
    if (!frames.length || !revealNext.current) return undefined
    revealNext.current = false
    const raf = requestAnimationFrame(() => revealResult(framesRef.current))
    return () => cancelAnimationFrame(raf)
  }, [frames])

  // One abort mechanism for the running extraction: the AbortController of the
  // current run, or null when idle. The reason says why it was aborted:
  // 'cancel' (button) or 'disposed' (unmount / another video picked; see disposedRef).
  const abortRef = useRef(null)
  // Runs whose page or file is gone. An AbortController keeps only its FIRST
  // abort reason, so Cancel followed by leaving would read as a plain cancel;
  // this records leave/newfile on its own and abandoned() reads it, not the reason.
  const disposedRef = useRef(new WeakSet())
  const disposeRun = useCallback(() => {
    if (!abortRef.current) return false
    disposedRef.current.add(abortRef.current)
    abortRef.current.abort('disposed')
    return true
  }, [])
  const refocusExtract = useRef(false)
  const extractBtnRef = useRef(null)
  useEffect(() => disposeRun, [disposeRun])
  // Leaving the tab stops the run silently; the file stays.
  useEffect(() => {
    if (visible || !disposeRun()) return
    abortRef.current = null
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Disposing a hidden tab's run also resets its controls.
    setExtracting(false)
    setProgress(0)
  }, [visible, disposeRun])
  // The Cancel button unmounts when the run ends, so hand focus back to Extract.
  useEffect(() => {
    if (extracting || !refocusExtract.current) return
    refocusExtract.current = false
    extractBtnRef.current?.focus()
  }, [extracting])

  const cancelExtract = () => {
    if (!abortRef.current) return
    refocusExtract.current = true
    abortRef.current.abort('cancel')
  }

  const onFiles = useCallback((files) => {
    const f = Array.from(files)[0]
    if (!f) return
    if (!f.type.startsWith('video/') && !/\.(mp4|webm|mov|avi)$/i.test(f.name)) {
      toast('Please choose a video file (MP4, WebM, MOV, AVI)', 'error')
      return
    }
    if (f.size > LARGE_FILE_BYTES) toast('Heads up: file is over 50 MB. Extraction may be slow', 'info')
    // A run in flight belongs to the old file: stop it before its source URL goes.
    if (disposeRun()) {
      abortRef.current = null
      setExtracting(false)
    }
    if (srcUrl) URL.revokeObjectURL(srcUrl)
    frames.forEach(fr => URL.revokeObjectURL(fr.url))
    setFile(f)
    setSrcUrl(URL.createObjectURL(f))
    setMeta(null)
    setUnreadable(false)
    setFrames([])
    setProgress(0)
    setRangeStart(0)
    setRangeEnd(null)
  }, [srcUrl, frames, toast, disposeRun, setFile, setFrames, setMeta, setRangeEnd, setRangeStart, setSrcUrl])

  const onLoadedMeta = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    setUnreadable(false)
    setMeta({ duration: v.duration, width: v.videoWidth, height: v.videoHeight })
  }, [setMeta])

  const clearFile = () => {
    if (disposeRun()) {
      abortRef.current = null
      setExtracting(false)
    }
    if (srcUrl) URL.revokeObjectURL(srcUrl)
    frames.forEach(fr => URL.revokeObjectURL(fr.url))
    setFile(null)
    setSrcUrl(null)
    setMeta(null)
    setFrames([])
  }

  const extract = useCallback(async () => {
    // abortRef is the real "already running" guard: `extracting` is stale for a
    // second click in the same tick.
    if (!srcUrl || !meta || extracting || abortRef.current) return
    const ac = new AbortController()
    const { signal } = ac
    abortRef.current = ac
    setExtracting(true)
    setProgress(0)
    // A second extraction replaces the first: revoke its thumbnails' blob: URLs
    // rather than leaving every earlier frame pinned for the life of the page.
    setFrames(prev => { prev.forEach(fr => URL.revokeObjectURL(fr.url)); return [] })

    const video = document.createElement('video')
    const out = []
    // Leaving the page or swapping the file means nobody can see this run any
    // more: no state, no toast, and the frames it made have no owner to revoke them.
    const abandoned = () => disposedRef.current.has(ac)
    const abandon = () => out.forEach(fr => URL.revokeObjectURL(fr.url))
    try {
      video.muted = true
      video.preload = 'auto'
      video.src = srcUrl
      try {
        await waitFor(signal, (ok, fail) => {
          video.onloadeddata = ok
          video.onerror = () => fail(new Error('Could not load video'))
        })
      } catch (err) {
        if (abandoned()) return
        if (signal.aborted) {
          setExtracting(false)
          toast('Extraction cancelled', 'info')
          return
        }
        toast(err.message, 'error')
        setExtracting(false)
        return
      }

      const outW = Math.max(1, Math.round(meta.width * scale))
      const outH = Math.max(1, Math.round(meta.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = outW
      canvas.height = outH
      const ctx = canvas.getContext('2d')

      const fmt = FRAME_FORMATS.find(f => f.id === format) || FRAME_FORMATS[0]
      const q = fmt.lossy ? quality / 100 : undefined

      const step = 1 / Math.max(0.1, Math.min(30, fps))
      const from = Math.max(0, Math.min(rangeStart || 0, meta.duration))
      const to = rangeEnd == null ? meta.duration : Math.max(from, Math.min(rangeEnd, meta.duration))
      const wanted = frameCountFor(from, to, fps) // the same count the estimate line shows
      const cap = Math.min(MAX_FRAMES, wanted)
      let t = from, idx = 0
      let unsupported = false
      let stopped = null

      try {
        while (t < to && idx < cap && !signal.aborted) {
          const at = t
          await waitFor(signal, ok => { video.onseeked = ok; video.currentTime = at }, 8000, 'Seek timed out')
          // JPEG has no alpha — fill white so transparent areas don't go black.
          if (fmt.id === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, outW, outH) }
          else ctx.clearRect(0, 0, outW, outH)
          ctx.drawImage(video, 0, 0, outW, outH)
          const blob = await canvasBlob(canvas, fmt.id, q, fmt.label)
          // toBlob can't be interrupted; drop its result if the run ended meanwhile.
          if (signal.aborted) break
          // null blob, or one of another type (a PNG under a .webp name) => this
          // browser can't encode the chosen format. Bail out of the batch with a
          // clear error rather than silently producing 0 frames or wrong files.
          if (!blobMatches(blob, fmt.id)) { unsupported = true; throw new Error(`${fmt.label} export not supported by this browser`) }
          out.push({
            blob, url: URL.createObjectURL(blob),
            name: `frame-${String(idx + 1).padStart(4, '0')}.${fmt.ext}`,
            time: t, size: blob.size,
          })
          idx++
          t += step
          setProgress(Math.round((idx / cap) * 100))
        }
      } catch (err) {
        stopped = err.message
      }

      if (abandoned()) { abandon(); return }

      revealNext.current = out.length > 0
      setFrames(out)
      setExtracting(false)
      setProgress(100)
      // ONE toast, chosen after the loop. The catch used to toast "Extracted N
      // frames (stopped: …)" and then this line toasted "Extracted N frames" in
      // the same tick — the second replaced the first before it painted, so a
      // run that stopped early reported itself as a clean success.
      if (signal.aborted) toast(out.length ? `Extraction cancelled. Kept ${out.length} ${out.length === 1 ? 'frame' : 'frames'}` : 'Extraction cancelled', 'info')
      else if (!out.length) toast(unsupported ? stopped : `Extraction failed: ${stopped || 'no frames in that range'}`, 'error')
      else if (stopped) toast(`Extracted ${out.length} frames (stopped: ${stopped})`, 'info')
      else if (wanted > MAX_FRAMES && idx >= MAX_FRAMES) toast(`Extracted ${out.length} frames, the most one run makes`, 'info')
      else toast(`Extracted ${out.length} frames`)
    } finally {
      releaseVideo(video)
      if (abortRef.current === ac) abortRef.current = null
    }
  }, [srcUrl, meta, fps, scale, format, quality, rangeStart, rangeEnd, extracting, toast, setFrames])

  const downloadAll = useCallback(async () => {
    if (!frames.length) return
    setZipping(true)
    try {
      const zip = new JSZip()
      frames.forEach(f => zip.file(f.name, f.blob))
      const content = await zip.generateAsync({ type: 'blob' })
      if (await gatedDownload(content, `frames-${(file?.name || 'video').replace(/\.[^.]+$/, '')}.zip`, 'download the extracted frames')) {
        toast(`Downloaded ZIP with ${frames.length} frames`)
      }
    } catch {
      toast('Failed to create ZIP file', 'error')
    }
    setZipping(false)
  }, [frames, file, toast, gatedDownload])

  const estFrom = meta ? Math.max(0, Math.min(rangeStart || 0, meta.duration)) : 0
  const estTo = meta ? (rangeEnd == null ? meta.duration : Math.max(estFrom, Math.min(rangeEnd, meta.duration))) : 0
  const est = meta ? frameCountFor(estFrom, estTo, fps) : 0
  const fmt = FRAME_FORMATS.find(f => f.id === format) || FRAME_FORMATS[0]

  return (
    <>
      {!srcUrl ? (
        <DropZone accept="video/*,.mp4,.webm,.mov,.avi" onFiles={onFiles}
          hint="Drop a video here or click to browse" sub="MP4, WebM, MOV, AVI. Output is a ZIP of image frames"
          lead="Pull still frames out of a video as a ZIP of images." formats={['MP4', 'WebM', 'MOV', 'AVI']} />
      ) : (
        <div className="fc-bench">
          <div className="fc-bench-main">
            <VideoSource
              srcUrl={srcUrl}
              videoRef={videoRef}
              onLoadedMetadata={onLoadedMeta}
              onError={() => setUnreadable(true)}
              onReplace={clearFile}
              after={unreadable && !meta && <p className="fc-note fc-note--warn" role="alert">{UNREADABLE_VIDEO_NOTE}</p>}
              facts={meta ? [
                ['File', file?.name],
                ['Size', formatBytes(file?.size)],
                ['Duration', formatTime(meta.duration)],
                ['Resolution', `${meta.width}×${meta.height}px`],
                ['Est. frames', est > MAX_FRAMES ? `${MAX_FRAMES} of ~${est.toLocaleString()}` : est.toLocaleString()],
              ] : [['File', file?.name], ['Size', formatBytes(file?.size)]]}
            />
          </div>

          {meta && (
            <div className="fc-side">
            <aside className="fc-inspector" aria-label="Extraction settings">
              <div className="fc-insp-sec">
                <div className="fc-pair">
                  <div>
                    <label className="fc-eyebrow" htmlFor="fc-fr-fps">Frames per second</label>
                    <input id="fc-fr-fps" className="fc-field fc-field--num" type="number" min="0.1" max="30" step="0.1" value={fps} disabled={extracting}
                      onChange={e => setFps(Math.max(0.1, Math.min(30, +e.target.value || 1)))} />
                  </div>
                  <div>
                    <label className="fc-eyebrow" htmlFor="fc-fr-scale">Scale</label>
                    <MenuSelect label="Scale" id="fc-fr-scale" className="fc-field" value={scale} onChange={nextValue => setScale(+nextValue)} disabled={extracting}>
                      <option value={1}>100% (Original)</option>
                      <option value={0.75}>75%</option>
                      <option value={0.5}>50%</option>
                      <option value={0.25}>25%</option>
                    </MenuSelect>
                  </div>
                </div>
              </div>
              <div className="fc-insp-sec">
                <label className="fc-eyebrow" htmlFor="fc-fr-format">Output format</label>
                <MenuSelect label="Output format" id="fc-fr-format" className="fc-field" value={format} onChange={nextValue => setFormat(nextValue)} disabled={extracting}>
                  {FRAME_FORMATS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                </MenuSelect>
                <span className="fc-eyebrow fc-eyebrow--sub">Quality</span>
                <SnapSlider
                  min={1} max={100} value={quality} defaultValue={QUALITY_DEFAULT}
                  snaps={QUALITY_SNAPS} unit="%"
                  onChange={setQuality}
                  disabled={extracting || !fmt.lossy}
                  ariaLabel="Frame quality"
                />
                {!fmt.lossy && <p className="fc-note">{fmt.label} is lossless, so quality doesn&apos;t apply</p>}
              </div>
              <div className="fc-insp-sec">
                <span className="fc-eyebrow">Range (seconds)</span>
                <div className="fc-range">
                  <input className="fc-field fc-field--num" type="number" min="0" max={meta.duration} step="0.1" value={rangeStart} disabled={extracting}
                    onChange={e => setRangeStart(Math.max(0, Math.min(meta.duration, +e.target.value || 0)))}
                    aria-label="Range start (seconds)" />
                  <span className="fc-range-arrow" aria-hidden="true">→</span>
                  <input className="fc-field fc-field--num" type="number" min="0" max={meta.duration} step="0.1"
                    value={rangeEnd == null ? +meta.duration.toFixed(1) : rangeEnd} disabled={extracting}
                    onChange={e => setRangeEnd(Math.max(0, Math.min(meta.duration, +e.target.value || 0)))}
                    aria-label="Range end (seconds)" />
                </div>
                <p className="fc-note">
                  {formatTime(Math.max(0, estTo - estFrom))} of {formatTime(meta.duration)} · ~{est.toLocaleString()} frames
                </p>
                {est > MAX_FRAMES && (
                  <p className="fc-note fc-note--warn">
                    Stops at {MAX_FRAMES} frames, at {formatTime(estFrom + MAX_FRAMES / fps)}. Lower the FPS or shorten the range to get the rest.
                  </p>
                )}
              </div>
            </aside>
            <div className="fc-actionbar fc-actions">
              <button type="button" ref={extractBtnRef} className={`fc-btn fc-btn--wide${frames.length && !extracting && window.matchMedia?.(REVEAL_QUERY).matches ? '' : ' fc-btn--primary'}`} onClick={extract} disabled={extracting}>
                {extracting ? `Extracting… ${progress}%` : 'Extract Frames'}
              </button>
              {extracting && (
                <div className="fc-job">
                  <div className="fc-progress" role="progressbar" aria-label="Frames extracted" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                    <div className="fc-progress-bar" style={{ '--fc-pct': `${progress}%` }} />
                  </div>
                  <button type="button" className="fc-btn fc-btn--quiet" onClick={cancelExtract}>Cancel</button>
                </div>
              )}
            </div>
            </div>
          )}
        </div>
      )}

      {frames.length > 0 && (
        <section className="fc-frames" aria-label="Extracted frames" ref={framesRef}>
          <div className="fc-frames-head">
            <h2 className="fc-eyebrow">Extracted frames ({frames.length.toLocaleString()})</h2>
            <button type="button" className="fc-btn fc-btn--primary" onClick={downloadAll} disabled={zipping}>
              {zipping ? 'Creating ZIP…' : <>Download all as ZIP<AccountHint /></>}
            </button>
          </div>
          <ul className="fc-grid">
            {frames.map(f => (
              <li key={f.name}>
                <button type="button" className="fc-card fc-card--btn" onClick={() => gatedDownload(f.blob, f.name, 'download this frame')} title={showHint ? `Download ${f.name} · Free account` : `Download ${f.name}`} aria-label={showHint ? `Download ${f.name}, needs a free account` : `Download ${f.name}`}>
                  <span className="fc-thumb"><img src={f.url} alt="" /></span>
                  <span className="fc-name">{f.name}</span>
                  <span className="fc-meta">{formatBytes(f.size)} · {formatFrameTime(f.time)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
