// Where a pointer on the bar is going, while a menu is already open.
//
// Crossing a neighbouring name on the way to a far picture keeps one heading, so the open menu stays.
// Going to a name and then turning down into its menu changes heading, so that name's menu opens,
// however quickly it was done.

/** Points kept behind the pointer: enough to read a heading, never a history. */
const KEEP = 24
/** A heading is read over this much travel, so one shaky step does not decide it. */
const REACH = 10

export function makeTrail() {
  let points = []
  return {
    add(x, y) {
      const last = points[points.length - 1]
      if (last && last.x === x && last.y === y) return
      points.push({ x, y })
      if (points.length > KEEP) points = points.slice(-KEEP)
    },
    /** The heading into the newest point, as { dx, dy }, or null while there is too little travel. */
    heading() {
      const end = points[points.length - 1]
      for (let i = points.length - 2; i >= 0; i -= 1) {
        const dx = end.x - points[i].x
        const dy = end.y - points[i].y
        if (Math.hypot(dx, dy) >= REACH) return { dx, dy }
      }
      return null
    },
  }
}

const degrees = ({ dx, dy }) => (Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI

/**
 * True when the pointer came to this name and then turned down into its menu.
 * `into` and `out` are its headings on entering and leaving; `reached` is whether it got as far as the
 * name itself, rather than brushing the lower edge.
 */
export function turnedDown(into, out, reached = true) {
  if (!reached || !into || !out) return false
  const leaving = degrees(out)
  return leaving >= 40 && leaving - degrees(into) >= 25
}
