import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import SnapSlider from '../../SnapSlider'
import ColorPickerPop from '../../ColorPickerPop'
import BoardIcon from './BoardIcon'
import ProPrice from '../../ProPrice'
import { useEscapeLayer } from '../escapeLayer'
import { useNearestMatches } from './useNearestMatches'
import { ownStep } from './ownStep'
import { NEAREST_SYSTEMS } from '../../../data/nearest/index.js'
import { BANDS, bandLabel, formatDE } from '../../../utils/nearestMatch'
import { reportUpgradeGate } from '../../../contexts/ProModalContext'
import { parseColor } from '../../../utils/colorFormats'
import { ToolIcon } from '../../tool/ToolLayout'
import { hctToHex, hexToHct, textColorForBg } from '../../../utils/colors'
import { colourFormats } from '../../../utils/colourFormats'
import { tintRampForHex } from '../../../utils/tintRamp'
import { normaliseHex } from '../../../utils/paletteAdjust'
import { RESET_KEYS, stepFromKey } from '../../../utils/sliderKeys'

const TABS = [['edit', 'Edit'], ['tints', 'Tints'], ['values', 'Values'], ['near', 'Nearest']]
const paint = (name, value) => (el) => { if (el) el.style.setProperty(name, value) }
const track = (n, at) => `linear-gradient(90deg,${Array.from({ length: n }, (_, k) => at(k / (n - 1))).join(',')})`

function Slider({ name, label, children, onDrag, plus, ...rest }) {
  const ref = useRef(null)
  // Enter and Escape close the typed value: the key stays here (Escape must not
  // also close the dock) and focus goes back to the value.
  const onKeyDown = (e) => {
    if ((e.key !== 'Enter' && e.key !== 'Escape') || !e.target.matches('.snapv-input')) return
    e.stopPropagation()
    e.preventDefault()
    requestAnimationFrame(() => ref.current?.querySelector('.snapv-value')?.focus({ preventScroll: true }))
  }
  // Shift with an arrow moves ten; Backspace, Delete and 0 put back a slider that
  // has a rest value. The slider handles every other key itself.
  const onKeyDownCapture = (e) => {
    if (e.target.type !== 'range' || e.altKey || e.ctrlKey || e.metaKey) return
    const { value, min, max, defaultValue = null, onChange } = rest
    if (!(e.shiftKey && e.key.startsWith('Arrow')) && !(defaultValue != null && RESET_KEYS.has(e.key))) return
    const next = stepFromKey(e.key, { value, min, max, shiftKey: e.shiftKey, bigStep: true, resetTo: defaultValue })
    if (next === null) return
    e.preventDefault()
    e.stopPropagation()
    if (next !== value) onChange(next)
  }
  return (
    <div className="pal-sl" data-plus={plus || undefined} ref={ref} onKeyDown={onKeyDown} onKeyDownCapture={onKeyDownCapture} onPointerDown={() => onDrag(true)}>
      <span className="pal-sl-name" aria-hidden="true">{name}</span>
      <SnapSlider ariaLabel={label || name} {...rest} />
      {children}
    </div>
  )
}

function readHct(hex) {
  const [h, c, t] = hexToHct(hex).map(Math.round)
  return { h, c, t }
}

// Hue, chroma and tone for one colour. The sliders keep what was asked for, so
// a screen that cannot show it does not move the thumb.
function OneSliders({ hex, role, onChange, onDrag }) {
  const [state, setState] = useState(() => ({ hex, asked: readHct(hex), got: readHct(hex) }))
  // The colour changed somewhere else (Undo, the picker): start from it.
  if (state.hex.toUpperCase() !== hex.toUpperCase()) setState({ hex, asked: readHct(hex), got: readHct(hex) })
  const { asked, got } = state
  const emit = (patch) => {
    const next = { ...asked, ...patch }
    const out = normaliseHex(hctToHex(next.h, next.c, next.t))
    if (!out) return
    setState({ hex: out, asked: next, got: readHct(out) })
    onChange(out)
  }
  const limited = asked.c - got.c > 1.5 || Math.abs(asked.t - got.t) > 1.2
  const fields = [
    ['h', 'Hue', 359, '°', track(19, (x) => hctToHex(x * 359.9, Math.max(asked.c, 24), asked.t))],
    ['c', 'Chroma', 150, '', track(13, (x) => hctToHex(asked.h, x * 150, asked.t))],
    ['t', 'Tone', 100, '', track(13, (x) => hctToHex(asked.h, asked.c, x * 100))],
  ]
  return (
    <div className="pal-sliders pal-sliders--one">
      {fields.map(([key, name, max, unit, gradient]) => (
        <Slider key={key} name={name} label={`${name} of ${role}`} onDrag={onDrag} min={0} max={max} step={1} value={asked[key]} unit={unit}
          trackGradient={gradient} handleColor={hex} onChange={(v) => emit({ [key]: Math.round(v) })} />
      ))}
      {limited && <p className="pal-hint" role="status">This screen can&apos;t show more chroma. <span>Showing the closest colour.</span></p>}
    </div>
  )
}

function HexField({ hex, role, onChange }) {
  const [draft, setDraft] = useState(null)
  const [bad, setBad] = useState(false)
  const commit = () => {
    if (draft == null) return
    const text = draft.trim()
    // Hex with or without the #, or an rgb(), hsl() or oklch() value.
    const norm = normaliseHex(text) || normaliseHex(parseColor(text)?.hex)
    setBad(!norm)
    if (norm) { if (norm.toUpperCase() !== hex.toUpperCase()) onChange(norm); setDraft(null) }
  }
  const drop = async () => {
    try {
      const { sRGBHex } = await new window.EyeDropper().open()
      const norm = normaliseHex(sRGBHex)
      if (norm) { onChange(norm); setDraft(null); setBad(false) }
    } catch { /* picking was cancelled */ }
  }
  // The picker opens beside the edited colour: after it when it is near the
  // left edge, before it otherwise, so the colour is never covered.
  const place = (e) => {
    const col = document.querySelector('.pal-col.sel')?.getBoundingClientRect()
    const dock = e.currentTarget.closest('.pal-dock')?.getBoundingClientRect()
    const low = document.querySelector('.pal-col.sel .pal-role')?.getBoundingClientRect()
    if (!col || !dock) return
    const end = low ? low.top - 12 : dock.top - 8
    const root = document.documentElement.style
    root.setProperty('--pal-pick-x', `${Math.round(col.left >= 288 ? col.left - 288 : col.right + 8)}px`)
    root.setProperty('--pal-pick-b', `${Math.round(window.innerHeight - end)}px`)
    root.setProperty('--pal-pick-h', `${Math.round(end - 112)}px`)
  }
  return (
    <>
      <div className="pal-field">
        <span className="pal-pickwrap" onPointerDownCapture={place} onKeyDownCapture={place}>
          <ColorPickerPop
            portal
            value={hex}
            onChange={(v) => { setDraft(null); setBad(false); onChange(v.toUpperCase()) }}
            popClassName="pal-pick-pop"
            title={role}
            headNote={<span className="pal-pick-dot" ref={paint('--pal-s', hex)} aria-hidden="true" />}
            closeX
            ariaLabel={`Pick ${role} colour`}
            triggerClassName="pal-dot"
            triggerChildren={<span ref={paint('--pal-s', hex)} aria-hidden="true" />}
          />
        </span>
        <input
          type="text"
          value={draft ?? hex.toUpperCase()}
          spellCheck="false"
          autoComplete="off"
          aria-label={`Hex value of ${role}`}
          aria-invalid={bad || undefined}
          onChange={(e) => { setDraft(e.target.value); setBad(false) }}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit() } }}
        />
        {'EyeDropper' in window && (
          <button type="button" className="pal-i pal-i--drop" aria-label="Pick a colour from the screen" title="Pick a colour from the screen" onClick={drop}><BoardIcon name="dropper" /></button>
        )}
      </div>
      {bad && <p className="pal-bad" role="alert">Couldn’t read that. Try #1A2B3C, rgb(), hsl() or oklch().</p>}
    </>
  )
}

const HELP = {
  edit: ['Hue, chroma and tone', 'What are hue, chroma and tone?', 'Hue chooses the colour family, chroma controls colourfulness, and tone sets perceptual lightness from 0 (black) to 100 (white). Together they’re called HCT.'],
  near: ['How this works', 'How this works', `Yours on the left, the match on the right. The number is the measured difference: under ${BANDS[1].min} is very close. Munsell and ISCC-NBS are measured colours shown on a screen, so check a physical swatch before you buy or specify.`],
}

function Help({ topic }) {
  const [open, setOpen] = useState(false)
  const button = useRef(null)
  const pop = useRef(null)
  const [title, label, text] = HELP[topic]
  const back = () => { button.current?.focus({ preventScroll: true }); setOpen(false) }
  useEscapeLayer(open, back)
  useLayoutEffect(() => {
    if (!open) return
    const r = button.current.getBoundingClientRect()
    pop.current.style.right = `${Math.max(8, Math.round(window.innerWidth - r.right - 10))}px`
    pop.current.style.bottom = `${Math.round(window.innerHeight - r.top + 8)}px`
    pop.current.focus({ preventScroll: true })
  }, [open])
  useEffect(() => {
    if (!open) return undefined
    const out = (e) => { if (!pop.current?.contains(e.target) && !button.current?.contains(e.target)) setOpen(false) }
    const gone = () => setOpen(false)
    document.addEventListener('pointerdown', out, true)
    window.addEventListener('resize', gone)
    return () => { document.removeEventListener('pointerdown', out, true); window.removeEventListener('resize', gone) }
  }, [open])
  return (
    <>
      <button ref={button} type="button" className="pal-i" aria-label={label} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((v) => !v)}><BoardIcon name="help" size={18} /></button>
      {open && createPortal(
        <div ref={pop} className="pal-menu pal-help" role="dialog" aria-label={title} tabIndex={-1} data-pal-keep=""
          onKeyDown={(e) => { if (e.key === 'Tab') { e.preventDefault(); back() } }}>
          <h3>{title}</h3>
          <p>{text}</p>
          {topic === 'near' && <ul>{NEAREST_SYSTEMS.map((s) => <li key={s.id}>{s.credit}</li>)}</ul>}
        </div>,
        document.body,
      )}
    </>
  )
}

// The five closest named colours, in one row. Free sees one line and the way to Pro.
function DockNearest({ hex, isPro, planKnown, copied, onCopy }) {
  const { shown, state, matches, retry } = useNearestMatches(hex, isPro && planKnown)
  if (planKnown && !isPro) {
    return (
      <div className="pal-lockline">
        <p>With Pro, match {hex} to Tailwind, Material and Munsell<small>Your colour beside the closest named one in five systems, ready to copy.</small></p>
        <ProPrice />
        <Link className="tl-btn pal-b pal-done" to="/plans" onClick={() => { reportUpgradeGate('palette-nearest-match') }}>See what Pro adds</Link>
      </div>
    )
  }
  const failed = NEAREST_SYSTEMS.filter((s) => state[s.id]?.status === 'error')
  if (failed.length === NEAREST_SYSTEMS.length) {
    return (
      <div className="pal-lockline">
        <p role="status">The colour systems didn’t load<small>Check your connection and try again.</small></p>
        <button type="button" className="tl-btn pal-b pal-done" onClick={() => retry(NEAREST_SYSTEMS.map((s) => s.id))}>Try again</button>
      </div>
    )
  }
  // Closest first, once every system has answered, so nothing moves while loading.
  const settled = NEAREST_SYSTEMS.every((s) => matches[s.id] || state[s.id]?.status === 'error')
  const list = settled ? [...NEAREST_SYSTEMS].sort((a, b) => (matches[a.id]?.dE ?? Infinity) - (matches[b.id]?.dE ?? Infinity)) : NEAREST_SYSTEMS
  return (
    <div className="pal-near" role="group" aria-label={`Nearest named colours for ${hex}`}>
      <p className="sr-only" role="status">{failed.map((s) => `Couldn’t load ${s.label}.`).join(' ')}</p>
      {list.map((s) => {
        const name = s.label.replace(/ v4$/, '')
        const m = matches[s.id]
        if (state[s.id]?.status === 'error') {
          return (
            <button key={s.id} type="button" aria-label={`Couldn’t load ${s.label}. Try again`} onClick={() => retry([s.id])}>
              <span className="pair" />
              <span className="n">{name}</span>
              <span className="m">Failed. <u>Try again</u></span>
            </button>
          )
        }
        if (!m) return <div key={s.id} className="wait" role="status" aria-label={`Loading ${s.label}`}><span className="pair" /><span className="n" /><span className="m" /></div>
        const word = bandLabel(m.band).toLowerCase()
        const de = formatDE(m.dE)
        return (
          <button key={s.id} type="button" title={m.name} aria-label={`${s.label}: ${m.name}, ${word}, difference ${de}. Copy ${m.copy}`} onClick={() => onCopy(m.copy, s.id)}>
            <span className="pair"><i ref={paint('--pal-s', shown)} /><i ref={(el) => { paint('--pal-s', m.hex)(el); paint('--pal-sf', textColorForBg(m.hex))(el) }}>{de}</i></span>
            <span className="n">{m.name}</span>
            <span className="m">{name}, {word}</span>
            <BoardIcon name={copied === s.id ? 'check' : 'copy'} size={14} />
          </button>
        )
      })}
    </div>
  )
}

export default function BoardDock({
  colors, role, picked, tab, onTab, onDone, onDrag, onColour, onCopy, onTint, isPro, planKnown,
  adjust, fields, tracks, dirty, onAdjust, onReset, onFocusAll, phone, onCloseAll, narrow,
}) {
  const [copied, setCopied] = useState(null)
  const timer = useRef(null)
  const copy = async (value, key) => {
    if (await onCopy(value) === false) return
    setCopied(key)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(null), 1600)
  }
  const doneButton = (label, onClick) => (
    <button type="button" className="tl-btn pal-b pal-done" aria-label={label} onClick={onClick}>Done</button>
  )
  if (picked == null) {
    return (
      <footer className={phone ? 'pal-dock all pal-panel' : 'pal-dock all'} role="group" tabIndex={phone ? -1 : undefined} aria-label="Adjust every colour" data-pal-keep="" onPointerEnter={() => onFocusAll(true)} onPointerLeave={() => onFocusAll(false)}>
        <div className="pal-lead">
          <div className="pal-lead-top">
            <h2>All {colors.length} colours</h2>
            {dirty && <button type="button" className="tl-btn pal-b pal-reset" onClick={onReset}><ToolIcon name="arrow-counter-clockwise" size={15} />Reset</button>}
          </div>
          <div className="pal-line" aria-hidden="true">{colors.map((c, k) => <span key={k} ref={paint('--pal-s', c)} />)}</div>
          {phone && doneButton('Done, close Adjust all', onCloseAll)}
        </div>
        <div className="pal-sliders">
          {fields.map((f) => (
            <Slider key={f.key} name={f.label} label={`${f.label}, every colour`} onDrag={onDrag} min={f.min} max={f.max} step={1}
              plus={adjust[f.key] > 0} value={adjust[f.key]} defaultValue={0} snaps={[0]} snapRadius={(f.max - f.min) * 0.012} snapFirm unit={f.unit === '°' ? '°' : ''}
              trackGradient={tracks?.[f.key]} handleColor={colors[0]} onChange={(v) => onAdjust(f.key, Math.round(v))} />
          ))}
        </div>
      </footer>
    )
  }
  const hex = colors[picked].toUpperCase()
  const ramp = tab === 'tints' ? tintRampForHex(hex) : null
  const own = ramp ? ownStep(ramp, hex) : -1
  return (
    <footer className={phone ? 'pal-dock one pal-panel' : 'pal-dock one'} aria-label={`Edit ${role}`} data-pal-keep="">
      <div className="pal-lead">
        <h2>{role} only</h2>
        <HexField key={picked} hex={hex} role={role} onChange={onColour} narrow={narrow} />
        {phone && doneButton('Done, back to all colours', onDone)}
      </div>
      <div className="pal-body">
        {tab === 'edit' && <OneSliders key={picked} hex={hex} role={role} onChange={onColour} onDrag={onDrag} />}
        {tab === 'tints' && (
          <div className="pal-tints" role="group" aria-label={`Tints of ${hex}`}>
            {ramp.map((t, k) => {
              const value = normaliseHex(t.hex) || t.hex
              return (
                <button key={t.label} type="button" className={k === own ? 'on' : undefined} aria-label={`Copy ${t.label}, ${value}`} title={value} onClick={() => copy(value, `t${k}`)}>
                  <span ref={(el) => { paint('--pal-s', t.hex)(el); paint('--pal-sf', textColorForBg(t.hex))(el) }}>{copied === `t${k}` && <BoardIcon name="check" />}</span>
                  {t.label}
                </button>
              )
            })}
            <button type="button" className="pal-go" aria-label="Open in Tint" onClick={() => onTint(hex)}>
              {phone ? <><span><ToolIcon name="arrow-square-out" size={16} /></span>Open Tint</> : <span>Open in Tint<ToolIcon name="arrow-square-out" size={16} /></span>}
            </button>
          </div>
        )}
        {tab === 'values' && (
          <div className="pal-vals">
            {colourFormats(hex).map(({ key, label, value }) => (
              <button key={key} type="button" aria-label={`Copy ${label}, ${value}`} onClick={() => copy(value, key)}>
                <span>{label}</span><code>{value}</code><BoardIcon name={copied === key ? 'check' : 'copy'} />
              </button>
            ))}
          </div>
        )}
        {tab === 'near' && (
          <DockNearest hex={hex} isPro={isPro} planKnown={planKnown} copied={copied} onCopy={copy} />
        )}
      </div>
      <div className="pal-side">
        <div className="pal-tabs" role="group" aria-label={`Tools for ${role}`}>
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => onTab(id)}>{label}</button>
          ))}
        </div>
        <span className="pal-helpwrap">{HELP[tab] && <Help key={tab} topic={tab} />}</span>
        {!phone && doneButton('Done, back to all colours', onDone)}
      </div>
    </footer>
  )
}
