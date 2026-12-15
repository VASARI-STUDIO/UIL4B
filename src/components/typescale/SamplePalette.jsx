import { KIT_COLOURS } from '../home/uil4bKit'

// A schematic of UI L4B's kit: the four kit colours as a strip, drawn in one box.
// The hairline round each swatch keeps the light ones readable on a white or ivory ground.
export default function SamplePalette({ className = 'sample-palette' }) {
  const label = `UI L4B kit colours: ${KIT_COLOURS.map(c => c.name).join(', ')}.`
  return (
    <svg className={className} viewBox="0 0 480 78" width="480" height="78" role="img" aria-label={label}>
      {KIT_COLOURS.map((c, i) => (
        <rect key={c.name} x={i * 120 + 2} y="2" width="116" height="74" rx="8" fill={c.hex} stroke="currentColor" strokeOpacity=".2" strokeWidth="1" />
      ))}
    </svg>
  )
}
