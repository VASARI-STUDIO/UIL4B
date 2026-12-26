// What leads a row in the System and Vision menus.
import { HARMONY_OFFSETS, hctToHex, hexToHct, simCvd } from '../../../utils/colors'

const paint = (value) => (el) => { if (el) el.style.setProperty('--pal-s', value) }

// The first three colours as that kind of vision sees them.
export function VisionStrip3({ colors, mode }) {
  return (
    <span className="pal-vstrip" aria-hidden="true">
      {colors.slice(0, 3).map((c, k) => <i key={k} ref={paint(mode === 'normal' ? c : simCvd(c, mode))} />)}
    </span>
  )
}

const at = (deg) => {
  const r = ((deg - 90) * Math.PI) / 180
  return [+(16 + 11.5 * Math.cos(r)).toFixed(2), +(16 + 11.5 * Math.sin(r)).toFixed(2)]
}

// A hue ring starting at the palette's own hue, with the system's points on it.
export function SystemWheel({ system, seed }) {
  const hue = hexToHct(seed)[0]
  const points = (HARMONY_OFFSETS[system] || HARMONY_OFFSETS.auto).map(at)
  return (
    <svg className="pal-wheel" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {Array.from({ length: 24 }, (_, k) => (
        <path key={k} d={`M${at(k * 15).join(' ')}A11.5 11.5 0 0 1 ${at(k * 15 + 15.5).join(' ')}`} stroke={hctToHex((hue + k * 15 + 7) % 360, 46, 62)} strokeWidth="4" fill="none" />
      ))}
      {points.length > 1 && <path d={`M${points.map((p) => p.join(' ')).join('L')}${points.length > 2 ? 'Z' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.25" />}
      {points.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i ? 2.6 : 3.6} fill="var(--menu)" stroke="currentColor" strokeWidth="1.75" />)}
    </svg>
  )
}
