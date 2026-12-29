import { textColorForBg } from '../../utils/colors'
import { contrastNotes, GRADE_WORDS, GRADE_MARKS } from '../../utils/tintContrast'
import ToolIcon from '../tool/ToolIcon'
import TintIcon from './TintIcon'
import { LinePiece, LinePoint } from './TintLine'
import { lineY } from '../../utils/tintLine'
import MenuSelect from '../tool/MenuSelect'

const SHORT = { AAA: 'AAA', AA: 'AA', large: 'Large only', fail: 'Fails' }
const pct = (L) => Math.round(L * 100)
const inks = (hex) => ({ '--c': hex, '--k': textColorForBg(hex) })

// The better text colour first, and the other one always shown.
function Contrast({ notes }) {
  const [best, other] = notes[0].ratio >= notes[1].ratio ? notes : [notes[1], notes[0]]
  return (
    <span className="tn-crs" aria-hidden="true">
      <span className="tn-use">
        <span className="tn-who">{best.label.replace(' text', '')}<span className="tn-word"> text</span></span>
        <strong>{best.text.slice(0, -2)}</strong>
        <em><ToolIcon name={GRADE_MARKS[best.grade]} size={18} />{SHORT[best.grade]}</em>
      </span>
      <span className="tn-lo">
        <span>{other.label.replace(' text', '')} {other.text.slice(0, -2)}</span> <span>{SHORT[other.grade]}</span>
      </span>
    </span>
  )
}

// On computers the step list opens beside its button. The shared menu places itself under it, so the
// button's corner is left for the stylesheet to use.
function markList(e) {
  const r = e.target.closest('.tn-pickstep')?.getBoundingClientRect()
  if (!r) return
  const root = document.documentElement.style
  root.setProperty('--tn-list-x', `${Math.round(r.right + 8)}px`)
  root.setProperty('--tn-list-y', `${Math.round(r.top - 8)}px`)
}

// The lightness level: this step's piece of the line, its point and its figure. The figure is also in the step's name.
function Level({ step, i, piece, steep, yours, line }) {
  return (
    <span className="tn-graph" style={{ '--y': `${lineY(step.L)}%` }}>
      <span className="tn-lv" data-steep={steep ? '' : undefined} data-hot={line?.hot === i ? '' : undefined} aria-hidden="true">{i === 0 && <span className="tn-lvw">Lightness</span>}{pct(step.L)}%</span>
      <span className="tn-track">
        <LinePiece d={piece} />
        {line && <LinePoint step={step} i={i} yours={yours} line={line} />}
      </span>
    </span>
  )
}

export default function TintStep({ step, i, piece, steep, line, yours, copied, onCopy, onPut, onOpen, sel, place }) {
  const notes = contrastNotes(step.hex)
  const best = notes[0].ratio >= notes[1].ratio ? notes[0] : notes[1]
  const about = `${[...notes].sort((a, b) => b.ratio - a.ratio).map((n) => `${n.label} ${n.text}, ${GRADE_WORDS[n.grade]}`).join('. ')}. Lightness ${pct(step.L)}%`
  const name = `${step.label}, ${step.hex}. ${about}`
  const phoneLine = (
    <span className="tn-r2" aria-hidden="true">
      <span>{best.label} {best.text.slice(0, -2)}</span><span>{SHORT[best.grade]}</span>
    </span>
  )
  const isCopied = copied === step.hex
  if (!yours) {
    return (
      <div className="tn-c" style={inks(step.hex)} data-step={step.label} data-sel={sel === step.label ? '' : undefined}>
        <button id={`tn-step-${step.label}`} type="button" className="tn-hit" onClick={() => (onOpen ? onOpen(step.label) : onCopy(step.hex))} aria-label={`${onOpen ? 'Step' : 'Copy'} ${name}`} />
        <span className="tn-r1" aria-hidden="true">
          <span className="tn-step">{step.label}</span>
          <span className="tn-hexp">{isCopied ? 'Copied' : step.hex}</span>
        </span>
        <button type="button" className="tn-here" onClick={() => onPut(step.label)} aria-label={`Put your colour at ${step.label}`}>Put yours here</button>
        <Level step={step} i={i} piece={piece} steep={steep} yours={yours} line={line} />
        <Contrast notes={notes} />
        {phoneLine}
        <span className="tn-hexrow" aria-hidden="true">
          <span className="tn-hex">{isCopied ? <><ToolIcon name="check" size={14} />Copied</> : <>{step.hex}<ToolIcon name="copy" size={14} /></>}</span>
        </span>
      </div>
    )
  }
  return (
    <div className="tn-c tn-yours" style={inks(step.hex)} data-step={step.label} data-sel={sel === step.label ? '' : undefined}>
      {/* On a phone your tile opens its details like the others; its own controls sit above this. */}
      {onOpen && <button id={`tn-step-${step.label}`} type="button" className="tn-hit" onClick={() => onOpen(step.label)} aria-label={`Step ${name}`} />}
      <span className="tn-r1" inert={sel !== undefined || place.folded || undefined} onPointerDownCapture={markList} onKeyDownCapture={markList}>
        <MenuSelect
          className="tn-pickstep"
          ariaLabel={`Your colour is step ${step.label}. Change step`}
          triggerLabel={step.label}
          value={step.label}
          id="tn-pickstep"
          options={place.steps.map((label, n) => ({ value: label, label, icon: <i className="tn-chip" style={{ '--c': place.hexes[n] }} /> }))}
          onChange={onPut}
        />
        <span className="tn-mine">Your colour</span>
      </span>
      {place.more && !place.inline && <span className="tn-yacts">{place.more}</span>}
      <Level step={step} i={i} piece={piece} steep={steep} yours={yours} line={line} />
      <Contrast notes={notes} />
      {phoneLine}
      {place.messages}
      <span className="tn-hexrow">
        <span className="tn-mine tn-mine--row" aria-hidden="true">Your colour</span>
        <span className="tn-entry">
          <input
            id="tn-hex"
            value={place.input}
            maxLength={7}
            spellCheck="false"
            autoComplete="off"
            aria-label={`Your colour, step ${step.label}`}
            aria-describedby="tn-yours-about"
            aria-invalid={place.bad || undefined}
            onChange={(e) => place.onInput(e.target.value)}
            onBlur={place.onBlur}
            onKeyDown={(e) => { if (e.key === 'Escape' && place.input !== place.hex) { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); place.onBlur() } }}
          />
          {place.picker}
          <button type="button" className="tn-ib" onClick={() => onCopy(place.hex)} aria-label={`Copy ${step.label}, ${place.hex}`}>
            {copied === place.hex ? <ToolIcon name="check" size={18} /> : <TintIcon name="copy" />}
          </button>
          {place.inline && place.more}
        </span>
      </span>
      <span id="tn-yours-about" className="sr-only">{about}</span>
      <span className="sr-only" role="status">{copied ? 'Copied' : ''}</span>
    </div>
  )
}
