// THE LINES OF THE BOOKMARKS SECTION, as numbers in and an SVG path out, so they can be tested alone.
//
// `side` is 0 for the names on the left and 1 for the right, `W` the stage's width, `mid` the height at
// which the thing in the middle is centred, `half` half its width and `tall` its height, `y` the name's
// centre, and `row` its place counted from the middle of its side. Everything is worked out for the left and mirrored.

const n = (v) => Math.round(v * 10) / 10
// Between two lines where they meet the app. A narrow stage gives the curves little room to bend, so
// there they fan out over the app's whole side, short of its rounded corners.
const spreadOf = (W, tall) => (W < 860 ? Math.min(18, (tall - 56) / 13) : 14)
const WINDOW_SPREAD = 18 // the same, at the open window

const curve = ({ W, mid, side, y, row }, from, bend, to, spread) => {
  const at = (x) => n(side ? W - x : x)
  const end = n(mid + row * spread)
  const pull = Math.max(0, to - bend) * 0.5
  return `M${at(from)} ${n(y)}H${at(bend)}C${at(bend + pull)} ${n(y)} ${at(to - pull)} ${end} ${at(to)} ${end}`
}

/** From just after a name, level until every name on that side is cleared, then into the app. */
export function linePath(at) {
  const { W, half, tall, side, y, start, bend } = at
  return { d: curve(at, start, bend, W / 2 - half, spreadOf(W, tall)), x: n(side ? W - start : start), y: n(y) }
}

/** The names have gone in: what is left of a line, from the stage's edge to the open window. */
export function windowLine(at) {
  const gap = at.W / 2 - at.half
  return gap < 72 ? { d: null } : { d: curve(at, gap * 0.1, gap * 0.45, gap, WINDOW_SPREAD) }
}
