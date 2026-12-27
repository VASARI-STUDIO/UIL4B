import { FrameButton, FramePanel } from '../tool/ToolFrame'
import ToolIcon from '../tool/ToolIcon'
import { textColorForBg } from '../../utils/colors'
import { contrastNotes, GRADE_MARKS } from '../../utils/tintContrast'

const WORDS = { AAA: 'AAA', AA: 'AA', large: 'Large only', fail: 'Fails' }

// A phone tile has no room for everything about a step, so tapping it opens this.
export default function TintStepSheet({ step, yours, copied, onCopy, onPut, onClose }) {
  const notes = [...contrastNotes(step.hex)].sort((a, b) => b.ratio - a.ratio)
  return (
    <FramePanel title={step.label} returnTo={`tn-step-${step.label}`} scroll onClose={onClose}>
      <div className="tn-one" ref={(el) => el?.closest('.tf-panel')?.querySelector('.tf-done')?.setAttribute('aria-label', 'Close')}>
        <div className="tn-big" style={{ '--c': step.hex, '--k': textColorForBg(step.hex) }}>
          {step.hex}<small>{yours && 'Your colour. '}Lightness {Math.round(step.L * 100)}%</small>
        </div>
        <dl>
          {notes.map((n) => (
            <div key={n.label}><dt>{n.label}</dt><dd>{n.text}</dd><dd><ToolIcon name={GRADE_MARKS[n.grade]} size={18} />{WORDS[n.grade]}</dd></div>
          ))}
        </dl>
        <div className="tn-two">
          {!yours && <FrameButton kind="out" onClick={() => { onPut(step.label); onClose() }}>Put yours here</FrameButton>}
          <FrameButton kind="fill" onClick={() => onCopy(step.hex)}>{copied === step.hex ? 'Copied' : `Copy ${step.hex}`}</FrameButton>
        </div>
      </div>
    </FramePanel>
  )
}
