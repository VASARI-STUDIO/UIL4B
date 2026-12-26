import { useState } from 'react'
import SnapSlider from '../../SnapSlider'
import ColorPickerPop from '../../ColorPickerPop'
import NearestMatchPanel from '../NearestMatchPanel'
import { ToolIcon } from '../../tool/ToolLayout'
import { hctToHex, hexToHct, textColorForBg } from '../../../utils/colors'
import { colourFormats } from '../../../utils/colourFormats'
import { tintRampForHex } from '../../../utils/tintRamp'
import { normaliseHex } from '../../../utils/paletteAdjust'

const TABS = [['edit', 'Edit'], ['tints', 'Tints'], ['values', 'Values'], ['near', 'Nearest']]
const paint = (name, value) => (el) => { if (el) el.style.setProperty(name, value) }
const track = (n, at) => `linear-gradient(90deg,${Array.from({ length: n }, (_, k) => at(k / (n - 1))).join(',')})`

function Slider({ name, label, children, onDrag, ...rest }) {
  return (
    <div className="pal-sl" onPointerDown={() => onDrag(true)}>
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
      {limited && <p className="pal-hint" role="status">This screen can&apos;t show that much chroma. Showing the closest colour.</p>}
    </div>
  )
}

function HexField({ hex, role, onChange }) {
  const [draft, setDraft] = useState(null)
  const [bad, setBad] = useState(false)
  const commit = () => {
    if (draft == null) return
    const norm = normaliseHex(draft.trim())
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
    root.setProperty('--pal-pick-x', `${Math.round(col.left >= 296 ? col.left - 288 : col.right + 8)}px`)
    root.setProperty('--pal-pick-b', `${Math.round(window.innerHeight - end)}px`)
    root.setProperty('--pal-pick-h', `${Math.round(end - 60)}px`)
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
            ariaLabel={`Pick ${role} colour`}
            triggerClassName="pal-dot"
            triggerChildren={<span ref={paint('--s', hex)} aria-hidden="true" />}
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
          <button type="button" className="pal-i pal-i--drop" aria-label="Pick a colour from the screen" title="Pick a colour from the screen" onClick={drop}><ToolIcon name="eyedropper" size={16} /></button>
        )}
      </div>
      {bad && <p className="pal-bad" role="alert">Use hex, such as #2A60E8</p>}
    </>
  )
}

export default function BoardDock({
  colors, role, picked, tab, onTab, onDone, onDrag, onColour, onCopy, onTint, isPro, planKnown,
  adjust, fields, tracks, dirty, onAdjust, onReset, onFocusAll,
}) {
  const [help, setHelp] = useState(false)
  if (picked == null) {
    return (
      <footer className="pal-dock all" role="group" aria-label="Adjust every colour" data-pal-keep="" onPointerEnter={() => onFocusAll(true)} onPointerLeave={() => onFocusAll(false)}>
        <div className="pal-lead">
          <div className="pal-lead-top">
            <h2>All {colors.length} colours</h2>
            {dirty && <button type="button" className="tl-btn pal-b pal-reset" onClick={onReset}><ToolIcon name="arrow-counter-clockwise" size={15} />Reset</button>}
          </div>
          <div className="pal-line" aria-hidden="true">{colors.map((c, k) => <span key={k} ref={paint('--s', c)} />)}</div>
        </div>
        <div className="pal-sliders">
          {fields.map((f) => (
            <Slider key={f.key} name={f.label} label={`${f.label}, every colour`} onDrag={onDrag} min={f.min} max={f.max} step={1}
              value={adjust[f.key]} defaultValue={0} snaps={[0]} snapRadius={(f.max - f.min) * 0.012} unit={f.unit === '°' ? '°' : ''}
              trackGradient={tracks?.[f.key]} handleColor={colors[0]} onChange={(v) => onAdjust(f.key, Math.round(v))} />
          ))}
        </div>
      </footer>
    )
  }
  const hex = colors[picked].toUpperCase()
  const helpText = tab === 'edit' ? 'Hue chooses the colour family, Chroma controls colourfulness, and Tone sets perceptual lightness from 0 (black) to 100 (white).' : null
  return (
    <footer className="pal-dock one" aria-label={`Edit ${role}`} data-pal-keep="">
      <div className="pal-lead">
        <h2>{role} only</h2>
        <HexField key={picked} hex={hex} role={role} onChange={onColour} />
      </div>
      <div className="pal-body">
        {tab === 'edit' && <OneSliders key={picked} hex={hex} role={role} onChange={onColour} onDrag={onDrag} />}
        {tab === 'tints' && (
          <div className="pal-tints" role="group" aria-label={`Tints of ${hex}`}>
            {tintRampForHex(hex).map((t) => {
              const value = normaliseHex(t.hex) || t.hex
              return (
                <button key={t.label} type="button" className={value.toUpperCase() === hex ? 'on' : undefined} aria-label={`Copy ${t.label}, ${value}`} title={value} onClick={() => onCopy(value)}>
                  <span ref={paint('--s', t.hex)} data-ink={textColorForBg(t.hex)} />
                  {t.label}
                </button>
              )
            })}
            <button type="button" className="pal-go" onClick={() => onTint(hex)}>Open in Tint<ToolIcon name="arrow-square-out" size={16} /></button>
          </div>
        )}
        {tab === 'values' && (
          <div className="pal-vals">
            {colourFormats(hex).map(({ key, label, value }) => (
              <button key={key} type="button" aria-label={`Copy ${label}, ${value}`} onClick={() => onCopy(value)}>
                <span>{label}</span><code>{value}</code><ToolIcon name="copy" size={14} />
              </button>
            ))}
          </div>
        )}
        {tab === 'near' && (
          <div className="pal-near">
            <NearestMatchPanel hex={hex} isPro={isPro} planKnown={planKnown} onCopy={onCopy} onClose={onDone}
              closeIcon={<ToolIcon name="x" size={14} />} copyIcon={<ToolIcon name="copy" size={14} />} />
          </div>
        )}
      </div>
      <div className="pal-side">
        <div className="pal-tabs" role="group" aria-label={`Tools for ${role}`}>
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => onTab(id)}>{label}</button>
          ))}
        </div>
        <span className="pal-helpwrap">
          {helpText && (
            <>
              <button type="button" className="pal-i" aria-label="What are hue, chroma and tone?" aria-expanded={help} onClick={() => setHelp((v) => !v)} onBlur={() => setHelp(false)}><ToolIcon name="info" size={18} /></button>
              <span className="pal-tip" role="status">{help ? helpText : ''}</span>
            </>
          )}
        </span>
        <button type="button" className="tl-btn pal-b pal-done" aria-label="Done, back to all colours" onClick={onDone}>Done</button>
      </div>
    </footer>
  )
}
