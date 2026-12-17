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
import useToolSheet from '../../hooks/useToolSheet'
import '../../styles/tool-previews/stage.css'

const PIN_MS = 3000
const LEGEND_MAX_H = 92 // two 44 px chip rows and a gap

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

// The footer legend never clips: it wraps to a second line at most, then scrolls sideways (no
// scrollbar) with a mask fading each edge that has more behind it.
function Legend({ legend, active, onTrace, title, label }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const fit = () => {
      el.classList.remove('is-scroll', 'fade-l', 'fade-r')
      if (el.offsetHeight > LEGEND_MAX_H) el.classList.add('is-scroll')
      edges()
    }
    const edges = () => {
      const scroll = el.classList.contains('is-scroll')
      el.classList.toggle('fade-l', scroll && el.scrollLeft > 1)
      el.classList.toggle('fade-r', scroll && el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
    }
    fit()
    el.addEventListener('scroll', edges, { passive: true })
    if (typeof ResizeObserver === 'undefined') return () => el.removeEventListener('scroll', edges)
    const ro = new ResizeObserver(fit)
    ro.observe(el.parentElement)
    return () => { ro.disconnect(); el.removeEventListener('scroll', edges) }
  }, [legend])
  return (
    <div ref={ref} className="ps-legend" role="group" aria-label={label}>
      {title && <b>{title}</b>}
      <LegendChips legend={legend} active={active} onTrace={onTrace} />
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
 * @param {string} [props.checkLabel] names the check toggle; defaults to "Show roles"
 * @param {boolean} [props.defaultCheck] the check starts on (uncontrolled); defaults to false
 * @param {boolean} [props.traceOnCheck] true by default: turning the check on traces the first legend
 *   colour at once. False: the check shows the scene's own notes only, and a ring and tag appear
 *   only once someone taps a legend chip (tap the same chip again to clear it).
 * @param {boolean} [props.check] the check's state, when the host owns it (pair with onCheckChange)
 * @param {(on: boolean) => void} [props.onCheckChange] called whenever the check turns on or off
 * @param {{key: string, label?: string, node: import('react').ReactNode}[]} props.panes one scene, or
 *   two for a comparison (no roles layer then)
 * @param {{width: number, height: number}} props.viewport the scene's logical size
 * @param {boolean} [props.fill] the scene fills the stage height
 * @param {string} [props.railHeading] the small heading over the scene list
 * @param {string} [props.legendTitle]
 * @param {{key: string, name: string, colour?: string, swatch?: string, ratio?: string|null, tagName?: string, hex?: string}[]} [props.legend]
 * @param {{tone: 'error'|'ok', text: string}|string|null} [props.flag] the footer result; a bare
 *   string is an error. The ok tone shows a check icon in the ok colour.
 * @param {import('react').ReactNode} [props.overlay] drawn over the scene inside the scaled stage
 *   (rings, tags, fix buttons); pointer events are on for its children only
 * @param {import('react').ReactNode} [props.footerActions] the left of the footer row (a "Copy CSS"
 *   button); on phones it moves into the dock when a 44 px control fits, otherwise it is hidden
 * @param {string} [props.legendLabel] the phone dock button that opens the legend (default "Colours")
 * @param {boolean} [props.inline] no dialog title, no close button, no scrim: the stage fills its parent
 * @param {string} [props.note] the line under the rail
 * @param {import('react').ReactNode} [props.extra] a host action (a "Use" button) under the rail
 * @param {string} props.sceneName the open scene's name, for the phone picker
 * @param {'light'|'dark'} [props.siteTheme] the site's theme, to tell whether the scene theme differs; read
 *   from the page when not given
 */
export default function PreviewStage({
  title = 'Preview', onClose, layout, scenes, sceneId, onScene, theme, onTheme, checkLabel = 'Show roles',
  defaultCheck = false, traceOnCheck = true, check, onCheckChange, overlay, footerActions, inline = false, legendLabel = 'Colours',
  panes, viewport, fill = true, railHeading = 'Scenes', legendTitle, legend = [], flag, note, extra, sceneName, siteTheme,
}) {
  const phone = layout === 'phone'
  // One scene: no tabs, no list. On an inline phone the picker becomes "Theme" and opens the theme group alone.
  const single = scenes.length < 2
  const site = siteTheme || (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light')
  const themeInSheet = phone && inline
  const pickLabel = single ? 'Theme' : themeInSheet && theme !== site ? `${sceneName}, ${theme === 'dark' ? 'Dark' : 'Light'}` : sceneName
  const showPicker = !single || themeInSheet
  const compare = panes.length > 1
  const [ownCheck, setOwnCheck] = useState(defaultCheck)
  const rolesOn = check === undefined ? ownCheck : check
  const setRolesOn = useCallback((v) => {
    if (check === undefined) setOwnCheck(v)
    onCheckChange?.(v)
  }, [check, onCheckChange])
  const flagObj = typeof flag === 'string' ? { tone: 'error', text: flag } : flag
  // The phone dock carries the check as a switch when the host drives it (a controlled or default-on
  // check) or has no legend to trace; with a legend and nothing set, Colours does the tracing.
  const dockCheck = phone && !compare && checkLabel && (check !== undefined || defaultCheck || legend.length === 0)
  const hasColours = !compare && legend.length > 0
  // The dock has room for the picker plus one more 44 px control at 390 px.
  const dockActions = phone && footerActions && !(dockCheck && hasColours)
  const [role, setRole] = useState(legend[0]?.key)
  const [picked, setPicked] = useState(false)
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
  const showing = rolesOn && !compare && traced && (traceOnCheck || picked)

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
      // A node a media query hides (a phone-only copy at 1440) is not a place the colour is used.
      .filter((n) => n.dataset.role.split(' ').includes(traced.key) && n.getClientRects().length > 0)
    const boxes = nodes.map((n) => {
      const r = n.getBoundingClientRect()
      // A scene may set --ps-ring-pad (px, on its root) to hold the ring further off its content.
      const pad = parseFloat(getComputedStyle(n).getPropertyValue('--ps-ring-pad')) || 3
      return { left: r.left - hr.left - pad, top: r.top - hr.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }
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
    if (!traceOnCheck && picked && showing && key === role) { setPicked(false); return }
    setPicked(true)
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
  useToolSheet(scenesOpen && phone, closeScenes, { ref: scenesSheet, escape: false })
  useToolSheet(coloursOpen && phone, closeColours, { ref: coloursSheet, escape: false })
  const scenesWas = useRef(false)
  const coloursWas = useRef(false)
  useEffect(() => {
    if (scenesOpen) scenesSheet.current?.querySelector('[aria-selected="true"], [aria-pressed="true"]')?.focus()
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
      {overlay && <div className="ps-overlay">{overlay}</div>}
    </div>
  )

  const roleToggle = checkLabel && !compare && (
    <button type="button" className="ps-tog" aria-pressed={rolesOn} onClick={() => { setPicked(false); setRolesOn(!rolesOn) }}>
      <i aria-hidden="true" />{checkLabel}
    </button>
  )

  const flagNode = flagObj && !compare && (
    <span className={flagObj.tone === 'ok' ? 'ps-flag is-ok' : 'ps-flag'}>
      <ToolIcon name={flagObj.tone === 'ok' ? 'check' : 'warning'} size={16} />{flagObj.text}
    </span>
  )

  const footer = (
    <div className="ps-foot">
      {footerActions && !phone && <div className="ps-acts">{footerActions}</div>}
      {!compare && legend.length > 0 && (
        <Legend legend={legend} active={showing ? traced.key : null} onTrace={trace} title={legendTitle} label={legendTitle || 'Legend'} />
      )}
      <span className="ps-sp" />
      {flagNode}
      <span className="ps-label" data-scale-label>{label}</span>
    </div>
  )

  if (phone) {
    return (
      <div className={inline ? 'ps ps--phone ps--inline' : 'ps ps--phone'}>
        {!inline && (
          <div className="ps-head">
            <button type="button" className="ps-x" aria-label="Close preview" onClick={onClose}><ToolIcon name="x" size={20} /></button>
            <h2 className="ps-title">{title}</h2>
            <ThemeSwitch theme={theme} onTheme={onTheme} />
          </div>
        )}
        {stage}
        <div className="ps-info" role="status">
          <span data-scale-label>{label}</span>
          <span className="ps-sp" />
          {flagNode}
        </div>
        <div className="ps-dock">
          {showPicker && (
            <button ref={scenesBtn} type="button" className="ps-pick" aria-haspopup="dialog" aria-expanded={scenesOpen} onClick={() => setScenesOpen(true)}>
              <span>{pickLabel}</span><ToolIcon name="caret-up-down" size={16} />
            </button>
          )}
          {dockActions && <div className="ps-dock-act">{footerActions}</div>}
          {dockCheck && (
            <button type="button" className="ps-tog" aria-pressed={rolesOn} onClick={() => setRolesOn(!rolesOn)}>
              <i aria-hidden="true" />{checkLabel}
            </button>
          )}
          {hasColours && (
            <button ref={coloursBtn} type="button" className="ps-quiet" aria-haspopup="dialog" aria-expanded={coloursOpen} onClick={() => setColoursOpen(true)}>
              <ToolIcon name="swatches" size={20} />{legendLabel}
            </button>
          )}
        </div>
        {scenesOpen && (
          <div ref={scenesSheet} className="ps-sheet" role="dialog" aria-modal="true" aria-label="Previews" tabIndex={-1}>
            <button type="button" className="ps-x ps-sheet-x" aria-label="Close previews" onClick={closeScenes}><ToolIcon name="x" size={20} /></button>
            <p className="ps-sheet-t">{single ? 'Theme' : 'Previews'}</p>
            {!single && (
              <Tabs scenes={scenes} sceneId={sceneId} orientation="vertical" className="ps-list"
                onScene={(id) => { onScene(id); setScenesOpen(false) }} />
            )}
            {themeInSheet && (
              <div className="ps-sheet-theme">
                {!single && <p className="ps-sheet-h">Scene theme</p>}
                <ThemeSwitch theme={theme} onTheme={(m) => { onTheme(m); setScenesOpen(false) }} />
              </div>
            )}
          </div>
        )}
        {coloursOpen && (
          <div ref={coloursSheet} className="ps-sheet" role="dialog" aria-modal="true" aria-label={legendTitle || 'Colours'} tabIndex={-1}>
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
    <div className={`ps ps--${layout}${inline ? ' ps--inline' : ''}`}>
      {layout === 'tabs' && !inline && (
        <div className="ps-head">
          <h2 className="ps-title">{title}</h2>
          <button type="button" className="ps-x" aria-label="Close preview" onClick={onClose}><ToolIcon name="x" size={20} /></button>
        </div>
      )}
      <div className="ps-canvas">
        <div className="ps-bar">
          {layout === 'tabs' && !single && <Tabs scenes={scenes} sceneId={sceneId} orientation="horizontal" className="ps-tabs" onScene={onScene} />}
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
          {!inline && (
            <div className="ps-rail-head">
              <h2 className="ps-title">{title}</h2>
              <button type="button" className="ps-x" aria-label="Close preview" onClick={onClose}><ToolIcon name="x" size={20} /></button>
            </div>
          )}
          {!single && <p className="ps-rail-h">{railHeading}</p>}
          {!single && <Tabs scenes={scenes} sceneId={sceneId} orientation="vertical" className="ps-list" onScene={onScene} />}
          {extra}
          {note && <p className="ps-note">{note}</p>}
        </aside>
      )}
    </div>
  )
}
