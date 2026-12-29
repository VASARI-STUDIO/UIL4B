import { useRef } from 'react'
import ColorPickerPop from '../ColorPickerPop'
import TintIcon from './TintIcon'

// The pencil and its picker. The shared picker has no "opened" event, so the
// press that opens it is read on the way down; the page then makes room for it.
export default function TintPicker({ value, step, label = 'Pick your colour', className = 'tn-ib', children, onChange, onOpen, onClose }) {
  // A phone folds the row the pencil sits in while the sheet is up, so focus cannot
  // go back to it until the page has unfolded again.
  const wrap = useRef(null)
  const closed = () => {
    onClose()
    window.setTimeout(() => {
      if (document.activeElement === document.body) wrap.current?.querySelector('.cpk-trigger')?.focus({ preventScroll: true })
    }, 250)
  }
  return (
    <span ref={wrap} className="tn-pickwrap" onClickCapture={(e) => { if (e.target.closest('.cpk-trigger')) onOpen() }}>
      <ColorPickerPop
        portal
        closeX
        value={value}
        onChange={(hex) => onChange(hex.toUpperCase())}
        onClose={closed}
        ariaLabel={label}
        title="Your colour"
        headNote={<em className="tn-pickat">Step {step}</em>}
        triggerClassName={className}
        triggerChildren={children || <TintIcon name="pencil" />}
        popClassName="tn-pop"
      />
    </span>
  )
}
