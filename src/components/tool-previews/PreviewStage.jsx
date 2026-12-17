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
// info line, and a bottom bar with a scene picker and Colours), and `index` (opt-in, 768px and up: a
// full-width header, the scene list on the left with colour keys, the stage in a well, and a one-row
// legend that folds overflow into a "+N more" popover).
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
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

function Tabs({ scenes, sceneId, onScene, orientation, className, indexKeys }) {
  const uid = useId()
  // `indexKeys` (index layout only): each option carries its colour key and second line, and a scene
  // that starts a new `group` gets a label first. The label is a child of the tablist, not a tab,
  // and each tab in the group points at it with aria-describedby.
  const groupId = (g) => `${uid}-g-${String(g).replace(/\W+/g, '-')}`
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
      {scenes.map((s, i) => {
        const on = s.id === sceneId
        if (indexKeys) {
          const label = s.group && s.group !== scenes[i - 1]?.group
          return (
            <Fragment key={s.id}>
              {label && <div className="ps-glabel" id={groupId(s.group)} aria-hidden="true">{s.group}</div>}
              <button
                type="button"
                role="tab"
                id={`${uid}-${s.id}`}
                data-scene-id={s.id}
                aria-selected={on}
                aria-describedby={s.group ? groupId(s.group) : undefined}
                tabIndex={on ? 0 : -1}
                className={on ? 'ps-tab is-on' : 'ps-tab'}
                onClick={() => onScene(s.id)}
              >
                {indexKeys.renderKey && <span className="ps-key" aria-hidden="true">{indexKeys.renderKey(s, 'list')}</span>}
                <span className="ps-tab-t">
                  <span className="ps-tab-n">{s.name}</span>
                  {s.line2 && <small className="ps-tab-2">{s.line2}</small>}
                </span>
              </button>
            </Fragment>
          )
        }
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

function LegendChips({ legend, active, onTrace, showWhere = false, hiddenFrom = Infinity }) {
  return (
    <>
      {legend.map((r, i) => (
        <button
          key={r.key}
          type="button"
          className={active === r.key ? 'ps-lg is-on' : 'ps-lg'}
          aria-pressed={active === r.key}
          hidden={i >= hiddenFrom}
          onClick={() => onTrace(r.key)}
        >
          <s style={{ background: r.swatch || r.colour }} />
          <span>{r.name}</span>
          {showWhere && r.where && <i>{r.where}</i>}
          {r.ratio && <em>{r.ratio}</em>}
        </button>
      ))}
    </>
  )
}

// The index layout's legend: always one row. Every chip is measured once per legend change and per
// resize; the chips that do not fit are hidden (out of the tab order too) and listed in a "More
// colours" popover behind a "+N more" button. Tracing never re-measures.
function LegendMore({ legend, active, onTrace, title, label, noun }) {
  const rowRef = useRef(null)
  const chipsRef = useRef(null)
  const titleRef = useRef(null)
  const probeRef = useRef(null)
  const moreRef = useRef(null)
  const popRef = useRef(null)
  const [count, setCount] = useState(legend.length)
  const [open, setOpen] = useState(false)
  const wasOpen = useRef(false)

  useLayoutEffect(() => {
    const row = rowRef.current
    const chips = chipsRef.current
    if (!row || !chips) return undefined
    const fit = () => {
      const els = [...chips.children]
      els.forEach((c) => { c.hidden = false })
      const gap = 2
      const widths = els.map((c) => c.offsetWidth)
      const titleW = titleRef.current && titleRef.current.offsetParent ? titleRef.current.offsetWidth + 16 : 0
      const moreW = (probeRef.current?.offsetWidth || 0) + 16
      const room = row.clientWidth - titleW - 8 // 8: the chip strip's focus-ring padding
      const sum = (n) => widths.slice(0, n).reduce((a, w) => a + w, 0) + gap * Math.max(0, n - 1)
      const take = () => {
        let k = els.length
        if (sum(k) > room) {
          k = els.length - 1
          while (k > 0 && sum(k) > room - moreW) k -= 1
        }
        return k
      }
      // A chip gives up its "used here" text before it gives up its place in the row.
      chips.classList.remove('is-compact')
      let n = take()
      if (n < els.length) {
        const full = n
        chips.classList.add('is-compact')
        els.forEach((c, i) => { widths[i] = c.offsetWidth })
        n = take()
        if (n <= full) {
          chips.classList.remove('is-compact')
          els.forEach((c, i) => { widths[i] = c.offsetWidth })
          n = full
        }
      }
      els.forEach((c, i) => { c.hidden = i >= n })
      setCount(n)
    }
    fit()
    // The ratio face loads late and changes the chip widths: measure again once fonts are ready.
    let live = true
    document.fonts?.ready.then(() => { if (live) fit() })
    if (typeof ResizeObserver === 'undefined') return () => { live = false }
    const ro = new ResizeObserver(fit)
    ro.observe(row)
    return () => { live = false; ro.disconnect() }
  }, [legend])

  const rest = legend.slice(count)
  const close = useCallback(() => setOpen(false), [])
  useEscapeLayer(open, close)
  useEffect(() => {
    if (open) popRef.current?.querySelector('button')?.focus()
    else if (wasOpen.current) moreRef.current?.focus()
    wasOpen.current = open
  }, [open])
  useEffect(() => {
    if (!open) return undefined
    const down = (e) => { if (!popRef.current?.contains(e.target) && !moreRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', down)
    return () => document.removeEventListener('pointerdown', down)
  }, [open])

  const tracedHidden = rest.find((r) => r.key === active)
  return (
    <div ref={rowRef} className="ps-lrow" role="group" aria-label={label}>
      {title && <b ref={titleRef} className="ps-ltitle">{title}</b>}
      <div ref={chipsRef} className="ps-chips">
        <LegendChips legend={legend} active={active} onTrace={onTrace} showWhere hiddenFrom={count} />
      </div>
      <span ref={probeRef} className="ps-more ps-more-probe" aria-hidden="true">+9 more</span>
      {rest.length > 0 && (
        <div className="ps-more-wrap">
          <button ref={moreRef} type="button" className="ps-more" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {tracedHidden && <s style={{ background: tracedHidden.swatch || tracedHidden.colour }} />}
            +{rest.length} more
          </button>
          {open && (
            <div ref={popRef} className="ps-pop" role="dialog" aria-label={`More ${noun.toLowerCase()}`}>
              {rest.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  className={active === r.key ? 'ps-lg is-on' : 'ps-lg'}
                  aria-pressed={active === r.key}
                  onClick={() => { onTrace(r.key); setOpen(false) }}
                >
                  <s style={{ background: r.swatch || r.colour }} />
                  <span>{r.name}</span>
                  {r.where && <i>{r.where}</i>}
                  {r.ratio && <em>{r.ratio}</em>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * @param {object} props
 * @param {string} [props.title] the heading ("Preview")
 * @param {() => void} props.onClose
 * @param {'rail'|'tabs'|'phone'|'index'} props.layout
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
 * @param {string} [props.subtitle] index layout: one line after the title (hidden below 1024px)
 * @param {(scene: object, size: 'list') => import('react').ReactNode} [props.renderKey] index layout: a scene's colour key;
 *   scenes may also carry `group` and `line2`, and legend entries `where`
 */
export default function PreviewStage({
  title = 'Preview', onClose, layout, scenes, sceneId, onScene, theme, onTheme, checkLabel = 'Show roles',
  defaultCheck = false, traceOnCheck = true, check, onCheckChange, overlay, footerActions, inline = false, legendLabel = 'Colours',
  panes, viewport, fill = true, railHeading = 'Scenes', legendTitle, legend = [], flag, note, extra, sceneName,
  subtitle, renderKey,
}) {
  const phone = layout === 'phone'
  const index = layout === 'index'
  const compare = panes.length > 1
  // Index layout below 1024: the scene keeps its own height and sits centred in the frame (see
  // stage.css) instead of growing a blank ground to fill a frame taller than it.
  const [narrowIndex, setNarrowIndex] = useState(() => index && typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(max-width: 1023.98px)').matches)
  useEffect(() => {
    if (!index || !window.matchMedia) return undefined
    const mq = window.matchMedia('(max-width: 1023.98px)')
    const on = () => setNarrowIndex(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [index])
  const frameFill = fill && !narrowIndex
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
              fill={frameFill}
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

  if (index) {
    return (
      <div className="ps ps--index">
        <div className="ps-head">
          <h2 className="ps-title">{title}</h2>
          {subtitle && <span className="ps-sub">{subtitle}</span>}
          <span className="ps-sp" />
          {roleToggle}
          <ThemeSwitch theme={theme} onTheme={onTheme} />
        </div>
        <aside className="ps-ilist">
          {!scenes.some((s) => s.group) && <p className="ps-rail-h">{railHeading}</p>}
          <Tabs scenes={scenes} sceneId={sceneId} orientation="vertical" className="ps-list" onScene={onScene} indexKeys={{ renderKey }} />
          <div className="ps-ifoot">
            {extra}
            {note && <p className="ps-note">{note}</p>}
          </div>
        </aside>
        <div className="ps-main">
          <div className="ps-stagewrap">{stage}</div>
          <div className="ps-foot">
            {!compare && legend.length > 0 && (
              <LegendMore legend={legend} active={showing ? traced.key : null} onTrace={trace} title={legendTitle} label={legendTitle || 'Legend'} noun={legendLabel} />
            )}
            {(compare || legend.length === 0) && <span className="ps-sp" />}
            {flagNode}
            <span className="ps-label" data-scale-label>{label}</span>
          </div>
        </div>
        <button type="button" className="ps-x ps-x--head" aria-label="Close preview" onClick={onClose}><ToolIcon name="x" size={20} /></button>
      </div>
    )
  }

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
        <div className="ps-head">
          {!inline && <button type="button" className="ps-x" aria-label="Close preview" onClick={onClose}><ToolIcon name="x" size={20} /></button>}
          {inline ? <span className="ps-sp" /> : <h2 className="ps-title">{title}</h2>}
          <ThemeSwitch theme={theme} onTheme={onTheme} />
        </div>
        {stage}
        <div className="ps-info" role="status">
          <span data-scale-label>{label}</span>
          <span className="ps-sp" />
          {flagNode}
        </div>
        <div className="ps-dock">
          <button ref={scenesBtn} type="button" className="ps-pick" aria-haspopup="dialog" aria-expanded={scenesOpen} onClick={() => setScenesOpen(true)}>
            <span>{sceneName}</span><ToolIcon name="caret-up-down" size={16} />
          </button>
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
            <p className="ps-sheet-t">Previews</p>
            <Tabs scenes={scenes} sceneId={sceneId} orientation="vertical" className="ps-list"
              onScene={(id) => { onScene(id); setScenesOpen(false) }} />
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
          {!inline && (
            <div className="ps-rail-head">
              <h2 className="ps-title">{title}</h2>
              <button type="button" className="ps-x" aria-label="Close preview" onClick={onClose}><ToolIcon name="x" size={20} /></button>
            </div>
          )}
          <p className="ps-rail-h">{railHeading}</p>
          <Tabs scenes={scenes} sceneId={sceneId} orientation="vertical" className="ps-list" onScene={onScene} />
          {extra}
          {note && <p className="ps-note">{note}</p>}
        </aside>
      )}
    </div>
  )
}
