import ColorPickerPop from '../ColorPickerPop'
import ToolIcon from '../tool/ToolIcon'

// The pencil and its picker. The shared picker has no "opened" event, so the
// press that opens it is read on the way down; the page then makes room for it.
export default function TintPicker({ value, step, onChange, onOpen, onClose }) {
  return (
    <span className="tn-pickwrap" onClickCapture={(e) => { if (e.target.closest('.cpk-trigger')) onOpen() }}>
      <ColorPickerPop
        portal
        closeX
        value={value}
        onChange={(hex) => onChange(hex.toUpperCase())}
        onClose={onClose}
        ariaLabel="Pick your colour"
        title="Your colour"
        headNote={<em className="tn-pickat">Step {step}</em>}
        triggerClassName="tn-ib"
        triggerChildren={<ToolIcon name="pencil-simple" size={18} />}
        popClassName="tn-pop"
      />
    </span>
  )
}
