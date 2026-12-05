import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useProject } from '../contexts/ProjectContext'
import { useProModal } from '../contexts/ProModalContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import useExportGate from '../hooks/useExportGate'
import useGradientSubmissionMigration from '../hooks/useGradientSubmissionMigration'
import LegacyGradientsPrompt from '../components/LegacyGradientsPrompt'
import StopTintMenu from '../components/tool/StopTintMenu'
import { decodeGradientParams } from '../data/gradientGallery'
import { USES, USE_ORDER, capsFor } from '../utils/gradientCapabilities.js'
import { paletteFromDesign } from '../utils/gradientSwatches.js'
import { allPresets, presetGroups, stateFromPreset, STARTERS } from '../utils/gradientPresets.js'
import { contrastLow, inspectorFor, sceneContrast, stateFromHandoff, stateFromSaved, toSavedGradient } from '../utils/gradientUseModel.js'
import { ContrastChip } from '../components/gradient/ContrastChip.jsx'
import { ExportDialog } from '../components/gradient/ExportDialog.jsx'
import { Panel } from '../components/gradient/Panel.jsx'
import { Rail } from '../components/gradient/Rail.jsx'
import { GradientScene } from '../components/gradient/Scenes.jsx'
import { StageOverlay } from '../components/gradient/StageOverlay.jsx'
import { Toolbar } from '../components/gradient/Toolbar.jsx'
import { crossfade, prefersReducedMotion } from '../components/gradient/crossfade.js'
import { copyText } from '../components/gradient/exportActions.js'
import { paintStyle } from '../components/gradient/paint.js'
import { SaveShare } from '../components/gradient/SaveShare.jsx'
import { useGradientState } from '../components/gradient/useGradientState.js'
import '../styles/pages/gradient-use.css'

const HEX = /^#[0-9a-f]{6}$/i
const SPARE_COLOUR = '#B9C2B4'
const TRAVEL_MS = 320
const SWITCH_MS = 200

// A palette is { name?, roles: { name: hex } | [[name, hex]] } or the bare map; the strip
// shows its hex values, else the nine starter colours.
function paletteColours(palette) {
  if (!palette) return { name: 'Starter colours', colours: STARTERS.map((s) => [s.name, s.c]) }
  const roles = palette.roles ?? palette
  const pairs = Array.isArray(roles) ? roles.filter(Array.isArray) : Object.entries(roles || {})
  const colours = pairs.filter(([, hex]) => HEX.test(hex || '')).map(([n, hex]) => [n, hex.toUpperCase()])
  return colours.length
    ? { name: palette.name || 'Your palette', colours }
    : { name: 'Starter colours', colours: STARTERS.map((s) => [s.name, s.c]) }
}

/**
 * The use-first gradient page: the uses down the left, the scene in the middle with its
 * rail and palette strip, the controls on the right.
 * `toast(message, kind)` is the app's toast (the app-wide event is the fallback).
 * `isPro` is whether the account has Pro; `onPro(feature, value)` is called where a Free
 * account meets a Pro feature ('base', 'grain', 'pngScale') and the action waits.
 * `requireAccount(kind)` runs before an SVG or PNG download and returns false to stop it
 * (a promise of that is fine).
 * `signedOut` only adds the dialog's account note.
 * `seed(use, palette)` may return the state to open on (a hand-off or a saved gradient).
 * `writeCode(text)` writes the clipboard and resolves whether it did (default: copyText).
 * `renderSave(state, use, openExport)` fills the toolbar's Save or share slot; `onState(state)` hears
 * every change; `after` renders below the workspace.
 */
// The scene's width over its height, for each use (a post can be square).
const SCENE_RATIO = { hero: 16 / 9, app: 1.6, icon: 1.34, wall: 2.0615, css: 16 / 9 }

export function GradientPage({ palette = null, isPro = false, signedOut = false, onPro, requireAccount, toast, seed, writeCode = copyText, renderSave, onState, after }) {
  const { use, state, stateFor, actions, canUndo, canRedo } = useGradientState(palette, seed)
  const caps = capsFor(state.type, use)
  const { heading } = inspectorFor(state, use)
  const stageRef = useRef(null)
  const pageRef = useRef(null)
  const timers = useRef({})
  const [travel, setTravel] = useState(false)
  const [fade, setFade] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [tint, setTint] = useState(null)
  const [rnd, setRndState] = useState({ hue: 'any', tone: 'any', stops: 3, base: null })
  const centreRef = useRef(null)
  const railRef = useRef(null)
  const stateRef = useRef(state)
  useEffect(() => { stateRef.current = state })
  useLayoutEffect(() => { onState?.(state) }, [state, onState])

  const notify = useCallback((message, kind = 'info') => {
    if (toast) toast(message, kind)
    else window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message, type: kind } }))
  }, [toast])
  const setRnd = useCallback((patch) => setRndState((r) => ({ ...r, ...patch })), [])
  // A Free account meets Pro here: hand over to the Pro prompt when one is wired. The export
  // dialog is modal and sits above the sign-in and Pro prompts, so it closes first.
  const gated = (feature, value, fromDialog = false) => {
    if (isPro || !onPro) return false
    if (fromDialog) setExporting(false)
    onPro(feature, value)
    return true
  }
  // Runs before any export; false stops it.
  const guardFor = (fromDialog) => (kind) => {
    if (caps.grain && state.grain !== 'off' && gated('grain', undefined, fromDialog)) return false
    if ((kind === 'svg' || kind === 'png') && requireAccount) {
      if (fromDialog && signedOut) setExporting(false)
      return requireAccount(kind)
    }
    return true
  }
  const guard = guardFor(false)
  const dialogGuard = guardFor(true)
  // The Tints button opens the stop's tint ramp under it.
  const openTints = (e, it) => {
    const list = state.type === 'mesh' ? state.points : state.stops
    const at = list.findIndex((x) => x.id === it.id)
    setTint({
      anchor: e.currentTarget,
      id: it.id,
      color: it.c,
      n: at + 1,
      label: it.id === 'base' ? 'the base colour' : `${state.type === 'mesh' ? 'point' : 'stop'} ${at + 1}`,
    })
  }

  const strip = useMemo(() => paletteColours(palette), [palette])
  const contrast = useMemo(() => sceneContrast(state, use), [state, use])

  // Start from tiles: the use's preset groups, cut to the types it takes.
  const tiles = useMemo(() => {
    const types = USES[use].types
    return presetGroups(use, palette)
      .map((g) => ({
        title: g.title,
        items: g.presets.filter((p) => types.includes(p.type)).map((p) => ({
          preset: p,
          name: p.display || p.name,
          style: paintStyle(stateFromPreset(p, use), use),
        })),
      }))
      .filter((g) => g.items.length || g.title === 'From your palette')
  }, [use, palette])

  // A preset or Random changes the whole look: fade the stage and let the handles travel.
  const withTravel = (fn) => {
    if (!prefersReducedMotion()) {
      crossfade(stageRef.current)
      setTravel(true)
      clearTimeout(timers.current.travel)
      timers.current.travel = setTimeout(() => setTravel(false), TRAVEL_MS)
    }
    fn()
  }
  const pageActions = useMemo(() => ({
    ...actions,
    limit: () => {
      const st = stateRef.current
      const c = capsFor(st.type, use)
      if (st.type === 'mesh') notify(`A mesh holds up to ${c.points.max} points`)
      else notify(`This use holds up to ${c.stops.max} stops`)
    },
    removeStop: (id) => {
      const st = stateRef.current
      const c = capsFor(st.type, use)
      if (st.type === 'mesh' ? st.points.length <= c.points.min : st.stops.length <= c.stops.min) {
        notify(st.type === 'mesh' ? `A mesh needs at least ${c.points.min} points` : `A gradient needs at least ${c.stops.min} stops`)
        return
      }
      actions.removeStop(id)
    },
    applyPreset: (p) => withTravel(() => actions.applyPreset(p)),
    setUse: (u) => {
      if (u === use) return
      if (!prefersReducedMotion()) {
        setFade(true)
        clearTimeout(timers.current.fade)
        timers.current.fade = setTimeout(() => setFade(false), SWITCH_MS)
      }
      actions.setUse(u)
    },
  }), [actions, use, notify])

  useEffect(() => () => { clearTimeout(timers.current.travel); clearTimeout(timers.current.fade) }, [])

  // Ctrl+Z and Ctrl+Shift+Z (or Ctrl+Y), except while typing in a field, which keeps its own undo.
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return
      const typing = e.target.closest?.('input[type="text"],input[type="number"],textarea')
      if (typing) return
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); actions.undo() }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); actions.redo() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [actions])

  // The workspace fills the screen below whatever sits above it.
  useLayoutEffect(() => {
    const fit = () => {
      const ws = pageRef.current?.querySelector('.gu-ws')
      if (ws) pageRef.current.style.setProperty('--chrome-h', `${Math.round(ws.getBoundingClientRect().top + window.scrollY)}px`)
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  useLayoutEffect(() => {
    const centre = centreRef.current
    if (!centre) return undefined
    const fitStage = () => {
      const stage = centre.querySelector('.gu-stagebox')
      if (!stage) return
      const ratio = use === 'post' ? (state.ratio === '1:1' ? 1 : 0.8) : SCENE_RATIO[use]
      const gap = parseFloat(getComputedStyle(centre).rowGap) || 0
      const rail = railRef.current?.offsetHeight || 0
      const wide = window.innerWidth >= 1100
      const room = wide
        ? centre.clientHeight - rail - gap
        : Math.min(540, Math.max(380, Math.min(0.64 * window.innerWidth, 0.58 * window.innerHeight)))
      const byWidth = use === 'wall' ? (centre.clientWidth - 12) / ratio : centre.clientWidth / ratio
      centre.style.setProperty('--stage-h', `${Math.floor(Math.max(120, Math.min(room, byWidth)))}px`)
    }
    fitStage()
    const ro = new ResizeObserver(fitStage)
    ro.observe(centre)
    if (railRef.current) ro.observe(railRef.current)
    return () => ro.disconnect()
  }, [use, state.ratio])

  const nextColour = (points) => strip.colours.map((c) => c[1]).find((c) => !points.some((p) => p.c.toUpperCase() === c.toUpperCase())) || SPARE_COLOUR
  const paints = state.type === 'mesh' && state.sel === 'base'
    ? 'Paints base colour'
    : `Paints ${heading.replace(/ of \d+$/, '').toLowerCase()}`
  const overlay = caps.points || caps.centre
    ? <StageOverlay state={state} caps={caps} actions={pageActions} nextColour={nextColour} travel={travel} />
    : null

  return <div className="gu-page" data-view="edit" ref={pageRef}>
    <div className="gu-tl">
      <Toolbar
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={actions.undo}
        onRedo={actions.redo}
        onRandom={() => withTravel(() => actions.random(rnd))}
        onExport={() => setExporting(true)}
        save={renderSave?.(state, use, () => setExporting(true))}
        random={{
          rnd,
          setRnd,
          state,
          caps,
          mesh: state.type === 'mesh',
          maxStops: USES[use].maxStops,
          onKeep: actions.setKeep,
          onBase: (hex) => { if (!gated('base')) setRnd({ base: hex }) },
        }}
      />
    </div>
    <main className="gu-ws">
      <nav className="gu-uses" aria-label="Where the gradient goes">
        <h2 className="gu-uses-h">Where it goes</h2>
        {USE_ORDER.map((u) => <button
          key={u}
          type="button"
          className="gu-use"
          aria-current={u === use ? 'true' : 'false'}
          onClick={() => pageActions.setUse(u)}
        ><span className="gu-th" style={paintStyle(stateFor(u), u)} aria-hidden="true" />{USES[u].name}</button>)}
      </nav>
      <section className="gu-centre" aria-label="Preview" ref={centreRef}>
        <div className="gu-stagebox" ref={stageRef}>
          <GradientScene
            use={use}
            state={state}
            narrow={false}
            contrast={contrast}
            overlay={overlay}
            fade={fade}
            chip={contrast && <div className="gu-framechip" data-low={contrastLow(contrast) ? '' : undefined}><ContrastChip m={contrast} /></div>}
          />
        </div>
        <div className="gu-railwrap" ref={railRef}>
          {caps.stops && <Rail state={state} caps={caps} actions={pageActions} travel={travel} />}
          <div className="gu-pal">
            <span className="gu-pal-s" aria-live="polite">{paints}</span>
            <div className="gu-pal-c" role="group" aria-label={strip.name}>
              {strip.colours.map(([name, hex]) => <button
                key={`${name}${hex}`}
                type="button"
                className="gu-chip"
                style={{ '--c': hex }}
                aria-label={`${name} ${hex}`}
                title={`${name} ${hex}`}
                onClick={() => actions.paint(hex)}
              />)}
            </div>
          </div>
        </div>
      </section>
      <Panel use={use} state={state} actions={pageActions} tiles={tiles} hasPalette={!!palette} guard={guard} toast={notify} onMore={() => setExporting(true)} writeCode={writeCode} isPro={isPro} onTints={openTints} />
      {exporting && <ExportDialog use={use} state={state} isPro={isPro} signedOut={signedOut} guard={dialogGuard} onPro={(f, v) => gated(f, v, true)} toast={notify} writeCode={writeCode} onClose={() => setExporting(false)} />}
    </main>
    {tint && <StopTintMenu
      color={tint.color}
      stopNumber={tint.n}
      isPro={isPro}
      focusFirst
      anchor={tint.anchor}
      returnTo={tint.anchor}
      ignoreDownOn={tint.anchor}
      onApply={(hex, label) => { actions.setColour(tint.id, hex); notify(`Tint ${label} applied to ${tint.label}`); setTint(null) }}
      onGate={() => { setTint(null); onPro?.('tints') }}
      onClose={() => setTint(null)}
    />}
    {after}
  </div>
}

// The URL parameters a hand-off or Discover link carries; they are dropped once read.
const HANDOFF_PARAMS = ['preset', 'tab', 'gs', 'gt', 'ga', 'gn', 'gi', 'gc', 'src', 'st', 'sp']

// What each Pro feature the page meets says when its prompt opens.
const PRO_PROMPTS = {
  tints: {
    gate: 'gradient-stop-tints',
    eyebrow: 'Pro gradient tools',
    title: 'Tint any stop',
    subtitle: 'Open the tints of a stop and put one on it in a single press. Free accounts can see the ramp; applying a tint is a Pro tool.',
    features: [
      'Eleven tints of any stop colour, light to dark',
      'Put one on the stop in a single press',
      'Open the ramp from the Tints button',
    ],
  },
  base: {
    gate: 'gradient-guided',
    eyebrow: 'Pro gradient tools',
    title: 'Gradients made for where they go',
    subtitle: 'Random builds gradients that fit the use, or start from your own colour. Hue and tone stay free.',
    features: [
      'Gradients shaped for where they go',
      'Built round a base colour you choose',
      'Text-ready gradients that keep it readable',
    ],
  },
  mesh: {
    gate: 'gradient-mesh',
    eyebrow: 'Pro gradient tools',
    title: 'Mesh gradients are Pro',
    subtitle: 'A mesh blends colour points you place anywhere on the scene. Linear, radial and conic stay free.',
    features: ['Place up to 16 colour points anywhere', 'Soft blends between points', 'Export a mesh as CSS, SVG or PNG'],
  },
  grain: {
    gate: 'gradient-grain',
    eyebrow: 'Pro gradient tools',
    title: 'Grain is Pro',
    subtitle: 'Grain adds fine texture so a gradient does not band. Everything else here stays free.',
    features: ['Fine, soft or coarse grain', 'Grain in the preview and in exports', 'No banding on large scenes'],
  },
  pngScale: {
    gate: 'gradient-png-scale',
    eyebrow: 'Pro gradient tools',
    title: 'Larger PNGs are Pro',
    subtitle: 'The 1x PNG is free. Pick 2x, 3x or 4x for sharper exports on high-density screens.',
    features: ['PNG at 2x, 3x and 4x', 'Crisp on high-density screens', 'Same gradient, more pixels'],
  },
}

const ACCOUNT_REASONS = { svg: 'download this gradient as an SVG', png: 'download this gradient as a PNG' }

/**
 * The routed gradient page: the page above, joined to the account, the project's palette
 * and saved gradient, the Pro prompts and the hand-off links.
 */
export default function GradientUseFirst({ onCopy, onExport = onCopy, toast }) {
  const { design, setGradient } = useProject()
  const { isPro } = useSubscription()
  const { user } = useAuth()
  const { openProModal } = useProModal()
  const requireExportAccount = useExportGate()
  const [searchParams, setSearchParams] = useSearchParams()
  const keepGradients = useGradientSubmissionMigration({ toast })
  const signedOut = !user

  const colours = design?.palette?.colors
  const palette = useMemo(() => paletteFromDesign({ palette: { colors: colours } }), [colours])

  // What the page opens on: a gallery hand-off, a Discover preset, else the saved gradient.
  // Read once, so later URL changes never replace the work in progress.
  const [opening] = useState(() => {
    const handoff = decodeGradientParams(searchParams)
    const presetId = searchParams.get('preset')
    return { handoff, presetId, saved: design?.gradient }
  })
  const seed = useCallback((use, pal) => {
    if (opening.handoff) return stateFromHandoff(opening.handoff, use, pal)
    if (opening.presetId) {
      const preset = allPresets(pal).find((p) => p.id === opening.presetId)
      if (preset) return stateFromPreset(preset, use)
    }
    return stateFromSaved(opening.saved, use, pal)
  }, [opening])

  useEffect(() => {
    const preset = opening.presetId ? allPresets(palette).find((p) => p.id === opening.presetId) : null
    if (opening.handoff) toast?.(`Loaded ${opening.handoff.name || 'gradient'}`)
    else if (preset) toast?.(`Loaded ${preset.display || preset.name}`)
    if (!HANDOFF_PARAMS.some((k) => searchParams.has(k))) return
    const next = new URLSearchParams(searchParams)
    HANDOFF_PARAMS.forEach((k) => next.delete(k))
    setSearchParams(next, { replace: true })
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onState = useCallback((state) => { setGradient(toSavedGradient(state)) }, [setGradient])

  const onPro = useCallback((feature) => {
    const prompt = PRO_PROMPTS[feature]
    if (prompt) openProModal({ gate: prompt.gate, ...prompt })
  }, [openProModal])

  const requireAccount = useCallback(async (kind) => {
    if (!signedOut) return true
    return requireExportAccount(ACCOUNT_REASONS[kind])
  }, [signedOut, requireExportAccount])

  // Copy goes through onExport (CreateTool's copy writes the clipboard and counts the
  // export); with no host, the page writes the clipboard itself.
  const writeCode = useCallback(async (text) => {
    if (!onExport) return copyText(text)
    return (await onExport?.(text)) === true
  }, [onExport])

  return <GradientPage
    palette={palette}
    isPro={isPro}
    signedOut={signedOut}
    onPro={onPro}
    requireAccount={requireAccount}
    toast={toast}
    seed={seed}
    writeCode={writeCode}
    onState={onState}
    renderSave={(state, use, openExport) => <SaveShare state={state} use={use} toast={toast} onExport={openExport} />}
    after={keepGradients.waiting > 0 && <div className="gu-keep">
      <LegacyGradientsPrompt
        count={keepGradients.waiting}
        busy={keepGradients.busy}
        onKeep={keepGradients.keep}
        onDismiss={keepGradients.notMine}
      />
    </div>}
  />
}
