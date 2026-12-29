import { useEffect, useRef } from 'react'
import { linePieces } from '../../utils/tintLine'
import TintStep from './TintStep'

// Your step is bigger than the rest, by a different amount in each layout.
const GROW = { desk: 2.1, tab: 1.7, phone: 1.9 }
// A phone row is at least a touch target; yours holds three lines and a field.
const PHONE_ROW = '2.75rem'
// The narrowest phones set --yours: their hex has a line of its own.
const YOURS_ROW = 'var(--yours, 6rem)'
const SAYING_ROW = 'calc(var(--yours, 6rem) + var(--say, 3.25rem))'

export default function TintScale({ ramp, at, layout, large, label, line, onPut, ...stepProps }) {
  const scale = useRef(null)
  const saying = !!stepProps.place.messages
  // On a short phone, or with enlarged text or a message, the tiles run past the screen, so the scale opens on your colour, and
  // again whenever your tile changes place or size. With the keyboard up there may be no room for the whole tile: the field stays.
  useEffect(() => {
    const box = scale.current
    const tile = box?.querySelector('.tn-yours')
    if (!(large || saying || layout === 'phone') || !tile || typeof ResizeObserver === 'undefined') return undefined
    const watch = new ResizeObserver(() => {
      const a = box.getBoundingClientRect()
      const whole = tile.getBoundingClientRect()
      const typing = whole.height > a.height && tile.contains(document.activeElement)
      const b = typing ? document.activeElement.getBoundingClientRect() : whole
      if (b.top < a.top || b.bottom > a.bottom) box.scrollTop += b.top - a.top - Math.max(0, (a.height - b.height) / 2)
    })
    watch.observe(tile)
    watch.observe(box)
    return () => watch.disconnect()
  }, [large, saying, layout, at])
  // Moving your colour draws its controls in another tile, so the keyboard's place moves with it.
  const moved = useRef(false)
  useEffect(() => {
    if (moved.current) scale.current?.querySelector('#tn-pickstep')?.focus()
    moved.current = false
  }, [at])
  const put = (step) => { moved.current = true; onPut(step) }
  const steps = ramp.map((t) => t.label)
  const grow = GROW[layout]
  const tracks = (list, min) => list.map((t) => `minmax(${t.label === at && min === PHONE_ROW ? (stepProps.place.messages ? SAYING_ROW : YOURS_ROW) : min}, ${t.label === at ? grow : 1}fr)`).join(' ')
  // On a phone the line shows in the folded scale, whose tiles are all one width; it is shaped in Adjust.
  const pieces = linePieces(ramp.map((t) => t.L), ramp.map((t) => (t.label === at && layout !== 'phone' ? grow : 1)), layout !== 'tab')
  const cell = (t, i) => (
    <TintStep
      key={t.label}
      step={t}
      i={i}
      piece={pieces[i]}
      steep={(i ? ramp[i - 1].L - t.L : t.L - ramp[1].L) > 0.13}
      line={layout === 'phone' ? undefined : line}
      yours={t.label === at}
      {...stepProps}
      onPut={put}
      place={{ ...stepProps.place, steps, hexes: ramp.map((s) => s.hex) }}
    />
  )
  // On a phone: lights on the left, darks on the right. Each half shares its own height.
  const half = Math.ceil(ramp.length / 2)
  return (
    <div
      ref={scale}
      className="tn-scale"
      data-steps={ramp.length}
      data-line=""
      role="group"
      aria-label={label}
      style={{ '--cols': tracks(ramp, '0px'), '--rows': tracks(ramp, 'min-content') }}
    >
      {[[0, half], [half, ramp.length]].map(([a, b]) => (
        <div key={a} className="tn-half" style={{ '--half': tracks(ramp.slice(a, b), PHONE_ROW), '--end': ramp[b - 1].hex }}>
          {ramp.slice(a, b).map((t, i) => cell(t, a + i))}
        </div>
      ))}
    </div>
  )
}
