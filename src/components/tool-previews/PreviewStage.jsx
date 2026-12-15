// The shared preview frame every tool's preview uses: scene tabs (or a rail), a Light and Dark
// switch for the scene, an optional check toggle, a stage that draws the scene at its logical
// width scaled to fit (never above 100%), and a footer with the legend, flags and the scale label.
//
// It is built on SceneFrame (fit="width") and owns no tool logic. The tool gives it the scenes,
// the scene to draw (as `panes`), the legend and the flag; the stage prints what it is given.
// "Show roles" traces one legend colour at a time: a ring on each element that colour paints and
// one tag, "Primary #7B580B used in 4 places". Elements opt in with `data-role="<legend key>"`.
//
// Layouts, chosen by the host: `rail` (scenes in a column on the right), `tabs` (scenes as pill
// tabs above the stage) and `phone` (a full-screen sheet: header, the scene at actual size, one
// info line, and a bottom bar with a scene picker and Colours).
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import SceneFrame from './SceneFrame.jsx'
import ToolIcon from '../tool/ToolIcon'
import { useEscapeLayer } from '../palette/escapeLayer'
import '../../styles/tool-previews/stage.css'

const PIN_MS = 3000

/** "1280 px wide, shown at 84%" or "390 px wide, actual size". */
export function scaleLabel(scale, size, fill) {
  if (!size || !scale) return ''
  const dims = fill ? `${size.width} px wide` : `${size.width} × ${size.height} px`
  return `${dims}${scale >= 0.999 ? ', actual size' : `, shown at ${Math.round(scale * 100)}%`}`
}

function Tabs({ scenes, sceneId, onScene, orientation, className }) {
  const uid = useId()
  const onKeyDown = (e) => {
    const vertical = orientation === 'vertical'
    const prev = vertical ? 'ArrowUp' : 'ArrowLeft'
    const next = vertical ? 'ArrowDown' : 'ArrowRight'
    let i = scenes.findIndex((s) => s.id === sceneId)
    if (e.key === next) i = Math.min(i + 1, scenes.length - 1)
    else if (e.key === prev) i = Math.max(i - 1, 0)
    else if (e.key === 'Home') i = 0
    else if (e.key === 'End') i = scenes.length - 1
    else return
    e.preventDefault()
    const id = scenes[i].id
    onScene(id)
    e.currentTarget.querySelector(`[data-scene-id="${id}"]`)?.focus()
  }
  return (
    <div role="tablist" aria-label="Previews" aria-orientation={orientation} className={className} onKeyDown={onKeyDown}>
      {scenes.map((s) => {
        const on = s.id === sceneId
        return (
          <button
            key={s.id}
            type="button"
            role="tab"
            id={`${uid}-${s.id}`}
            data-scene-id={s.id}
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            className={on ? 'ps-tab is-on' : 'ps-tab'}
            onClick={() => onScene(s.id)}
          >
            <span>{s.name}</span>
            {s.hint && <small>{s.hint}</small>}
          </button>
        )
      })}
    </div>
  )
}

function ThemeSwitch({ theme, onTheme }) {
  return (
    <div className="ps-seg" role="group" aria-label="Preview theme">
      {['light', 'dark'].map((m) => (
        <button key={m} type="button" aria-pressed={theme === m} onClick={() => onTheme(m)}>
          {m === 'light' ? 'Light' : 'Dark'}
        </button>
      ))}
    </div>
  )
}

function LegendChips({ legend, active, onTrace }) {
  return (
    <>
      {legend.map((r) => (
        <button
          key={r.key}
          type="button"
          className={active === r.key ? 'ps-lg is-on' : 'ps-lg'}
          aria-pressed={active === r.key}
          onClick={() => onTrace(r.key)}
        >
          <s style={{ background: r.swatch || r.colour }} />
          <span>{r.name}</span>
          {r.ratio && <em>{r.ratio}</em>}
        </button>
      ))}
    </>
  )
}

/**
 * @param {object} props
 * @param {string} [props.title] the heading ("Preview")
 * @param {() => void} props.onClose
 * @param {'rail'|'tabs'|'phone'} props.layout
 * @param {{id: string, name: string, hint?: string}[]} props.scenes
 * @param {string} props.sceneId
 * @param {(id: string) => void} props.onScene
 * @param {'light'|'dark'} props.theme
 * @param {(theme: string) => void} props.onTheme
 * @param {string} [props.checkLabel] names the check toggle ("Show roles"); no toggle without it
 * @param {{key: string, label?: string, node: import('react').ReactNode}[]} props.panes one scene, or
 *   two for a comparison (no roles layer then)
 * @param {{width: number, height: number}} props.viewport the scene's logical size
 * @param {boolean} [props.fill] the scene fills the stage height
 * @param {string} [props.railHeading] the small heading over the scene list
 * @param {string} [props.legendTitle]
 * @param {{key: string, name: string, colour?: string, swatch?: string, ratio?: string|null, tagName?: string, hex?: string}[]} [props.legend]
 * @param {string|null} [props.flag] the worst failing check, in words
 * @param {string} [props.note] the line under the rail
 * @param {import('react').ReactNode} [props.extra] a host action (a "Use" button) under the rail
 * @param {string} props.sceneName the open scene's name, for the phone picker
 */
export default function PreviewStage({
  title = 'Preview', onClose, layout, scenes, sceneId, onScene, theme, onTheme, checkLabel,
  panes, viewport, fill = true, railHeading = 'Scenes', legendTitle, legend = [], flag, note, extra, sceneName,
}) {
  const phone = layout === 'phone'
  const compare = panes.length > 1
  const [rolesOn, setRolesOn] = useState(false)
  const [role, setRole] = useState(legend[0]?.key)
  const [measure, setMeasure] = useState({ scale: 0, size: null })
  const [rings, setRings] = useState({ boxes: [], tag: null })
  const [scenesOpen, setScenesOpen] = useState(false)
  const [coloursOpen, setColoursOpen] = useState(false)
  const panesRef = useRef(null)
  const pinTimer = useRef(0)
  const scenesBtn = useRef(null)
  const coloursBtn = useRef(null)
  const scenesSheet = useRef(null)
  const coloursSheet = useRef(null)

  const onScale = useCallback((scale, size) => {
    setMeasure((prev) => (prev.scale === scale && prev.size?.width === size.width && prev.size?.height === size.height ? prev : { scale, size }))
  }, [])

  const traced = legend.find((r) => r.key === role) || legend[0]
  const showing = rolesOn && !compare && traced

  // The ring layer: one box per element the traced colour paints, measured from the scaled scene.
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const el = panesRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(() => setTick((n) => n + 1))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useLayoutEffect(() => {
    const host = panesRef.current
    if (!showing || !host) { setRings((r) => (r.boxes.length || r.tag ? { boxes: [], tag: null } : r)); return }
    const hr = host.getBoundingClientRect()
    const nodes = [...host.querySelectorAll('.tp-viewport [data-role]')]
      .filter((n) => n.dataset.role.split(' ').includes(traced.key))
    const boxes = nodes.map((n) => {
      const r = n.getBoundingClientRect()
      return { left: r.left - hr.left - 3, top: r.top - hr.top - 3, width: r.width + 6, height: r.height + 6 }
    }).filter((b) => b.width > 6 && b.height > 6)
    const first = boxes[0]
    const tag = first ? {
      left: Math.max(4, Math.min(first.left, hr.width - 240)),
      top: Math.max(4, first.top - 32),
      count: nodes.length,
    } : null
    const next = { boxes, tag }
    setRings((r) => (JSON.stringify(r) === JSON.stringify(next) ? r : next))
  }, [showing, traced, sceneId, theme, measure, tick, panes])

  useEffect(() => () => window.clearTimeout(pinTimer.current), [])

  const trace = (key) => {
    window.clearTimeout(pinTimer.current)
    setRole(key)
    setRolesOn(true)
    if (phone) {
      setColoursOpen(false)
      pinTimer.current = window.setTimeout(() => setRolesOn(false), PIN_MS)
    }
  }

  const closeScenes = useCallback(() => setScenesOpen(false), [])
  const closeColours = useCallback(() => setColoursOpen(false), [])
  useEscapeLayer(scenesOpen, closeScenes)
  useEscapeLayer(coloursOpen, closeColours)
  const scenesWas = useRef(false)
  const coloursWas = useRef(false)
  useEffect(() => {
    if (scenesOpen) scenesSheet.current?.querySelector('[aria-selected="true"]')?.focus()
    else if (scenesWas.current) scenesBtn.current?.focus()
    scenesWas.current = scenesOpen
  }, [scenesOpen])
  useEffect(() => {
    if (coloursOpen) coloursSheet.current?.querySelector('button')?.focus()
    else if (coloursWas.current) coloursBtn.current?.focus()
    coloursWas.current = coloursOpen
  }, [coloursOpen])

  const label = scaleLabel(measure.scale, measure.size, fill)
  const first = panes[0]

  const stage = (
    <div
      ref={panesRef}
      className={compare ? 'ps-panes is-compare' : 'ps-panes'}
      role="tabpanel"
      aria-label={sceneName}
    >
      {panes.map((p) => (
        <section key={p.key} className="ps-pane" aria-label={p.label || undefined}>
          {p.label && <p className="ps-pane-l">{p.label}</p>}
          <div className="ps-pane-stage">
            <SceneFrame
              bare
              scroll={phone}
              fit="width"
              fill={fill}
              viewport={viewport}
              label={`${sceneName} preview`}
              onScale={p === first ? onScale : undefined}
            >
              {p.node}
            </SceneFrame>
          </div>
        </section>
      ))}
      {showing && (
        <div className="ps-rings" aria-hidden="true">
          {rings.boxes.map((b, i) => <i key={i} className="ps-ring" style={b} />)}
          {rings.tag && (
            <span className="ps-rtag" style={{ left: rings.tag.left, top: rings.tag.top }}>
              <s style={{ background: traced.swatch || traced.colour }} />
              {traced.tagName || traced.name}{traced.hex && <> <em>{traced.hex}</em></>} used in {rings.tag.count} {rings.tag.count === 1 ? 'place' : 'places'}
            </span>
          )}
        </div>
      )}
      {showing && !rings.boxes.length && (
        <p className="ps-none" role="status">{traced.tagName || traced.name} is not used in this scene.</p>
      )}
    </div>
  )

  const roleToggle = checkLabel && !compare && (
    <button type="button" className="ps-tog" aria-pressed={rolesOn} onClick={() => setRolesOn((v) => !v)}>
      <i aria-hidden="true" />{checkLabel}
    </button>
  )

  const footer = (
    <div className="ps-foot">
      {!compare && legend.length > 0 && (
        <div className="ps-legend" role="group" aria-label={legendTitle || 'Legend'}>
          {legendTitle && <b>{legendTitle}</b>}
          <LegendChips legend={legend} active={showing ? traced.key : null} onTrace={trace} />
        </div>
      )}
      <span className="ps-sp" />
      {flag && !compare && <span className="ps-flag"><ToolIcon name="warning" size={16} />{flag}</span>}
      <span className="ps-label" data-scale-label>{label}</span>
    </div>
  )

  if (phone) {
    return (
      <div className="ps ps--phone">
        <div className="ps-head">
          <button type="button" className="ps-x" aria-label="Close preview" onClick={onClose}><ToolIcon name="x" size={20} /></button>
          <h2 className="ps-title">{title}</h2>
          <ThemeSwitch theme={theme} onTheme={onTheme} />
        </div>
        {stage}
        <div className="ps-info" role="status">
          <span data-scale-label>{label}</span>
          <span className="ps-sp" />
          {flag && !compare && <span className="ps-flag"><ToolIcon name="warning" size={16} />{flag}</span>}
        </div>
        <div className="ps-dock">
          <button ref={scenesBtn} type="button" className="ps-pick" aria-haspopup="dialog" aria-expanded={scenesOpen} onClick={() => setScenesOpen(true)}>
            <span>{sceneName}</span><ToolIcon name="caret-up-down" size={16} />
          </button>
          {!compare && legend.length > 0 && (
            <button ref={coloursBtn} type="button" className="ps-quiet" aria-haspopup="dialog" aria-expanded={coloursOpen} onClick={() => setColoursOpen(true)}>
              <ToolIcon name="swatches" size={20} />Colours
            </button>
          )}
        </div>
        {scenesOpen && (
          <div ref={scenesSheet} className="ps-sheet" role="dialog" aria-label="Previews">
            <button type="button" className="ps-x ps-sheet-x" aria-label="Close previews" onClick={closeScenes}><ToolIcon name="x" size={20} /></button>
            <p className="ps-sheet-t">Previews</p>
            <Tabs scenes={scenes} sceneId={sceneId} orientation="vertical" className="ps-list"
              onScene={(id) => { onScene(id); setScenesOpen(false) }} />
          </div>
        )}
        {coloursOpen && (
          <div ref={coloursSheet} className="ps-sheet" role="dialog" aria-label={legendTitle || 'Colours'}>
            <button type="button" className="ps-x ps-sheet-x" aria-label="Close colours" onClick={closeColours}><ToolIcon name="x" size={20} /></button>
            <p className="ps-sheet-t">{legendTitle}</p>
            <div className="ps-sheet-chips"><LegendChips legend={legend} active={showing ? traced.key : null} onTrace={trace} /></div>
            {note && <p className="ps-note">{note}</p>}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={`ps ps--${layout}`}>
      {layout === 'tabs' && (
        <div className="ps-head">
          <h2 className="ps-title">{title}</h2>
          <button type="button" className="ps-x" aria-label="Close preview" onClick={onClose}><ToolIcon name="x" size={20} /></button>
        </div>
      )}
      <div className="ps-canvas">
        <div className="ps-bar">
          {layout === 'tabs' && <Tabs scenes={scenes} sceneId={sceneId} orientation="horizontal" className="ps-tabs" onScene={onScene} />}
          <ThemeSwitch theme={theme} onTheme={onTheme} />
          <span className="ps-sp" />
          {roleToggle}
        </div>
        <div className="ps-stagewrap">
          {stage}
          {footer}
        </div>
      </div>
      {layout === 'rail' && (
        <aside className="ps-rail">
          <div className="ps-rail-head">
            <h2 className="ps-title">{title}</h2>
            <button type="button" className="ps-x" aria-label="Close preview" onClick={onClose}><ToolIcon name="x" size={20} /></button>
          </div>
          <p className="ps-rail-h">{railHeading}</p>
          <Tabs scenes={scenes} sceneId={sceneId} orientation="vertical" className="ps-list" onScene={onScene} />
          {extra}
          {note && <p className="ps-note">{note}</p>}
        </aside>
      )}
    </div>
  )
}
