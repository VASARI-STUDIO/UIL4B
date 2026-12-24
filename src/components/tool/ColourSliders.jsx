// Three sliders that set one colour. `onChange(hex, { held })` runs on every step; `held`
// is true while a pointer drags, so the caller can keep the drag as one undo step.
import { useMemo, useRef, useState } from 'react'
import { sliderHex, sliderPosition, sliderTracks } from '../../utils/colourSliders'
import '../../styles/pages/tool-frame.css'

const ROWS = [
  { id: 'h', label: 'Hue', max: 360, unit: '°', word: 'degrees' },
  { id: 's', label: 'Saturation', max: 100, unit: '', word: 'percent' },
  { id: 'l', label: 'Lightness', max: 100, unit: '', word: 'percent' },
]

export default function ColourSliders({ value, onChange, name, inline = false }) {
  const [at, setAt] = useState(() => ({ hex: value, pos: sliderPosition(value) }))
  // A colour set anywhere else moves the sliders; one they set themselves does not, or
  // rounding would nudge the thumb being held.
  if (at.hex !== value) setAt({ hex: value, pos: sliderPosition(value, at.pos) })
  const { pos } = at
  const held = useRef(false)
  const tracks = useMemo(() => sliderTracks(pos), [pos])
  const move = (id, n) => {
    const next = { ...pos, [id]: n }
    const hex = sliderHex(next)
    setAt({ hex, pos: next })
    if (hex !== value) onChange(hex, { held: held.current })
  }
  return ROWS.map(({ id, label, max, unit, word }) => (
    <label key={id} className={inline ? 'tf-slide tf-slide--row' : 'tf-slide'}>
      <span className="tf-slide-k">{id === 'h' && !inline ? 'Hue (OKLCH)' : label}</span>
      <input
        type="range"
        min="0"
        max={max}
        value={pos[id]}
        style={{ '--tf-track': tracks[id], '--tf-thumb': value }}
        aria-label={`${name} ${label.toLowerCase()}`}
        aria-valuetext={`${pos[id]} ${word}`}
        onPointerDown={() => { held.current = true }}
        onPointerUp={() => { held.current = false }}
        onPointerCancel={() => { held.current = false }}
        onChange={(e) => move(id, Number(e.target.value))}
      />
      <span className="tf-slide-v" aria-hidden="true">{pos[id]}{unit}</span>
    </label>
  ))
}
