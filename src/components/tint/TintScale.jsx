import TintStep from './TintStep'

// Your step is bigger than the rest, by a different amount in each layout.
const GROW = { desk: 2.1, tab: 1.7, phone: 1.9 }
// A phone row is at least a touch target; yours holds three lines and a field.
const PHONE_ROW = '2.75rem'
const YOURS_ROW = '6rem'
const SAYING_ROW = '9.5rem'

export default function TintScale({ ramp, at, layout, label, ...stepProps }) {
  const steps = ramp.map((t) => t.label)
  const grow = GROW[layout]
  const tracks = (list, min) => list.map((t) => `minmax(${t.label === at && min === PHONE_ROW ? (stepProps.place.messages ? SAYING_ROW : YOURS_ROW) : min}, ${t.label === at ? grow : 1}fr)`).join(' ')
  const cell = (t, i) => (
    <TintStep
      key={t.label}
      step={t}
      prev={ramp[i - 1]}
      first={i === 0}
      yours={t.label === at}
      {...stepProps}
      place={{ ...stepProps.place, steps, hexes: ramp.map((s) => s.hex) }}
    />
  )
  // On a phone: lights on the left, darks on the right. Each half shares its own height.
  const half = Math.ceil(ramp.length / 2)
  return (
    <div
      className="tn-scale"
      data-steps={ramp.length}
      role="group"
      aria-label={label}
      style={{ '--cols': tracks(ramp, '0px'), '--rows': tracks(ramp, 'min-content') }}
    >
      {[[0, half], [half, ramp.length]].map(([a, b]) => (
        <div key={a} className="tn-half" style={{ '--half': tracks(ramp.slice(a, b), PHONE_ROW) }}>
          {ramp.slice(a, b).map((t, i) => cell(t, a + i))}
        </div>
      ))}
    </div>
  )
}
