import { useEffect, useMemo, useRef, useState } from 'react'
import KitPageSheet from '../components/export/KitPageSheet'
import { exportProjectName } from '../utils/projectFileName'
import ExportMenu from '../components/tool/ExportMenu'
import SaveToProjectDialog from '../components/tool/SaveToProjectDialog'
import { useGatedDownload } from '../components/converter/shared'
import { useLoginPrompt } from '../contexts/LoginPromptContext'
import ToolFrame, { FrameButton, FrameMenu, FramePanel, FrameSpace, FrameStrip, FrameWork } from '../components/tool/ToolFrame'
import TintLevels from '../components/tint/TintLevels'
import TintStepSheet from '../components/tint/TintStepSheet'
import TintControls from '../components/tint/TintControls'
import TintPicker from '../components/tint/TintPicker'
import TintPreviewPane from '../components/tint/TintPreviewPane'
import TintScale from '../components/tint/TintScale'
import TintStrips from '../components/tint/TintStrips'
import useToastPlace from '../components/tint/useToastPlace'
import useTintLayout from '../components/tint/useTintLayout'
import useLargeText from '../hooks/useLargeText'
import { hexToOklchRaw, oklchToHex } from '../components/tool/oklch'
import { useProject } from '../contexts/ProjectContext'
import { useAuth } from '../contexts/AuthContext'
import { fileName } from '../utils/exportFileName'
import { requestFeedbackDialog } from '../utils/errorReport'
import { useNavigate } from 'react-router-dom'
import { getLenis } from '../hooks/useSmoothScroll'
import { refreshScrollLimit } from '../utils/hashLanding'
import { consumeTintDraft, readTintDraft } from '../utils/colorHandoff'
import { partsPresent } from '../utils/userHome'
import { parseTintWorking, tintBasis, TINT_WORKING_KEY } from '../utils/tintWorking'
import { activeColour, openedRamp, tintsFor, tintPageDesign, tintSavePatch, tintsNeedWrite } from '../utils/projectTints'
// The ramp is shared with the Palette Builder's swatch tints.
import { LIGHTNESS_RANGE, SATURATION_MAX, SOURCE_STEP, sourceStep, TINT_LABELS, tintRampForHex } from '../utils/tintRamp'
// The page's own sheet; every rule is scoped under `.tt`, the page root.
import '../styles/pages/tint.css'

// Tint: /create/tint. The scale is the page: you type your colour into its own
// step, and every other step shows its hex, lightness and contrast in place.
// This file keeps the state (up to eight colours, the step each sits on, the tab's
// memory, saving and CSS names); components/tint/ draws it.

const MAX_SOURCES = 8
const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i
function normaliseHex(raw) {
  const m = HEX_RE.exec((raw || '').trim())
  if (!m) return null
  let hex = m[1]
  if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('')
  return `#${hex.toUpperCase()}`
}

// The longest Save waits for the account to load before asking for one.
const ACCOUNT_WAIT_MS = 8000
let seq = 0
// `at` is the step the person's colour sits on.
const mkSource = (hex) => ({ id: ++seq, hex, input: hex, at: SOURCE_STEP })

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
  // The scale or the sample page. Not kept.
  const [view, setView] = useState('scale')
  const probe = useRef(null)
  const big = useLargeText(probe) === 'more'
  const layout = useTintLayout(big)
  const phone = layout === 'phone'
  useToastPlace(layout)
  const navigate = useNavigate()
  const [adjusting, setAdjusting] = useState(false)
  const [picking, setPicking] = useState(false)
  const [sheetStep, setSheetStep] = useState('')
  const [levels, setLevels] = useState(false)
  // Beside the open picker the scale and controls stay usable: the shared popover
  // leaves itself open for a press inside anything that carries its own id.
  useEffect(() => {
    if (!picking || phone) return undefined
    const parts = [...document.querySelectorAll('.tn-main, .tn-dock')]
    // The panel is portalled a frame after the press that opened it.
    const frame = requestAnimationFrame(() => {
      const id = document.querySelector('.cpk-pop.tn-pop')?.id
      if (id) parts.forEach((el) => el.setAttribute('data-pop-scrim', id))
    })
    return () => { cancelAnimationFrame(frame); parts.forEach((el) => el.removeAttribute('data-pop-scrim')) }
  }, [picking, phone])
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
  // Some presses take their own button away. The keyboard then carries on from your colour's step.
  const keepFocus = (always) => setTimeout(() => {
    if (always || document.activeElement === document.body) document.getElementById('tn-pickstep')?.focus({ preventScroll: true })
  }, 60)
  const removeSource = (id) => {
    if (sources.length <= 1) return
    const index = sources.findIndex((s) => s.id === id)
    const gone = sources[index]
    const next = sources.filter((s) => s.id !== id)
    setSources(next)
    if (selectedId === id) setSelectedId(next[0].id)
    // Undo puts it back in its place, on its step, and selects what was selected.
    const undo = () => {
      setSources((prev) => (prev.length >= MAX_SOURCES || prev.some((s) => s.id === id) ? prev : [...prev.slice(0, index), gone, ...prev.slice(index)]))
      setSelectedId(selectedId)
      keepFocus(true)
    }
    keepFocus()
    toast?.(`Removed ${gone.hex}`, 'success', { action: { label: 'Undo', onAction: undo } })
  }

  const importPalette = () => {
    const seen = new Set()
    const cols = (design?.palette?.colors || [])
      .map(normaliseHex)
      .filter((c) => c && !seen.has(c) && seen.add(c))
      .slice(0, MAX_SOURCES)
    if (!cols.length) { toast?.('No palette yet. Make one in Palette first.', 'error'); return }
    const next = cols.map(mkSource)
    setSources(next)
    setSelectedId(next[0].id)
    toast?.(`Using ${cols.length} colour${cols.length > 1 ? 's' : ''} from your palette`)
  }

  // The step says Copied only once the clipboard has it.
  const copyHex = async (hex) => {
    if ((await onCopy?.(hex)) === false) return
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

  const trackChroma = Math.min(0.12, scale.chroma)
  const tracks = {
    lightness: `linear-gradient(90deg,${oklchToHex(0.3, trackChroma, scale.hue)},${oklchToHex(0.93, trackChroma, scale.hue)})`,
    saturation: `linear-gradient(90deg,${oklchToHex(0.62, 0, scale.hue)},${oklchToHex(0.62, Math.max(0.04, scale.chroma * 1.5), scale.hue)})`,
  }
  const preview = view === 'preview'
  const full = sources.length >= MAX_SOURCES
  const moved = lightness !== 0 || saturation !== 100 || curve !== 0 || spacing !== 'perceived' || steps !== 11
  const bad = normaliseHex(selected.input) == null

  const scaleItems = (s, i) => [
    { id: 'copy-scale', label: 'Copy this scale as CSS', onSelect: () => onCopy?.(cssFor(i)) },
    ...(multi ? [{ id: 'remove', label: 'Remove this colour', onSelect: () => removeSource(s.id) }] : []),
  ]
  const meaning = { id: 'levels', label: 'What AA and AAA mean', onSelect: () => setLevels(true) }
  const feedback = { id: 'feedback', label: 'Send feedback', onSelect: () => { if (requestFeedbackDialog()) navigate('/feedback') } }
  const moreItems = phone
    ? [
        { id: 'import', label: 'Use your palette', onSelect: importPalette },
        // One colour's scale is what Copy CSS copies already.
        ...(multi ? [{ id: 'copy-scale', label: 'Copy this scale as CSS', onSelect: () => onCopy?.(cssFor(selIndex)) }, { id: 'remove', label: `Remove ${selected.hex}`, danger: true, onSelect: () => removeSource(selected.id) }] : []),
        meaning,
        'sep',
        feedback,
      ]
    : [meaning, 'sep', feedback]

  const output = <ExportMenu items={exportItems} busy={saveWaiting ? 'Checking your account\u2026' : undefined} />
  const previewLabel = preview ? 'Back to scale' : 'Preview'
  const togglePreview = () => { setAdjusting(false); setView(preview ? 'scale' : 'preview') }
  const bar = (
    <>
      <span className="tn-ttl" aria-hidden="true">Tint</span>
      <FrameButton className="tn-add" icon="plus" aria-disabled={full || undefined} aria-label={full ? '8 of 8 colours. Add a colour' : undefined} onClick={addSource}>{full ? '8 of 8 colours' : 'Add a colour'}</FrameButton>
      {!phone && <FrameButton onClick={importPalette}>Use your palette</FrameButton>}
      <FrameSpace />
      {!phone && <FrameMenu items={moreItems} />}
      {!(phone && big) && <FrameButton kind={phone ? 'plain' : 'out'} onClick={togglePreview}>{previewLabel}</FrameButton>}
      {phone ? <FrameMenu items={big ? [{ key: 'preview', label: previewLabel, onSelect: togglePreview }, ...moreItems] : moreItems} /> : output}
    </>
  )
  const controls = (
    <TintControls
      lightness={lightness} saturation={saturation} steps={steps} curve={curve} spacing={spacing}
      tracks={tracks} thumb="var(--v3-ink)"
      onLightness={setLightness} onSaturation={setSaturation} onSteps={pickSteps} onCurve={setCurve} onSpacing={setSpacing}
    />
  )
  const open = phone ? scale.steps.find((t) => t.label === sheetStep) : null
  const spread = cramped === 'light' ? scale.steps[0].label : scale.steps[scale.steps.length - 1].label
  const place = {
    input: selected.input,
    hex: selected.hex,
    bad,
    onInput: (raw) => setSourceInput(selected.id, raw),
    onBlur: () => blurSource(selected.id),
    picker: <TintPicker value={selected.hex} step={selected.at} onChange={(hex) => setSourceHex(selected.id, hex)} onOpen={() => setPicking(true)} onClose={() => setPicking(false)} />,
    more: multi && layout !== 'phone' ? <FrameMenu label={`More for ${selected.hex}`} items={scaleItems(selected, selIndex)} /> : null,
    inline: layout === 'tab',
    folded: phone && adjusting,
    messages: (bad || (cramped && spread !== at)) && (
      <span className="tn-say" role={bad ? 'alert' : undefined} data-err={bad ? '' : undefined}>
        {bad
          ? 'Use a code like #3366FF or 36F.'
          : (
            <>
              Too {cramped} for step {at}.{' '}
              <button type="button" onClick={() => { setSourceStep(spread); keepFocus(true) }}>Move it to {spread}</button>
            </>
          )}
      </span>
    ),
  }

  return (
    <ToolFrame
      title="Tint"
      titleId="tt-title"
      className={big ? 'tn tn-large' : 'tn'}
      bar={bar}
      panelOpen={phone && (adjusting || !!open)}
      data-layout={layout}
      data-picking={picking ? '' : undefined}
      data-many={multi ? '' : undefined}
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
      {levels && <TintLevels onClose={() => setLevels(false)} />}
      <span ref={probe} className="tn-probe" aria-hidden="true">M</span>
      <FrameWork className="tn-main">
        {preview ? (
          <TintPreviewPane ramp={scale.steps} count={steps} source={selIndex + 1} sourceCount={sources.length} sourceHex={selected.hex} phone={phone} />
        ) : (
          <div className="tn-stage">
            <div className="tn-fit">
              <TintScale
                ramp={scale.steps}
                at={at}
                layout={layout}
                large={big}
                label={`${multi ? `Scale ${selIndex + 1}, ` : ''}${steps} steps of ${selected.hex}`}
                copied={copiedHex}
                onCopy={copyHex}
                onPut={setSourceStep}
                onOpen={phone ? setSheetStep : undefined}
                sel={open?.label}
                place={place}
              />
            </div>
            <TintStrips sources={sources} scales={scales} selected={selected.id} at={at} layout={layout} onSelect={setSelectedId} menuFor={scaleItems} />
          </div>
        )}
      </FrameWork>
      {!phone && <FrameStrip label="Tint controls" className="tn-dock">{controls}</FrameStrip>}
      {open && <TintStepSheet step={open} yours={open.label === at} copied={copiedHex} onCopy={copyHex} onPut={setSourceStep} onClose={() => setSheetStep('')} />}
      {phone && !open && (adjusting ? (
        <FramePanel title="Adjust" returnTo="tn-adjust" scroll onClose={() => setAdjusting(false)}>
          {/* The shared panel's Done is drawn here as a cross, so it is read out as Close */}
          <div className="tn-adj" ref={(el) => el?.closest('.tf-panel')?.querySelector('.tf-done')?.setAttribute('aria-label', 'Close')}>{controls}</div>
        </FramePanel>
      ) : (
        <div className="tn-foot">
          <FrameButton id="tn-adjust" kind="out" onClick={() => { setView('scale'); setAdjusting(true) }}>{moved ? 'Adjusted' : 'Adjust'}</FrameButton>
          {output}
        </div>
      ))}
    </ToolFrame>
  )
}
