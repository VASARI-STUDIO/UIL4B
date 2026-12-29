import TintPicker from './TintPicker'

// The colour being worked on, beside the tool's name: its swatch, its code and the way to change it.
// On a phone the whole thing opens the picker, which has a field for the code.
export default function TintBarColour({ phone, place, step, onChange, onOpen, onClose }) {
  const picker = (props) => <TintPicker value={place.hex} step={step} onChange={onChange} onOpen={onOpen} onClose={onClose} {...props} />
  const swatch = <i className="tn-chip" style={{ '--c': place.hex }} aria-hidden="true" />
  if (phone) return <span className="tn-now">{picker({ label: `Change ${place.hex}`, className: 'tn-now-all', children: <>{swatch}<span>{place.hex}</span></> })}</span>
  return (
    <span className="tn-now" data-err={place.bad ? '' : undefined}>
      {swatch}
      <input
        value={place.input}
        maxLength={7}
        spellCheck="false"
        autoComplete="off"
        aria-label="Colour code"
        aria-invalid={place.bad || undefined}
        aria-describedby={place.bad ? 'tn-now-say' : undefined}
        onChange={(e) => place.onInput(e.target.value)}
        onBlur={place.onBlur}
        onKeyDown={(e) => { if (e.key === 'Escape' && place.input !== place.hex) { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); place.onBlur() } }}
      />
      {picker({ label: 'Choose a colour' })}
      {place.bad && <span id="tn-now-say" className="tn-now-say">Use a code like #3366FF or 36F.</span>}
    </span>
  )
}
