import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { USES, USE_ORDER, capsFor } from '../utils/gradientCapabilities.js'
import { presetGroups, stateFromPreset, STARTERS } from '../utils/gradientPresets.js'
import { contrastLow, inspectorFor, sceneContrast } from '../utils/gradientUseModel.js'
import { ContrastChip } from '../components/gradient/ContrastChip.jsx'
import { Icon } from '../components/gradient/Icons.jsx'
import { Panel } from '../components/gradient/Panel.jsx'
import { Rail } from '../components/gradient/Rail.jsx'
import { GradientScene } from '../components/gradient/Scenes.jsx'
import { StageOverlay } from '../components/gradient/StageOverlay.jsx'
import { crossfade, prefersReducedMotion } from '../components/gradient/crossfade.js'
import { paintStyle } from '../components/gradient/paint.js'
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
 * rail and palette strip, the controls on the right. `onExport(use, state)` and `onMore`
 * are the footer's two buttons.
 */
export default function GradientUseFirst({ palette = null, onExport, onMore }) {
  const { use, state, stateFor, actions, canUndo, canRedo } = useGradientState(palette)
  const caps = capsFor(state.type, use)
  const { heading } = inspectorFor(state, use)
  const stageRef = useRef(null)
  const pageRef = useRef(null)
  const timers = useRef({})
  const [travel, setTravel] = useState(false)
  const [fade, setFade] = useState(false)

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
  }), [actions, use])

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

  const nextColour = (points) => strip.colours.map((c) => c[1]).find((c) => !points.some((p) => p.c.toUpperCase() === c.toUpperCase())) || SPARE_COLOUR
  const paints = state.type === 'mesh' && state.sel === 'base'
    ? 'Paints base colour'
    : `Paints ${heading.replace(/ of \d+$/, '').toLowerCase()}`
  const overlay = caps.points || caps.centre
    ? <StageOverlay state={state} caps={caps} actions={pageActions} nextColour={nextColour} travel={travel} />
    : null

  return <div className="gu-page" data-view="edit" ref={pageRef}>
    <div className="gu-tl">
      <div className="gu-tl-toolbar">
        <h1 className="gu-tl-title">Gradient</h1>
        <button type="button" className="gu-tl-btn" onClick={() => withTravel(() => actions.random())}><Icon name="shuffle" />Random</button>
        <button type="button" className="gu-tl-btn gu-tl-btn--square" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={actions.undo}><Icon name="undo" /></button>
        <button type="button" className="gu-tl-btn gu-tl-btn--square" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={actions.redo}><Icon name="redo" /></button>
      </div>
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
      <section className="gu-centre" aria-label="Preview">
        <div className="gu-stagebox" ref={stageRef}>
          <GradientScene use={use} state={state} narrow={false} contrast={contrast} overlay={overlay} fade={fade} />
          {contrast && <div className="gu-stagechip" data-low={contrastLow(contrast) ? '' : undefined}><ContrastChip m={contrast} /></div>}
        </div>
        <div className="gu-railwrap">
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
      <Panel use={use} state={state} actions={pageActions} tiles={tiles} hasPalette={!!palette} onExport={onExport} onMore={onMore} />
    </main>
  </div>
}
