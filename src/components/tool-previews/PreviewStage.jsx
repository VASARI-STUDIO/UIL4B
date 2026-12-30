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
import { SceneShrinkContext } from './sceneShrink.js'
import ToolIcon from '../tool/ToolIcon'
import { useEscapeLayer } from '../palette/escapeLayer'
import useToolSheet from '../../hooks/useToolSheet'
import '../../styles/tool-previews/stage.css'

const PIN_MS = 3000

/** The box round an element's words, or null when it has none or is filled (a button is outlined whole). */
function wordsOf(el) {
  if (!el.textContent.trim() || !/^(transparent|rgba\(.+, 0\))$/.test(getComputedStyle(el).backgroundColor)) return null
  const range = document.createRange()
  range.selectNodeContents(el)
  const r = range.getBoundingClientRect()
  return r.width ? r : null
}
const LEGEND_MAX_H = 92 // two 44 px chip rows and a gap

/** "1280 px wide, shown at 84%" or "390 px wide, actual size". `short`, on a phone: "Shown at 84%", so the number is never cut off. */
export function scaleLabel(scale, size, fill, short = false) {
  if (!size || !scale) return ''
  if (short) return scale >= 0.999 ? 'Actual size' : `Shown at ${Math.round(scale * 100)}%`
  const dims = fill ? `${size.width} px wide` : `${size.width} × ${size.height} px`
  return `${dims}${scale >= 0.999 ? ', actual size' : `, shown at ${Math.round(scale * 100)}%`}`
}

function Tabs({ scenes, sceneId, onScene, orientation, className, indexKeys }) {
  const uid = useId()
  const listRef = useRef(null)
  // The open scene's row is whole in the list, also when a press landed on the part that showed.
  const keyed = Boolean(indexKeys)
  useEffect(() => {
    if (keyed) listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [keyed, sceneId])
  // `indexKeys` (index layout only): each option carries its colour key and second line, and a scene
  // that starts a new `group` gets a label first. The label is a child of the tablist, not a tab,
  // and each tab in the group points at it with aria-describedby.
  const groupId = (g) => `${uid}-g-${String(g).replace(/\W+/g, '-')}`
  const onKeyDown = (e) => {
    const vertical = orientation === 'vertical'
    const grid = orientation === 'grid'
    const prev = vertical ? 'ArrowUp' : 'ArrowLeft'
    const next = vertical ? 'ArrowDown' : 'ArrowRight'
    let i = scenes.findIndex((s) => s.id === sceneId)
    if (e.key === next) i = Math.min(i + 1, scenes.length - 1)
    else if (e.key === prev) i = Math.max(i - 1, 0)
    else if (grid && e.key === 'ArrowDown') i = Math.min(i + 2, scenes.length - 1)
    else if (grid && e.key === 'ArrowUp') i = Math.max(i - 2, 0)
    else if (e.key === 'Home') i = 0
    else if (e.key === 'End') i = scenes.length - 1
    else return
    e.preventDefault()
    const id = scenes[i].id
    onScene(id)
    e.currentTarget.querySelector(`[data-scene-id="${id}"]`)?.focus()
  }
  return (
    <div ref={listRef} role="tablist" aria-label="Previews" aria-orientation={orientation === 'grid' ? undefined : orientation} className={className} onKeyDown={onKeyDown}>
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
                aria-busy={s.mark === 'wait' || undefined}
                aria-describedby={s.group ? groupId(s.group) : undefined}
                tabIndex={on ? 0 : -1}
                className={on ? 'ps-tab is-on' : 'ps-tab'}
                onClick={(e) => { onScene(s.id); e.currentTarget.scrollIntoView({ block: 'nearest' }) }}
              >
                {indexKeys.renderKey && <span className="ps-key" aria-hidden="true">{indexKeys.renderKey(s, indexKeys.size || 'list')}</span>}
                <span className="ps-tab-t">
                  <span className="ps-tab-n">{s.name}{s.mark === 'locked' && <span className="ps-tab-pro"><ToolIcon name="lock-simple" size={12} />Pro</span>}</span>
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

function ThemeSwitch({ theme, onTheme, label }) {
  const seg = (
    <div className="ps-seg" role="group" aria-label="Preview theme">
      {['light', 'dark'].map((m) => (
        <button key={m} type="button" aria-pressed={theme === m} onClick={() => onTheme(m)}>
          {m === 'light' ? 'Light' : 'Dark'}
        </button>
      ))}
    </div>
  )
  // `label`: what the switch changes, for a tool where it is not the scene itself.
  return label ? <div className="ps-theme"><span className="ps-theme-l" aria-hidden="true">{label}</span>{seg}</div> : seg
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
    // The chip face loads late and changes the chip widths: fit again once fonts are ready.
    let live = true
    document.fonts?.ready.then(() => { if (live) fit() })
    const late = () => { if (live) fit() }
    document.fonts?.addEventListener?.('loadingdone', late)
    const stopFonts = () => { live = false; document.fonts?.removeEventListener?.('loadingdone', late) }
    if (typeof ResizeObserver === 'undefined') return () => { stopFonts(); el.removeEventListener('scroll', edges) }
    const ro = new ResizeObserver(fit)
    ro.observe(el.parentElement)
    return () => { stopFonts(); ro.disconnect(); el.removeEventListener('scroll', edges) }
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
function LegendMore({ legend, active, onTrace, title, label, noun, keepWhere = 0, button }) {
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
      chips.classList.remove('is-compact', 'is-tight')
      let n = take()
      if (n < els.length && !(keepWhere && n >= keepWhere)) { // keepWhere: this many chips with where-text beat all of them without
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
      // One name always shows: in a very narrow row it shortens with an ellipsis instead of leaving only "+N more".
      const tight = n === 0 && els.length > 0
      chips.classList.toggle('is-tight', tight)
      if (tight) { chips.classList.add('is-compact'); n = 1 }
      els.forEach((c, i) => { c.hidden = i >= n })
      setCount(n)
    }
    fit()
    // The ratio face loads late and changes the chip widths: measure again once fonts are ready.
    let live = true
    document.fonts?.ready.then(() => { if (live) fit() })
    const late = () => { if (live) fit() }
    document.fonts?.addEventListener?.('loadingdone', late)
    if (typeof ResizeObserver === 'undefined') return () => { live = false; document.fonts?.removeEventListener?.('loadingdone', late) }
    const ro = new ResizeObserver(fit)
    ro.observe(row)
    // A chip must never clip: if the strip is ever narrower than its chips, measure again.
    const guard = new ResizeObserver(() => { if (chips.scrollWidth > chips.clientWidth + 1) fit() })
    guard.observe(chips)
    return () => { live = false; ro.disconnect(); guard.disconnect(); document.fonts?.removeEventListener?.('loadingdone', late) }
  }, [legend, keepWhere, button])

  // The popover opens beside its button, then slides inside the card if it would leave it.
  useLayoutEffect(() => {
    const pop = popRef.current
    if (!open || !pop) return
    const card = pop.closest('.ps')?.getBoundingClientRect()
    if (!card) return
    pop.style.left = '0px'
    const r0 = pop.getBoundingClientRect()
    const edge = 8
    let dx = 0
    if (r0.right > card.right - edge) dx = card.right - edge - r0.right
    if (r0.left + dx < card.left + edge) dx = card.left + edge - r0.left
    pop.style.left = `${dx}px`
  }, [open])

  // `button`: no chips, one button with these words that lists them all.
  const rest = button ? legend : legend.slice(count)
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
      {!button && <div ref={chipsRef} className="ps-chips">
        <LegendChips legend={legend} active={active} onTrace={onTrace} showWhere hiddenFrom={count} />
      </div>}
      <span ref={probeRef} className="ps-more ps-more-probe" aria-hidden="true">+9 more</span>
      {rest.length > 0 && (
        <div className="ps-more-wrap">
          <button ref={moreRef} type="button" className="ps-more" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {tracedHidden && <s style={{ background: tracedHidden.swatch || tracedHidden.colour }} />}
            {button ? (tracedHidden?.name || button) : `+${rest.length} more`}
          </button>
          {open && (
            <div ref={popRef} className="ps-pop" role="dialog" aria-label={button ? label : `More ${noun.toLowerCase()}`}>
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

/** Marks a phone bar whose last item large text has pushed to a second row, so stage.css can line it up on the left.
 *  The mark never changes what wraps, so it cannot chase itself. */
function markTwoRows(bar) {
  if (!bar || typeof ResizeObserver === 'undefined') return undefined
  const check = () => {
    const shown = [...bar.children].filter((el) => el.offsetHeight > 4)   // not the words kept for screen readers
    const [first, last] = [shown[0], shown[shown.length - 1]]
    bar.toggleAttribute('data-two', shown.length > 1 && last.offsetTop >= first.offsetTop + first.offsetHeight)
  }
  const watch = new ResizeObserver(check)
  watch.observe(bar)
  for (const el of bar.children) watch.observe(el)
  return () => watch.disconnect()
}

/**
 * @param {object} props
 * @param {string} [props.title] the heading ("Preview")
 * @param {() => void} props.onClose
 * @param {'rail'|'tabs'|'phone'|'index'} props.layout
 * @param {{id: string, name: string, short?: string, hint?: string}[]} props.scenes
 * @param {string} props.sceneId
 * @param {(id: string) => void} props.onScene
 * @param {'light'|'dark'} props.theme
 * @param {(theme: string) => void} props.onTheme
 * @param {string} [props.checkLabel] names the check toggle; defaults to "Show roles"
 * @param {boolean} [props.defaultCheck] the check starts on (uncontrolled); defaults to false
 * @param {boolean} [props.traceOnCheck] true by default: turning the check on traces the first legend
 *   colour at once. False: the check shows the scene's own notes only, and a ring and tag appear
 *   only once someone taps a legend chip (tap the same chip again to clear it).
 * @param {boolean} [props.pinSetsCheck] true by default: pinning a legend chip also turns the check on. False: a
 *   pin stands on its own (the ring and footer count show while pinned) and the check toggle drives only the host's marks.
 * @param {boolean} [props.pinHolds] with pinSetsCheck and traceOnCheck: a pin stays until it is pressed again
 *   (which turns the check off), on phones too. The check opens on the legend entry marked `lead`, if there is one.
 * @param {number} [props.ringsEnd] px at the stage's foot the host covers: a ring that reaches it closes there, and one that starts there is not drawn
 * @param {boolean} [props.check] the check's state, when the host owns it (pair with onCheckChange)
 * @param {(on: boolean) => void} [props.onCheckChange] called whenever the check turns on or off
 * @param {{key: string, label?: string, node: import('react').ReactNode}[]} props.panes one scene, or
 *   two for a comparison (no roles layer then)
 * @param {{width: number, height: number}} props.viewport the scene's logical size
 * @param {boolean} [props.fill] the scene fills the stage height
 * @param {string} [props.railHeading] the small heading over the scene list
 * @param {string} [props.legendTitle]
 * @param {string} [props.legendButton] index layout: one button with these words that lists every part, in place of the chips
 * @param {number} [props.legendKeepWhere] index layout: keep the where-text on the chips while at least this many fit (the rest fold into "+N more") instead of dropping it to fit more
 * @param {string} [props.flagShort] index layout: the short text the ok flag takes under 1024px (default "Pass as text")
 * @param {boolean} [props.legendFold] the tablet and desktop footer keeps its legend on one row and folds
 *   the chips that do not fit into a "+N more" popover (as the index layout does), instead of scrolling it
 * @param {{key: string, name: string, colour?: string, swatch?: string, ratio?: string|null, tagName?: string, hex?: string, lead?: boolean, hug?: boolean, flag?: {tone: 'error'|'ok', icon?: string, text: string}}[]} [props.legend]
 *   `hug`: a kind of text, so its rings go round the words and not the whole block; `flag`: this row's own
 *   result, which a phone's footer gives while the row is traced (its list is in a sheet, out of sight)
 * @param {{tone: 'error'|'ok', text: string}|string|null} [props.flag] the footer result; a bare
 *   string is an error. The ok tone shows a check icon in the ok colour.
 * @param {string} [props.legendCloseLabel] the name of the phone legend sheet's X
 * @param {boolean} [props.moreBand] the "More below" cue keeps clear of the scene on a phone held sideways too
 * @param {boolean} [props.themes] true by default; false hides the theme switch, for a scene with one light
 * @param {import('react').ReactNode} [props.cover] shown in place of the scene (a locked scene, or one still
 *   loading). The theme and device switches and the scale label go with the scene.
 * @param {import('react').ReactNode} [props.overlay] drawn over the scene inside the scaled stage
 *   (rings, tags, fix buttons); pointer events are on for its children only
 * @param {import('react').ReactNode} [props.footerActions] the left of the footer row (a "Copy CSS"
 *   button); on phones it moves into the dock when a 44 px control fits, otherwise it is hidden
 * @param {import('react').ReactNode} [props.dockAction] phones: one small host control between the scene picker and the legend button, whatever else the dock holds
 * @param {string} [props.legendLabel] the phone dock button that opens the legend (default "Colours")
 * @param {boolean} [props.inline] no dialog title, no close button, no scrim: the stage fills its parent
 * @param {import('react').ReactNode} [props.footerNote] one plain line after the footer trace (index layout, desktop;
 *   on a phone it joins the Colours sheet). Adds no row and no live region.
 * @param {string} [props.note] the line under the rail
 * @param {boolean} [props.noteWithScenes] phones: `note` sits in the scenes sheet, not the legend's
 * @param {import('react').ReactNode} [props.extra] a host action (a "Use" button) under the rail
 * @param {string} props.sceneName the open scene's name, for the phone picker
 * @param {string} [props.subtitle] index layout: one line after the title (hidden below 1024px)
 * @param {(scene: object, size: 'list') => import('react').ReactNode} [props.renderKey] index layout: a scene's colour key;
 *   scenes may also carry `group` and `line2`, and legend entries `where`
 * @param {{kind: 'browser', address: string}} [props.frame] index layout, desktop device: a 36 px browser bar above the scene
 * @param {'light'|'dark'} [props.siteTheme] the site's theme, to tell whether the scene theme differs; read
 *   from the page when not given
 */
export default function PreviewStage({
  // The phone header's own title, when the scene is already named in the dock, and a word beside Light and Dark.
  phoneTitle,
  themeLabel,
  title = 'Preview', onClose, layout, scenes, sceneId, onScene, theme, onTheme, checkLabel = 'Show roles',
  defaultCheck = false, traceOnCheck = true, pinSetsCheck = true, pinHolds = false, ringsEnd = 0, flagShort = 'Pass as text', footerNote, check, onCheckChange, overlay, footerActions, dockAction, inline = false, legendLabel = 'Colours',
  panes, viewport, fill = true, railHeading = 'Scenes', legendTitle, legend = [], flag, note, noteWithScenes, moreBand = false, legendCloseLabel = 'Close colours', extra, sceneName, siteTheme,
  subtitle, renderKey, devices, device, onDevice, medium, phoneFrame = false, legendFold = false, legendKeepWhere = 0, legendButton, frame, cover, themes = true, traceNamed = false,
}) {
  const phone = layout === 'phone'
  const index = layout === 'index'
  // One scene: no tabs, no list. On an inline phone the picker becomes "Theme" and opens the theme group alone.
  const single = scenes.length < 2
  const site = siteTheme || (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light')
  const themeInSheet = phone && inline
  // A scene's `short` (its name, or the first words of it) is all the phone dock shows: the ", Dark" or ", Light"
  // ending, which would not fit, stays in the button's accessible name and the sheet.
  const short = phone ? scenes.find((s) => s.id === sceneId)?.short : undefined
  const otherTheme = themeInSheet && theme !== site ? `, ${theme === 'dark' ? 'Dark' : 'Light'}` : ''
  const pickLabel = single ? 'Theme' : short || `${sceneName}${otherTheme}`
  const pickName = short && !single ? `${sceneName}${otherTheme}` : undefined
  const showPicker = !single || themeInSheet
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
  // Opt-in: `devices` (Desktop / Phone), the chosen `device` and `onDevice`; `medium` is shown as
  // text where a scene has only one. A phone device keeps the scene at actual size, scrolling.
  const keyed = typeof renderKey === 'function'
  // Keyed scene sheet: a grid only pays off when a group holds two or more scenes; otherwise full-width rows.
  const rowsOnly = keyed && scenes.some((s) => s.group) && scenes.every((s, _, all) => all.filter((o) => o.group === s.group).length < 2)
  // `phoneFrame`: a one-device scene with no switch (the Palette card) still takes the 390 px phone frame.
  const devicePhone = (Boolean(devices) || phoneFrame) && device === 'phone'
  const frameFill = fill && (!narrowIndex || devicePhone)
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
  const [shrink, setShrink] = useState(1)
  const [rings, setRings] = useState({ boxes: [], count: 0, foot: 0 })
  const [scenesOpen, setScenesOpen] = useState(false)
  const [coloursOpen, setColoursOpen] = useState(false)
  const panesRef = useRef(null)
  const pinTimer = useRef(0)
  const scenesBtn = useRef(null)
  const coloursBtn = useRef(null)
  const scenesSheet = useRef(null)
  const moreBtn = useRef(null)
  const moreSheet = useRef(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const coloursSheet = useRef(null)

  const onScale = useCallback((scale, size) => {
    setMeasure((prev) => (prev.scale === scale && prev.size?.width === size.width && prev.size?.height === size.height ? prev : { scale, size }))
  }, [])

  const lead = legend.find((r) => r.lead)
  const traced = ((picked || !lead) && legend.find((r) => r.key === role)) || lead || legend[0]
  const showing = !compare && traced && (pinSetsCheck ? rolesOn && (traceOnCheck || picked) : picked || (rolesOn && traceOnCheck))

  // The ring layer: one box per element the traced colour paints, measured from the scaled scene.
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const el = panesRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(() => setTick((n) => n + 1))
    ro.observe(el)
    // The stage scrolls inside the panes (by hand, or when a pin brings a low element into view):
    // scroll does not bubble, so one capture listener sees whichever descendant scrolls. One frame
    // at most is pending, so a smooth scroll leaves the ring on its element when it ends.
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = window.requestAnimationFrame(() => { raf = 0; setTick((n) => n + 1) })
    }
    el.addEventListener('scroll', onScroll, { passive: true, capture: true })
    return () => {
      ro.disconnect()
      el.removeEventListener('scroll', onScroll, { capture: true })
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [])
  useLayoutEffect(() => {
    const host = panesRef.current
    if (!showing || !host) { setRings((r) => (r.boxes.length || r.count ? { boxes: [], count: 0, foot: 0 } : r)); return }
    const hr = host.getBoundingClientRect()
    const nodes = [...host.querySelectorAll('.tp-viewport [data-role]')]
      // A node a media query hides (a phone-only copy at 1440) is not a place the colour is used.
      .filter((n) => n.dataset.role.split(' ').includes(traced.key) && n.getClientRects().length > 0)
    const boxes = nodes.map((n) => {
      const r = (traced.hug && wordsOf(n)) || n.getBoundingClientRect()
      // A scene may set --ps-ring-pad (px, on its root) to hold the ring further off its content.
      const pad = parseFloat(getComputedStyle(n).getPropertyValue('--ps-ring-pad')) || 3
      return { left: r.left - hr.left - pad, top: r.top - hr.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }
    }).filter((b) => b.width > 6 && b.height > 6)
    const stage = host.querySelector('.tp-stage')
    const end = ringsEnd && stage ? stage.getBoundingClientRect().bottom - hr.top - ringsEnd : Infinity
    // The "More below" band sits under the stage: the layer ends where the scene does, so no ring crosses it.
    const foot = stage ? Math.max(0, Math.round(hr.bottom - stage.getBoundingClientRect().bottom)) : 0
    const next = { boxes: boxes.filter((b) => b.top < end - 8).map((b) => (b.top + b.height > end ? { ...b, height: end - b.top } : b)), count: nodes.length, foot }
    setRings((r) => (JSON.stringify(r) === JSON.stringify(next) ? r : next))
  }, [showing, traced, sceneId, theme, measure, tick, panes, ringsEnd])

  // Where the traced colour is used. It is printed in the footer, never over the scene, and the
  // polite live region announces it when the selection changes.
  // On a phone the legend is folded away, so the visible text names what is traced ("Primary · 2 places"); the name may
  // end in an ellipsis, the count never does. Desktop shows the count only, beside the pressed chip.
  const traceLine = (live, named) => (
    <span className="ps-trace" role={live ? 'status' : undefined}>
      {showing && (
        <>
          <span className="ps-vh">{traced.tagName || traced.name} {rings.count ? `used in ${rings.count} ${rings.count === 1 ? 'place' : 'places'}` : 'is not used in this scene'}</span>
          <span className="ps-tr-vis" aria-hidden="true">
            {named && <span className="ps-tr-n">{traced.tagName || traced.name}</span>}
            <span className="ps-tr-c">{named ? '· ' : ''}{rings.count ? `${rings.count} ${rings.count === 1 ? 'place' : 'places'}` : 'Not used'}</span>
          </span>
        </>
      )}
    </span>
  )

  useEffect(() => () => window.clearTimeout(pinTimer.current), [])

  const trace = (key) => {
    window.clearTimeout(pinTimer.current)
    if (!traceOnCheck && picked && showing && key === role) { setPicked(false); return }
    if (pinHolds && showing && key === traced.key) { setPicked(false); setRolesOn(false); setColoursOpen(false); return }
    setPicked(true)
    setRole(key)
    if (pinSetsCheck) setRolesOn(true)
    if (phone) {
      setColoursOpen(false)
      if (pinSetsCheck && !pinHolds) pinTimer.current = window.setTimeout(() => setRolesOn(false), PIN_MS)
    }
  }

  const closeScenes = useCallback(() => setScenesOpen(false), [])
  const closeColours = useCallback(() => setColoursOpen(false), [])
  useEscapeLayer(scenesOpen, closeScenes)
  useEscapeLayer(coloursOpen, closeColours)
  const closeMore = useCallback(() => setMoreOpen(false), [])
  useEscapeLayer(moreOpen, closeMore)
  useToolSheet(moreOpen && phone, closeMore, { ref: moreSheet, escape: false })
  const moreWas = useRef(false)
  useEffect(() => {
    if (moreOpen) moreSheet.current?.querySelector('button.ps-tog, .ps-seg button')?.focus()
    else if (moreWas.current) moreBtn.current?.focus()
    moreWas.current = moreOpen
  }, [moreOpen])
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

  const drawn = measure.scale * shrink
  const label = cover ? null : scaleLabel(drawn, measure.size, fill, phone)
  const sceneLine2 = scenes.find((s) => s.id === sceneId)?.line2
  const first = panes[0]

  const stage = cover ? (
    <div className="ps-panes ps-cover" role="tabpanel" aria-label={sceneName}>{cover}</div>
  ) : (
    <div
      ref={panesRef}
      className={`${compare ? 'ps-panes is-compare' : 'ps-panes'}${devicePhone && !phone ? ' is-device-phone' : ''}`}
      role="tabpanel"
      aria-label={sceneName}
    >
      {panes.map((p) => (
        <section key={p.key} className="ps-pane" aria-label={p.label || undefined}>
          {p.label && <p className="ps-pane-l">{p.label}</p>}
          <div className="ps-pane-stage">
            {frame?.kind === 'browser' && index && !devicePhone && !compare && (
              <div className="ps-browser" aria-hidden="true"><i className="ps-browser-nav" /><span className="ps-browser-url">{frame.address}</span></div>
            )}
            <SceneFrame
              bare
              scroll={phone || devicePhone}
              fit="width"
              fill={frameFill}
              moreBand={index || moreBand}
              viewport={viewport}
              label={`${sceneName} preview`}
              onScale={p === first ? onScale : undefined}
              resetKey={sceneId}
            >
              {p === first ? <SceneShrinkContext.Provider value={setShrink}>{p.node}</SceneShrinkContext.Provider> : p.node}
            </SceneFrame>
          </div>
        </section>
      ))}
      {showing && (
        <div className="ps-rings" style={{ bottom: rings.foot }} aria-hidden="true">
          {rings.boxes.map((b, i) => <i key={i} className="ps-ring" style={b} />)}
        </div>
      )}
      {overlay && <div className="ps-overlay">{overlay}</div>}
    </div>
  )

  const roleToggle = checkLabel && !compare && (
    <button type="button" className="ps-tog" aria-pressed={rolesOn} onClick={() => { if (pinSetsCheck) setPicked(false); setRolesOn(!rolesOn) }}>
      <i aria-hidden="true" />{checkLabel}
    </button>
  )

  const deviceSwitch = devices ? (
    <div className="ps-seg" role="group" aria-label="Device">
      {devices.map((d) => (
        <button key={d.id} type="button" aria-pressed={device === d.id} onClick={() => onDevice?.(d.id)}>{d.label}</button>
      ))}
    </div>
  ) : (medium && !compare ? <span className="ps-medium">{medium}</span> : null)

  const rowFlag = !index && showing && traced.flag
  const flagNode = rowFlag ? (
    <span className={rowFlag.tone === 'ok' ? 'ps-flag is-ok' : 'ps-flag'}><ToolIcon name={rowFlag.icon || 'warning'} size={16} />{rowFlag.text}</span>
  ) : flagObj && !compare && (
    <span className={flagObj.tone === 'ok' ? 'ps-flag is-ok' : 'ps-flag'}>
      <ToolIcon name={flagObj.icon || (flagObj.tone === 'ok' ? 'check' : 'warning')} size={16} />{index && flagObj.tone === 'ok' ? <span className="ps-flag-t"><span className="ps-flag-full">{flagObj.text}</span><span className="ps-flag-short" aria-hidden="true">{flagShort}</span></span> : flagObj.text}
    </span>
  )

  if (index) {
    return (
      <div className="ps ps--index">
        <div className="ps-head">
          <h2 className="ps-title">{title}</h2>
          {subtitle && <span className="ps-sub">{subtitle}</span>}
          <span className="ps-sp" />
          {deviceSwitch}
          {roleToggle}
          {!cover && themes && <ThemeSwitch theme={theme} onTheme={onTheme} label={themeLabel} />}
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
              <LegendMore legend={legend} active={showing ? traced.key : null} onTrace={trace} title={legendTitle} label={legendTitle || 'Legend'} noun={legendLabel} keepWhere={legendKeepWhere} button={legendButton} />
            )}
            {(compare || legend.length === 0) ? <span className="ps-sp" /> : traceLine(true, traceNamed)}
            {footerNote && <span className="ps-fnote">{footerNote}</span>}
            {flagNode}
            <span className="ps-label" data-scale-label>{label}</span>
          </div>
        </div>
        <button type="button" className="ps-x ps-x--head" aria-label="Close preview" onClick={onClose}><ToolIcon name="x" size={20} /></button>
      </div>
    )
  }

  const folded = legendFold && !phone
  const footer = (
    <div className="ps-foot">
      {footerActions && !phone && <div className="ps-acts">{footerActions}</div>}
      {!compare && legend.length > 0 && (folded
        ? <LegendMore legend={legend} active={showing ? traced.key : null} onTrace={trace} title={legendTitle} label={legendTitle || 'Legend'} noun={legendLabel} />
        : <Legend legend={legend} active={showing ? traced.key : null} onTrace={trace} title={legendTitle} label={legendTitle || 'Legend'} />
      )}
      {compare || legend.length === 0 ? <span className="ps-sp" /> : traceLine(true, traceNamed)}
      {flagNode}
      <span className="ps-label" data-scale-label>{label}</span>
    </div>
  )

  if (phone) {
    return (
      <div className={`${inline ? 'ps ps--phone ps--inline' : 'ps ps--phone'}${keyed ? ' ps--keyed' : ''}`}>
        {!inline && (
          <div className="ps-head">
            <button type="button" className="ps-x" aria-label="Close preview" onClick={onClose}><ToolIcon name="x" size={20} /></button>
            <div className="ps-head-in">
              {phoneTitle ? <h2 className="ps-title ps-title--keyed"><b>{phoneTitle}</b></h2> : keyed ? (
                compare ? (
                  <h2 className="ps-title ps-title--keyed ps-title--stack">
                    <b>{title}</b><small>{sceneName}</small>
                  </h2>
                ) : (
                  <h2 className="ps-title ps-title--keyed">
                    <span className="ps-vh">{title}: </span><b>{sceneName}</b>{sceneLine2 && <small>{sceneLine2}</small>}
                  </h2>
                )
              ) : <h2 className="ps-title">{title}</h2>}
              {!cover && themes && <ThemeSwitch theme={theme} onTheme={onTheme} label={themeLabel} />}
            </div>
            {keyed && devices && (
              <button ref={moreBtn} type="button" className="ps-x" aria-label="More" aria-haspopup="dialog" aria-expanded={moreOpen} onClick={() => setMoreOpen(true)}>
                <ToolIcon name="dots-three" size={20} />
              </button>
            )}
          </div>
        )}
        {stage}
        <div className="ps-info" role="status" ref={markTwoRows}>
          <span data-scale-label>{label}</span>
          {compare || legend.length === 0 ? <span className="ps-sp" /> : traceLine(false, true)}
          {flagNode}
        </div>
        <div className={keyed && hasColours ? 'ps-dock ps-dock--2' : 'ps-dock'} ref={markTwoRows}>
          {showPicker && (
            <button ref={scenesBtn} type="button" className="ps-pick" aria-haspopup="dialog" aria-expanded={scenesOpen} onClick={() => setScenesOpen(true)}
              aria-label={keyed ? `Scene: ${sceneName}. Change scene` : pickName}>
              {keyed && <span className="ps-key ps-key--dock" aria-hidden="true">{renderKey(scenes.find((s) => s.id === sceneId) || scenes[0], 'dock')}</span>}
              <span className="ps-pick-n">{keyed ? sceneName : pickLabel}</span><ToolIcon name="caret-up-down" size={16} />
            </button>
          )}
          {dockAction}
          {dockActions && <div className="ps-dock-act">{footerActions}</div>}
          {dockCheck && (
            <button type="button" className="ps-tog" aria-pressed={rolesOn} onClick={() => setRolesOn(!rolesOn)}>
              <i aria-hidden="true" />{checkLabel}
            </button>
          )}
          {hasColours && (
            <button ref={coloursBtn} type="button" className="ps-quiet" aria-haspopup="dialog" aria-expanded={coloursOpen} onClick={() => setColoursOpen(true)}>
              {keyed
                ? <span className="ps-swatches" aria-hidden="true">{legend.slice(0, 5).map((r) => <s key={r.key} style={{ background: r.swatch || r.colour }} />)}</span>
                : <ToolIcon name="swatches" size={20} />}{legendLabel}
            </button>
          )}
        </div>
        {scenesOpen && (
          <div ref={scenesSheet} className="ps-sheet" role="dialog" aria-modal="true" aria-label="Previews" tabIndex={-1}>
            <button type="button" className="ps-x ps-sheet-x" aria-label="Close previews" onClick={closeScenes}><ToolIcon name="x" size={20} /></button>
            <p className="ps-sheet-t">{single ? 'Theme' : 'Previews'}</p>
            {!single && (keyed && scenes.some((s) => s.group) && !rowsOnly ? (
              <Tabs scenes={scenes} sceneId={sceneId} orientation="grid" className="ps-list ps-grid"
                onScene={(id) => { onScene(id); setScenesOpen(false) }} indexKeys={{ renderKey, size: 'card' }} />
            ) : (
              <Tabs scenes={scenes} sceneId={sceneId} orientation="vertical" className={rowsOnly ? 'ps-list ps-rows' : 'ps-list'}
                onScene={(id) => { onScene(id); setScenesOpen(false) }} indexKeys={rowsOnly ? { renderKey, size: 'card' } : undefined} />
            ))}
            {themeInSheet && (
              <div className="ps-sheet-theme">
                {!single && <p className="ps-sheet-h">Scene theme</p>}
                <ThemeSwitch theme={theme} onTheme={(m) => { onTheme(m); setScenesOpen(false) }} />
              </div>
            )}
            {noteWithScenes && note && <p className="ps-note">{note}</p>}
          </div>
        )}
        {moreOpen && keyed && devices && (
          <div ref={moreSheet} className="ps-sheet" role="dialog" aria-modal="true" aria-label="More" tabIndex={-1}>
            <button type="button" className="ps-x ps-sheet-x" aria-label="Close more" onClick={closeMore}><ToolIcon name="x" size={20} /></button>
            <p className="ps-sheet-t">More</p>
            {roleToggle && (
              <div className="ps-more-row">
                <button type="button" className="ps-tog" aria-pressed={rolesOn} onClick={() => { if (pinSetsCheck) setPicked(false); setRolesOn(!rolesOn); setMoreOpen(false) }}>
                  <i aria-hidden="true" />{checkLabel}
                </button>
              </div>
            )}
            <div className="ps-more-row">
              <span className="ps-more-l">Device</span>
              {deviceSwitch}
            </div>
          </div>
        )}
        {coloursOpen && (
          <div ref={coloursSheet} className="ps-sheet" role="dialog" aria-modal="true" aria-label={legendTitle || 'Colours'} tabIndex={-1}>
            <button type="button" className="ps-x ps-sheet-x" aria-label={legendCloseLabel} onClick={closeColours}><ToolIcon name="x" size={20} /></button>
            <p className="ps-sheet-t">{legendTitle}</p>
            <div className="ps-sheet-chips"><LegendChips legend={legend} active={showing ? traced.key : null} onTrace={trace} showWhere /></div>
            {footerNote && <p className="ps-note">{footerNote}</p>}
            {!noteWithScenes && note && <p className="ps-note">{note}</p>}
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
