import { Fragment, useCallback, useEffect, useId, useRef, useState } from 'react'
import useExportGate from '../hooks/useExportGate'
import useMediaQuery from '../hooks/useMediaQuery'
import { ToolLayout, ToolButton, ToolPills, ToolSelect } from '../components/tool/ToolLayout'
import { useAppearance } from '../contexts/AppearanceContext'
import {
  BLENDER_PRESET,
  CAD_NORMALS,
  CAD_QUALITIES,
  CAD_SPLITS,
  INPUT_FORMATS,
  LARGE_MODEL_BYTES,
  MAX_MODEL_BYTES,
  OUTPUT_FORMATS,
  OUTPUT_GROUPS,
  REMOTE_ENGINES,
  UNITS,
  acceptAttribute,
  cadQuality,
  describeCadQuality,
  describeSignatureProblem,
  describeSizeLimit,
  formatBytes,
  inputLabels,
  listForProse,
  outputFormat,
  outputLabels,
  outputName,
  outputsInGroup,
  pickPrimary,
  signatureProblem,
  unitById,
  unsupportedFor,
} from '../utils/meshFormats'
import '../styles/pages/model-converter.css'
import AccountHint from '../components/tool/AccountHint'
import { sampleModelFile } from '../utils/sampleModel'
import { exportMade } from '../utils/productEvents'

// ── /create/3d-converter ────────────────────────────────────────────────────────
//
// View a 3D model and write it out in another format, entirely in this tab: a
// file is read with the File API, drawn with three.js and exported to a Blob.
// Nothing is uploaded. The network requests a model can cause are the pinned
// engines for CAD, Rhino and IFC files (REMOTE_ENGINES in meshFormats.js) and
// the meshopt encoder for a compressed GLB.
//
// THE ENGINE ARRIVES LATE, ON PURPOSE. three.js and every loader live in
// src/utils/meshEngine.js behind the ONE dynamic import below, so opening this
// route costs the page and its stylesheet and nothing else. It is fetched when
// a file is brought, or a little earlier when the pointer or focus reaches the
// drop area, which hides most of the wait behind the file picker.
// tests/unit/model-converter.test.js builds the app and fails if three.js
// reaches the entry chunk or this page's chunk.
//
// LAYOUT is the shared tool pattern (components/tool/ToolLayout.jsx): a sticky
// toolbar with the tool's name, the Beta tag and the way to open a file; under
// it the app file's tool grid (UIL4B App.dc.html, `[data-toolgrid]`) — the
// stage and a 336px panel beside it, the panel dropping under the stage below
// 900px. Mobbin references for the two halves:
//   Magnific's model view — canvas left, "Model information" (size, triangles,
//   vertices, meshes, materials, extent) and the download beside it:
//     https://mobbin.com/screens/e653b264-0fce-4f34-a1d9-79623c3f025b
//   Copilot's 3D result — the solid / wireframe switch as one small segmented
//   control centred under the model, and nothing else floating on the canvas:
//     https://mobbin.com/screens/81380eb5-13d0-48dc-8726-fc49e62d638f
//   Asana's and Fiverr's upload states — a glyph, one line, the accepted
//   formats and the size limit in small type, and a single button:
//     https://mobbin.com/screens/e7f3cfea-d013-4586-b7fc-6a8a992249c0
//     https://mobbin.com/screens/9feef30c-b0e1-4cde-ac17-6d149f641206

let enginePromise = null
let engineModule = null
function getEngine() {
  if (!enginePromise) {
    enginePromise = import('../utils/meshEngine')
      .then((m) => { engineModule = m; return m })
      .catch((err) => { enginePromise = null; throw err })
  }
  return enginePromise
}

// THE RAW DOWNLOAD. Only ever called after `requireExportAccount` resolves
// true: saving the file needs a free account (src/hooks/useExportGate.js);
// viewing and converting never do.
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

const fmt3 = (n) => {
  if (!Number.isFinite(n)) return '—'
  const abs = Math.abs(n)
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : abs >= 1 ? 2 : 3
  // Number() drops the trailing zeros toFixed() pads with: 2.50 -> 2.5.
  return String(Number(n.toFixed(digits)))
}

const count = (n, one, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`

/** The text alternative for the canvas: what a sighted visitor learns from the panel. */
function describeModel(model, unitId) {
  const { stats, name, format } = model
  const unit = unitById(unitId)?.short || 'file units'
  const shape = stats.points > 0 && stats.triangles === 0
    ? count(stats.points, 'point')
    : `${count(stats.triangles, 'triangle')} in ${count(stats.meshes, 'mesh', 'meshes')}`
  return `${name}, ${format.label}: ${shape}, ${fmt3(stats.size[0])} by ${fmt3(stats.size[1])} by ${fmt3(stats.size[2])} ${unit}.`
}

// The loading line names the engine doing the work, since the CAD, Rhino and
// IFC readers each fetch their own and take their own time.
const ENGINE_NAME = { cad: 'the CAD engine', rhino: 'the Rhino engine', ifc: 'the IFC engine' }
const PARSE_LABEL = {
  cad: 'Meshing the CAD surfaces',
  rhino: 'Meshing the Rhino geometry',
  ifc: 'Meshing the building elements',
}
function stageLabel(busy) {
  if (busy.stage === 'engine') return `Fetching ${ENGINE_NAME[busy.engine] || 'the engine'}`
  if (busy.stage === 'reading') return 'Reading the file'
  if (busy.stage === 'parsing') return PARSE_LABEL[busy.engine] || 'Building the model'
  return 'Loading the viewer'
}

// Readers that run in a worker can be stopped at any stage; the rest only
// before they start parsing on the page's own thread.
const WORKER_ENGINES = new Set(['cad', 'ifc'])

const labelsFor = (engine) => listForProse(INPUT_FORMATS.filter((f) => f.engine === engine).map((f) => f.label))

const UNIT_OPTIONS = [{ value: '', label: 'File units' }, ...UNITS.map((u) => ({ value: u.id, label: u.label }))]
const WRITE_UNIT_OPTIONS = UNITS.map((u) => ({ value: u.id, label: u.label }))
const UP_OPTIONS = [{ value: 'y', label: 'Y up' }, { value: 'z', label: 'Z up' }]
const QUALITY_OPTIONS = CAD_QUALITIES.map((q) => ({ value: q.id, label: q.label }))
const NORMAL_OPTIONS = CAD_NORMALS.map((n) => ({ value: n.id, label: n.label }))
const SPLIT_OPTIONS = CAD_SPLITS.map((s) => ({ value: s.id, label: s.label }))

// Bare-number outputs are written in millimetres for printing and in metres
// for 3D apps, until another unit is picked.
const DEFAULT_WRITE_UNITS = Object.freeze({ print: 'mm', apps: 'm', web: 'm' })

const hasSkeleton = (root) => {
  let found = false
  root.traverse((o) => { if (o.isSkinnedMesh || o.isBone) found = true })
  return found
}

// ── Glyphs: one stroke, the nav's weight ─────────────────────────────────────
const Svg = ({ children }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
)
const CubeGlyph = () => <Svg><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" /><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" /></Svg>
const WireGlyph = () => <Svg><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" /><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5M4 7.5l8 13.5M20 7.5l-8 13.5" /></Svg>
const FitGlyph = () => <Svg><path d="M4 9V5a1 1 0 011-1h4M15 4h4a1 1 0 011 1v4M20 15v4a1 1 0 01-1 1h-4M9 20H5a1 1 0 01-1-1v-4" /></Svg>
const TurnGlyph = () => <Svg><path d="M20 12a8 8 0 1 1-2.35-5.65" /><path d="M20 4v4.5h-4.5" /></Svg>

// ── The page ─────────────────────────────────────────────────────────────────
export default function ModelConverter({ toast }) {
  const requireExportAccount = useExportGate()
  const { reducedMotion } = useAppearance() || {}
  // A touch screen has no right button or arrow keys, so it is told the gestures it has.
  const touch = useMediaQuery('(pointer: coarse)')
  // On a phone the panel's actions live in the dock at the foot of the screen.
  const phone = useMediaQuery('(max-width: 767px)')
  const uid = useId()
  const hintId = `${uid}-hint`
  const summaryId = `${uid}-summary`

  const frameRef = useRef(null)
  const canvasRef = useRef(null)
  const inputRef = useRef(null)
  const viewerRef = useRef(null)
  const abortRef = useRef(null)
  // Bumped whenever the model on screen is replaced or changed (a new file, a
  // new up axis or unit). A conversion that finishes after that belongs to the
  // old model, so it is dropped rather than shown as a download beside it.
  const modelGenRef = useRef(0)
  // The drop the model on screen came from, so a CAD setting can re-read it.
  const dropRef = useRef(null)
  const convertRef = useRef(null)
  const downloadRef = useRef(null)
  const focusDownloadRef = useRef(false)

  // busy: null | { stage, name, loaded?, total?, engine }
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)
  const [model, setModel] = useState(null) // { name, bytes, format, stats, warnings }
  const [over, setOver] = useState(false)
  const [wire, setWire] = useState(false)
  const [spin, setSpin] = useState(false)
  const [outId, setOutId] = useState(BLENDER_PRESET.output)
  const [output, setOutput] = useState(null) // { blob, name, bytes, format }
  const [converting, setConverting] = useState(false)
  const [announce, setAnnounce] = useState('')
  // The model's length unit ('' = bare numbers) and up axis. Each is read from
  // the file on load and can be corrected here.
  const [srcUnit, setSrcUnit] = useState('')
  const [up, setUp] = useState('y')
  // How CAD surfaces become triangles. Kept across files.
  const [cad, setCad] = useState(() => ({ quality: BLENDER_PRESET.quality, normals: BLENDER_PRESET.normals, split: BLENDER_PRESET.split }))
  // The unit each output group writes bare-number formats in.
  const [writeUnits, setWriteUnits] = useState(DEFAULT_WRITE_UNITS)

  // One renderer per mount; the WebGL context goes back on unmount.
  useEffect(() => () => {
    abortRef.current?.abort()
    viewerRef.current?.dispose()
    viewerRef.current = null
  }, [])

  // Reduced motion wins over the turntable, in whichever spelling the visitor
  // set it (Settings or the OS — AppearanceContext resolves both).
  useEffect(() => {
    viewerRef.current?.setAutoRotate(spin && !reducedMotion)
    viewerRef.current?.setReducedMotion(!!reducedMotion)
  }, [spin, reducedMotion])

  const prefetch = useCallback(() => { getEngine().catch(() => {}) }, [])

  // Read a drop and put it on screen. `keep` carries the up axis and unit the
  // visitor set when the same file is read again with other CAD settings.
  const load = useCallback(async (drop, { cadOptions, keep = null } = {}) => {
    const { primary, format } = drop
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    modelGenRef.current++
    setError(null)
    setOutput(null)
    setAnnounce('')
    setBusy({ stage: 'viewer', name: primary.name, engine: format.engine })
    let engine
    try {
      engine = await getEngine()
      if (controller.signal.aborted) return
      if (!viewerRef.current && canvasRef.current && frameRef.current) {
        viewerRef.current = engine.createViewer(canvasRef.current, frameRef.current)
        viewerRef.current.setAutoRotate(spin && !reducedMotion)
        viewerRef.current.setReducedMotion(!!reducedMotion)
      }
      const loaded = await engine.loadModel(drop, {
        signal: controller.signal,
        onStage: (s) => setBusy((prev) => (prev ? { ...prev, ...s } : prev)),
        cad: cadOptions,
        up: keep?.up,
        // KTX2 textures are decoded for this renderer's GPU.
        renderer: viewerRef.current?.renderer,
      })
      const { object, warnings, revoke } = loaded
      if (controller.signal.aborted) { engine.disposeObject(object); revoke(); return }
      const stats = viewerRef.current.setModel(object, revoke)
      viewerRef.current.setWireframe(wire)
      if (primary.size > LARGE_MODEL_BYTES) warnings.unshift(`At ${formatBytes(primary.size)} this is a large file; orbiting may be slow on a phone.`)
      if (drop.ignored?.length) warnings.push(`${count(drop.ignored.length, 'other file')} in the same drop ${drop.ignored.length === 1 ? 'was' : 'were'} not opened: ${drop.ignored.map((f) => f.name).slice(0, 3).join(', ')}${drop.ignored.length > 3 ? ', …' : ''}.`)
      const next = { name: primary.name, bytes: primary.size, format, stats, warnings }
      const unit = keep ? keep.unit : (loaded.unit || '')
      dropRef.current = drop
      setModel(next)
      setSrcUnit(unit)
      setUp(loaded.up || format.up)
      // A point cloud cannot be written as STL or 3MF; move off a choice the
      // panel is about to disable rather than leave it selected and dead.
      if (stats.points > 0 && stats.triangles === 0 && !outputFormat(outId)?.points) setOutId('glb')
      setAnnounce(`Loaded ${describeModel(next, unit)}`)
    } catch (err) {
      if (err?.name === 'AbortError' || controller.signal.aborted) return
      const describe = engine?.describeLoadError || engineModule?.describeLoadError
      const message = describe
        ? describe(err, format, primary.name)
        : 'The viewer could not be downloaded. Check the connection and choose the file again.'
      setError(message || `${primary.name} could not be read.`)
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setBusy(null)
      }
    }
  }, [spin, reducedMotion, wire, outId])

  const onFiles = useCallback(async (fileList) => {
    const files = Array.from(fileList || [])
    if (!files.length) return
    // Loading, errors and the model all draw on the stage. On one column the
    // stage can be scrolled away above the panel, so bring it back first.
    const r = frameRef.current?.getBoundingClientRect()
    if (r && (r.bottom < 200 || r.top > window.innerHeight - 120)) {
      frameRef.current.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' })
    }
    const drop = pickPrimary(files)
    if (!drop) {
      // A format with no reader here gets the way to one that has.
      const known = files.map((f) => ({ file: f, row: unsupportedFor(f.name) })).find((x) => x.row)
      if (known) {
        setError(`${known.file.name} can't be opened here: ${known.row.why}. ${known.row.route}`)
        return
      }
      const shown = files.length === 1 ? files[0].name : `None of those ${files.length} files`
      setError(`${shown} ${files.length === 1 ? 'is not' : 'is'} a format this viewer reads. It opens ${listForProse(inputLabels())}.`)
      return
    }
    const { primary, format } = drop
    if (primary.size > MAX_MODEL_BYTES) {
      setError(`${primary.name} is ${formatBytes(primary.size)}. The limit is ${describeSizeLimit()}: the whole file is parsed in this tab's memory, and past that a phone or a small laptop runs out of it.`)
      return
    }

    // A file that is plainly not what its extension says is refused HERE, from
    // its first megabyte and the small meshFormats module — before the 808 kB
    // three.js engine is fetched. meshEngine.loadModel still runs the same
    // check on the whole read.
    let head = null
    try {
      head = new Uint8Array(await primary.slice(0, 1 << 20).arrayBuffer())
    } catch { /* unreadable here; loadModel reports it */ }
    const problem = head && signatureProblem(format.id, head, primary.size)
    if (problem) {
      setError(describeSignatureProblem(primary.name, format, problem))
      return
    }
    await load(drop, { cadOptions: cad })
  }, [load, cad, reducedMotion])

  // A CAD setting re-reads the open CAD file. The tessellation is cached per
  // quality in meshEngine, so normals and the split never re-run the kernel.
  const changeCad = useCallback((patch) => {
    const nextCad = { ...cad, ...patch }
    setCad(nextCad)
    const drop = dropRef.current
    if (drop && model?.format.engine === 'cad' && !busy) {
      load(drop, { cadOptions: nextCad, keep: { up, unit: srcUnit } })
    }
  }, [cad, model, busy, load, up, srcUnit])

  // The up axis is corrected on the model in place, then re-framed. A rigged
  // model is read again instead: its bind poses would need rebuilding.
  const changeUp = useCallback(async (next) => {
    const v = viewerRef.current
    if (!v?.model || next === up || busy) return
    if (hasSkeleton(v.model)) {
      if (dropRef.current) load(dropRef.current, { cadOptions: cad, keep: { up: next, unit: srcUnit } })
      return
    }
    const engine = await getEngine()
    engine.reorient(v.model, next, up)
    const stats = v.refresh()
    modelGenRef.current++
    setUp(next)
    setOutput(null)
    setModel((m) => (m ? { ...m, stats } : m))
    setAnnounce(`The model is now read as ${next === 'z' ? 'Z' : 'Y'} up.`)
  }, [up, busy, load, cad, srcUnit])

  const changeUnit = useCallback((next) => {
    modelGenRef.current++
    setSrcUnit(next)
    setOutput(null)
  }, [])

  const setWriteUnit = useCallback((group, unit) => {
    setWriteUnits((w) => ({ ...w, [group]: unit }))
    setOutput(null)
  }, [])

  const blenderOn = outId === BLENDER_PRESET.output
    && cad.quality === BLENDER_PRESET.quality && cad.normals === BLENDER_PRESET.normals && cad.split === BLENDER_PRESET.split
  const applyBlender = useCallback(() => {
    setOutId(BLENDER_PRESET.output)
    setOutput(null)
    const cadDiffers = cad.quality !== BLENDER_PRESET.quality || cad.normals !== BLENDER_PRESET.normals || cad.split !== BLENDER_PRESET.split
    if (cadDiffers) changeCad({ quality: BLENDER_PRESET.quality, normals: BLENDER_PRESET.normals, split: BLENDER_PRESET.split })
    setAnnounce('Set for Blender: GLB, smooth normals, one object per part.')
  }, [cad, changeCad])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setBusy(null)
    setAnnounce('Loading cancelled.')
  }, [])

  const choose = useCallback(() => inputRef.current?.click(), [])

  const toggleWire = useCallback((on) => {
    setWire(on)
    viewerRef.current?.setWireframe(on)
  }, [])

  const convert = useCallback(async () => {
    const format = outputFormat(outId)
    const viewer = viewerRef.current
    if (!format || !viewer?.model || converting || !model) return
    const gen = modelGenRef.current
    // Whoever pressed Convert from the keyboard lands on Download when the
    // file is ready, rather than on the page body.
    focusDownloadRef.current = document.activeElement === convertRef.current
    setConverting(true)
    setOutput(null)
    try {
      const engine = await getEngine()
      const blob = await engine.exportModel(viewer.model, format, {
        sourceUnit: srcUnit || null,
        unit: format.unit === 'choose' ? writeUnits[format.group] : null,
      })
      if (gen !== modelGenRef.current) return
      const out = { blob, format, bytes: blob.size, name: outputName(model.name, format) }
      setOutput(out)
      setAnnounce(`${out.name} is ready, ${formatBytes(out.bytes)}.`)
    } catch (err) {
      if (gen !== modelGenRef.current) return
      const msg = `Could not write ${format.label}: ${err?.message || err}.`
      setAnnounce(msg)
      toast?.(msg, 'error')
    } finally {
      setConverting(false)
    }
  }, [outId, converting, model, toast, srcUnit, writeUnits])

  useEffect(() => {
    if (!output || !focusDownloadRef.current) return
    focusDownloadRef.current = false
    downloadRef.current?.focus()
  }, [output])

  const download = useCallback(async () => {
    if (!output) return
    if (!(await requireExportAccount('download the converted model'))) return
    triggerDownload(output.blob, output.name)
    exportMade(output.name)
  }, [output, requireExportAccount])

  // Keyboard orbit on the focused canvas. OrbitControls pans from the keyboard
  // only when told which element to listen on, and not at all otherwise; these
  // keys rotate and zoom, which is what a visitor without a pointer needs to
  // inspect a model at all.
  const onCanvasKey = useCallback((e) => {
    const v = viewerRef.current
    if (!v?.model) return
    const step = e.shiftKey ? Math.PI / 6 : Math.PI / 24
    const actions = {
      ArrowLeft: () => v.orbit(step, 0),
      ArrowRight: () => v.orbit(-step, 0),
      ArrowUp: () => v.orbit(0, step),
      ArrowDown: () => v.orbit(0, -step),
      '+': () => v.zoom(0.85),
      '=': () => v.zoom(0.85),
      '-': () => v.zoom(1 / 0.85),
      _: () => v.zoom(1 / 0.85),
      f: () => v.fit(),
      F: () => v.fit(),
      0: () => v.fit(),
    }
    const act = actions[e.key]
    if (!act || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    act()
  }, [])

  // Drag onto the stage in any state: a new file replaces the old one.
  const onDragOver = (e) => { e.preventDefault(); if (!over) setOver(true) }
  const onDragLeave = (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false) }
  const onDrop = (e) => {
    e.preventDefault()
    setOver(false)
    if (e.dataTransfer?.files?.length) onFiles(e.dataTransfer.files)
  }

  const stats = model?.stats
  const outFormat = outputFormat(outId)
  const pointCloud = !!stats && stats.points > 0 && stats.triangles === 0
  const ready = !!model && !busy
  const canConvert = ready && !!outFormat && (!pointCloud || outFormat.points)
  const unit = unitById(srcUnit)?.short || 'file units'
  const isCad = model?.format?.engine === 'cad'
  const state = busy ? 'busy' : model ? 'ready' : error ? 'error' : 'idle'
  const cancellable = busy && (busy.stage !== 'parsing' || WORKER_ENGINES.has(busy.engine))
  const pct = busy?.total ? Math.min(100, Math.round((busy.loaded / busy.total) * 100)) : null
  const writeUnit = outFormat?.unit === 'choose' ? writeUnits[outFormat.group] : null

  const openLabel = model ? 'Open another file' : 'Open a file'

  // Convert and Download. In the panel on a wide screen; the phone's dock holds
  // them instead, so the action is at the thumb and not three screens down. With
  // no file yet there is no dock: the empty state's "Choose a file" is the one
  // action, and the toolbar still holds Open.
  const actions = (
    <div className="v3d-actions">
      {/* The panel's format list is screens below the stage on a phone, so the
          dock carries the same choice beside the button. */}
      {phone && (
        <ToolSelect
          className="v3d-dockformat"
          label="Format"
          ariaLabel="Output format"
          value={outId}
          options={OUTPUT_FORMATS.map((f) => ({ value: f.id, label: f.id === 'glb-meshopt' ? 'Compressed GLB' : f.label.split(/,\s*/)[0], disabled: pointCloud && !f.points }))}
          disabled={!!busy || converting}
          onChange={(id) => { setOutId(id); setOutput(null) }}
        />
      )}
      {/* aria-disabled while writing, not disabled: a disabled button
          drops keyboard focus to the page body. convert() ignores
          presses while a write is running. */}
      {/* On a phone, Download takes this place once the file is written: the
          row has no room for both, and a new format brings Convert back. */}
      {!(phone && output) && <button
        ref={convertRef}
        type="button"
        className="v3d-btn v3d-btn--primary"
        disabled={!canConvert}
        aria-disabled={converting || undefined}
        aria-busy={converting || undefined}
        onClick={convert}
        data-testid="v3d-convert"
      >
        {phone
          ? (converting ? 'Writing…' : 'Convert')
          : (converting ? `Writing ${outFormat?.label}…` : `Convert to ${outFormat?.label}`)}
      </button>}
      {output && (
        <button ref={downloadRef} type="button" className={`v3d-btn${phone ? ' v3d-btn--primary' : ''}`} onClick={download} data-testid="v3d-download">
          Download<AccountHint />
        </button>
      )}
    </div>
  )

  return (
    <ToolLayout
      className="v3d"
      data-state={state}
      title="3D Model Converter"
      titleId="v3d-title"
      primary={phone && model ? actions : null}
      items={[
        // The word and only the word: beta is a limit, not an action.
        { id: 'beta', menu: false, render: () => <span className="v3d-beta">Beta</span> },
        {
          // The settings a Blender import wants, in one press. Pressed while
          // every one of them is still in force.
          id: 'blender',
          align: 'end',
          render: () => (
            <ToolButton
              icon={blenderOn ? 'check-circle' : 'sliders-horizontal'}
              className="v3d-preset"
              aria-pressed={blenderOn}
              data-tip="Sets GLB, smooth normals and one object per part, for Blender"
              onClick={applyBlender}
              disabled={!!busy}
            >
              For Blender
            </ToolButton>
          ),
          menu: { label: 'For Blender', icon: blenderOn ? 'check-circle' : 'sliders-horizontal', pressed: blenderOn, onSelect: applyBlender, disabled: !!busy },
        },
        {
          id: `open-${model ? 'another' : 'first'}`,
          align: 'end',
          priority: 1,
          render: () => (
            <ToolButton icon="upload-simple" collapse onClick={choose} disabled={!!busy}>{openLabel}</ToolButton>
          ),
          menu: { label: openLabel, icon: 'upload-simple', onSelect: choose, disabled: !!busy },
        },
      ]}
    >
      <div className="v3d-grid">
        <section className="v3d-stage" aria-label="Model view">
          <div
            ref={frameRef}
            className={`v3d-frame${over ? ' is-over' : ''}`}
            // Only a loaded model takes the wheel and the swipe. Marked while
            // empty, the frame's overscroll containment keeps them from the page.
            data-lenis-prevent={model ? '' : undefined}
            onPointerEnter={prefetch}
            onFocus={prefetch}
            onDragEnter={prefetch}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
          >
            <canvas
              ref={canvasRef}
              className="v3d-canvas"
              tabIndex={ready ? 0 : -1}
              role="img"
              aria-roledescription="3D view"
              aria-label={model ? `3D view of ${model.name}` : 'Empty 3D view'}
              aria-describedby={model ? `${summaryId} ${hintId}` : undefined}
              aria-hidden={model ? undefined : 'true'}
              onKeyDown={onCanvasKey}
              data-testid="v3d-canvas"
            />

            {!model && !busy && !error && (
              <div className="v3d-overlay v3d-empty" onClick={choose}>
                <span className="v3d-empty-glyph"><CubeGlyph /></span>
                <p className="v3d-empty-line">Drop a model here, or choose a file</p>
                <p className="v3d-empty-formats">
                  Up to {describeSizeLimit()}. Drop a .gltf with its .bin, or an .obj with its .mtl, together.
                </p>
                {/* The format list is behind a row of its own; a press on it must not open the file chooser. */}
                <details className="v3d-formats" onClick={(e) => e.stopPropagation()}>
                  <summary>Supported formats</summary>
                  <p className="v3d-formats-list">{inputLabels().join(' · ')}</p>
                </details>
                <button type="button" className="v3d-btn" onClick={(e) => { e.stopPropagation(); choose() }}>
                  Choose a file
                </button>
                <button type="button" className="v3d-btn v3d-btn--sample" onClick={(e) => { e.stopPropagation(); onFiles([sampleModelFile()]) }}>
                  Try a sample
                </button>
              </div>
            )}

            {busy && (
              <div className="v3d-overlay v3d-busy" data-testid="v3d-busy">
                <p className="v3d-busy-name">{busy.name}</p>
                <p className="v3d-busy-stage" data-testid="v3d-stage">
                  {stageLabel(busy)}
                  {busy.loaded != null && (busy.stage === 'reading' || busy.stage === 'engine') && (
                    <span className="v3d-busy-bytes">
                      {' '}{formatBytes(busy.loaded)}{busy.total ? ` of ${formatBytes(busy.total)}` : ''}
                    </span>
                  )}
                </p>
                {pct != null && (busy.stage === 'reading' || busy.stage === 'engine') && (
                  <div
                    className="v3d-meter"
                    role="progressbar"
                    aria-label={stageLabel(busy)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                  >
                    <span className="v3d-meter-fill" style={{ '--v3d-pct': `${pct}%` }} />
                  </div>
                )}
                {cancellable && (
                  <button type="button" className="v3d-btn" onClick={cancel}>Cancel</button>
                )}
              </div>
            )}

            {error && !busy && !model && (
              <div className="v3d-overlay v3d-error" role="alert" data-testid="v3d-error">
                <p className="v3d-error-text">{error}</p>
                <button type="button" className="v3d-btn" onClick={choose}>Choose another file</button>
              </div>
            )}

            {error && !busy && model && (
              <div className="v3d-banner" role="alert" data-testid="v3d-error">
                <p className="v3d-error-text">{error} The model below is still the previous one.</p>
                <button type="button" className="v3d-btn v3d-btn--quiet" onClick={() => setError(null)}>Dismiss</button>
              </div>
            )}

            {ready && (
              <div className="v3d-tools" role="toolbar" aria-label="View">
                <div className="v3d-seg" role="group" aria-label="Shading">
                  <button type="button" aria-pressed={!wire} onClick={() => toggleWire(false)}><CubeGlyph /><span>Solid</span></button>
                  <button type="button" aria-pressed={wire} onClick={() => toggleWire(true)}><WireGlyph /><span>Wireframe</span></button>
                </div>
                <button type="button" className="v3d-tool" onClick={() => viewerRef.current?.fit()}><FitGlyph /><span>Fit</span></button>
                <button
                  type="button"
                  className="v3d-tool"
                  aria-pressed={spin && !reducedMotion}
                  disabled={!!reducedMotion}
                  title={reducedMotion ? 'Off while reduced motion is on' : undefined}
                  onClick={() => setSpin((s) => !s)}
                >
                  <TurnGlyph /><span>Turntable</span>
                </button>
              </div>
            )}

            <input
              ref={inputRef}
              className="v3d-file"
              type="file"
              accept={acceptAttribute()}
              multiple
              tabIndex={-1}
              aria-hidden="true"
              data-testid="v3d-input"
              onChange={(e) => { if (e.target.files?.length) onFiles(e.target.files); e.target.value = '' }}
            />
          </div>
          <p className="v3d-hint" id={hintId}>
            {touch
              ? 'Drag sideways to turn the model, pinch to zoom. Swipe up or down to scroll the page.'
              : 'Drag to orbit, scroll or pinch to zoom, right-drag to pan. With the view focused: arrow keys orbit, + and − zoom, F fits.'}
          </p>
        </section>

        <aside className="v3d-panel" aria-label="Model and conversion">
          <div className="v3d-sect v3d-sect--model">
            <h2 className="v3d-label">Model</h2>
            {model && stats ? (
              <>
                <p className="sr-only" id={summaryId}>{describeModel(model, srcUnit)}</p>
                <dl className="v3d-facts" data-testid="v3d-facts">
                  <dt>File</dt><dd data-fact="file" title={model.name}>{model.name}</dd>
                  <dt>Format</dt><dd data-fact="format">{model.format.label}</dd>
                  <dt>Size</dt><dd data-fact="bytes">{formatBytes(model.bytes)}</dd>
                  {pointCloud ? (
                    <><dt>Points</dt><dd data-fact="points">{stats.points.toLocaleString('en')}</dd></>
                  ) : (
                    <><dt>Triangles</dt><dd data-fact="triangles">{stats.triangles.toLocaleString('en')}</dd></>
                  )}
                  <dt>Vertices</dt><dd data-fact="vertices">{stats.vertices.toLocaleString('en')}</dd>
                  <dt>Meshes</dt><dd data-fact="meshes">{stats.meshes.toLocaleString('en')}</dd>
                  <dt>Materials</dt><dd data-fact="materials">{stats.materials.toLocaleString('en')}</dd>
                  <dt>Extent</dt>
                  <dd data-fact="extent">{fmt3(stats.size[0])} × {fmt3(stats.size[1])} × {fmt3(stats.size[2])} <span className="v3d-unit">{unit}</span></dd>
                  {stats.gridStep != null && (
                    <><dt>Grid</dt><dd data-fact="grid">{fmt3(stats.gridStep)} <span className="v3d-unit">{unit} a square</span></dd></>
                  )}
                </dl>
                {model.warnings.length > 0 && (
                  <ul className="v3d-notes" data-testid="v3d-notes">
                    {model.warnings.map((w) => <li key={w}>{w}</li>)}
                  </ul>
                )}
                {/* What the numbers mean and which way is up: read from the
                    file where it says, and set here where it does not. */}
                <div className="v3d-opts">
                  <ToolSelect
                    className="v3d-select"
                    label="Units"
                    ariaLabel="Model units"
                    value={srcUnit}
                    options={UNIT_OPTIONS}
                    onChange={changeUnit}
                    disabled={!ready}
                  />
                  <div className="v3d-opt">
                    <span className="v3d-opt-k" id={`${uid}-up`}>Up axis</span>
                    <ToolPills options={UP_OPTIONS} value={up} onChange={changeUp} labelledBy={`${uid}-up`} disabledValues={ready ? undefined : ['y', 'z']} />
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="v3d-limit" data-fact="limit">Up to {describeSizeLimit()}</p>
                {/* The spec sheet is for the few who ask; the choice below comes first. */}
                <details className="v3d-specs">
                  <summary>Format details</summary>
                  <dl className="v3d-facts v3d-facts--idle">
                    <dt>Opens</dt><dd data-fact="reads">{inputLabels().join(', ')}</dd>
                    <dt>Writes</dt><dd data-fact="writes">{outputLabels().join(', ')}</dd>
                    {Object.entries(REMOTE_ENGINES).map(([id, e]) => (
                      <Fragment key={id}>
                        <dt>{labelsFor(id)}</dt>
                        <dd data-fact={`engine-${id}`}>The first one fetches {e.label}, {formatBytes(e.bytes)}, from cdn.jsdelivr.net</dd>
                      </Fragment>
                    ))}
                  </dl>
                </details>
              </>
            )}
          </div>

          {isCad && (
            <div className="v3d-sect v3d-sect--cad" role="group" aria-labelledby={`${uid}-cad`}>
              <h2 className="v3d-label" id={`${uid}-cad`}>CAD import</h2>
              <div className="v3d-opt">
                <span className="v3d-opt-k" id={`${uid}-q`}>Quality</span>
                <ToolPills options={QUALITY_OPTIONS} value={cad.quality} onChange={(q) => changeCad({ quality: q })} labelledBy={`${uid}-q`} disabledValues={ready ? undefined : QUALITY_OPTIONS.map((o) => o.value)} />
                <p className="v3d-opt-note">Facets {describeCadQuality(cadQuality(cad.quality))}.</p>
              </div>
              <div className="v3d-opt">
                <span className="v3d-opt-k" id={`${uid}-n`}>Normals</span>
                <ToolPills options={NORMAL_OPTIONS} value={cad.normals} onChange={(n) => changeCad({ normals: n })} labelledBy={`${uid}-n`} disabledValues={ready ? undefined : NORMAL_OPTIONS.map((o) => o.value)} />
              </div>
              <div className="v3d-opt">
                <span className="v3d-opt-k" id={`${uid}-s`}>Objects</span>
                <ToolPills options={SPLIT_OPTIONS} value={cad.split} onChange={(s) => changeCad({ split: s })} labelledBy={`${uid}-s`} disabledValues={ready ? undefined : SPLIT_OPTIONS.map((o) => o.value)} />
              </div>
            </div>
          )}

          <div className="v3d-sect v3d-sect--out">
            <h2 className="v3d-label" id={`${uid}-out`}>Convert to</h2>
            {/* The formats in their groups, and what the chosen one keeps
                written ONCE underneath rather than a note per choice, so
                Convert stays in view at 1440 x 900. One set of native radios
                across the groups: arrow keys move through all of them. */}
            <div className="v3d-outs" role="radiogroup" aria-labelledby={`${uid}-out`} aria-describedby={`${uid}-keeps`}>
              {OUTPUT_GROUPS.map((g) => (
                <div key={g.id} className="v3d-outgroup">
                  <p className="v3d-outgroup-k" aria-hidden="true">{g.label}</p>
                  <div className="v3d-outgrid">
                    {outputsInGroup(g.id).map((f) => {
                      const blocked = pointCloud && !f.points
                      return (
                        <label key={f.id} className={`v3d-out${outId === f.id ? ' is-on' : ''}${blocked ? ' is-off' : ''}`}>
                          {/* The native radio covers the whole choice, so the
                              control itself is the size of the tile (44px tall
                              on a coarse pointer). The dot is its picture. */}
                          <input
                            type="radio"
                            name={`${uid}-out`}
                            value={f.id}
                            checked={outId === f.id}
                            disabled={blocked}
                            aria-label={`${f.label} (${g.label})`}
                            onChange={() => { setOutId(f.id); setOutput(null) }}
                          />
                          <span className="v3d-out-dot" aria-hidden="true" />
                          {/* "GLB, compressed" sets its qualifier under the
                              name, so a third of the panel still holds it. */}
                          <span className="v3d-out-l">
                            {f.id === 'glb-meshopt' ? 'Compressed GLB' : f.label.split(/,\s*/)[0]}
                            {f.label.includes(',') && f.id !== 'glb-meshopt' && <span className="v3d-out-sub">{f.label.split(/,\s*/)[1]}</span>}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
            <p className="v3d-keeps" id={`${uid}-keeps`} data-testid="v3d-keeps">
              {outFormat?.keeps}.
              {pointCloud && ` ${listForProse(OUTPUT_FORMATS.filter((f) => !f.points).map((f) => f.label))} need triangles, and this model is a point cloud.`}
              {model && !srcUnit && ' This model has no unit set, so its numbers are written as they are. Set its units above to convert them.'}
            </p>
            {writeUnit && (
              <ToolSelect
                className="v3d-select"
                label="Write in"
                ariaLabel={`Units for the ${outFormat.label} file`}
                value={writeUnit}
                options={WRITE_UNIT_OPTIONS}
                onChange={(u) => setWriteUnit(outFormat.group, u)}
              />
            )}
            {!phone && actions}
            {!model && !phone && <p className="v3d-idle-note">Open a model to convert it.</p>}
            {output && (
              <p className="v3d-result" data-testid="v3d-result">
                <span className="v3d-result-name">{output.name}</span>
                <span className="v3d-result-size">{formatBytes(output.bytes)}</span>
              </p>
            )}
          </div>
        </aside>
      </div>

      <p className="sr-only" role="status" aria-live="polite">{announce}</p>
    </ToolLayout>
  )
}
