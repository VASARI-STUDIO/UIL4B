// The Big Tuesday logo: a pizza in seven slices, one a night, with Tuesday's reaching further out.
const TURN = 360 / 7
const GAP = 3.2
const at = (r, deg) => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)].map((n) => +n.toFixed(1))

export const SLICES = Array.from({ length: 7 }, (_, i) => {
  const big = i === 1
  const r = big ? 176 : 118
  const from = i * TURN - TURN / 2
  const mid = from + TURN / 2
  return { big, d: `M0 0L${at(r, from + GAP).join(' ')}A${r} ${r} 0 0 1 ${at(r, from + TURN - GAP).join(' ')}Z`, rest: at(16, mid), out: at(big ? 24 : 16, mid) }
})
export const TOPPINGS = [[74, -7, 11], [112, 9, 14], [146, -9, 12]].map(([r, off, size]) => { const [cx, cy] = at(r, TURN + off); return { cx, cy, r: size } })
