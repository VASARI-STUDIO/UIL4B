// Where a pointer on the bar is going, while a menu is already open.
//
// Crossing a neighbouring name on the way to a far picture keeps one heading, so the open menu stays.
// Going to a name and then turning down into its menu changes heading, so that name's menu opens,
// however quickly it was done.

/** Points kept behind the pointer: enough to read a heading, never a history. */
const KEEP = 48
/** A heading is read over this much travel, so one shaky step does not decide it. */
const REACH = 10
/** Leaving is read over less: a pointer low on a name has only a few pixels left to turn in. */
export const LEAVING = 6
/** A shallow line shows itself only over more. */
export const DRIFT = 24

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
    heading(reach = REACH) {
      const end = points[points.length - 1]
      for (let i = points.length - 2; i >= 0; i -= 1) {
        const dx = end.x - points[i].x
        const dy = end.y - points[i].y
        if (Math.hypot(dx, dy) >= reach) return { dx, dy }
      }
      return null
    },
  }
}

const degrees = ({ dx, dy }) => (Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI

/** True while the pointer is on a shallow line down across the names, rather than along them. */
export const driftingDown = (line) => Boolean(line) && line.dy >= 2 && degrees(line) < 40

/**
 * True when the pointer came to this name and then turned down into its menu.
 * `into` and `out` are its headings on entering and leaving. `reached` is whether it got as far as the
 * name's middle: coming up out of a menu it must, or it only brushed the lower edge. Coming along the bar
 * it need not, as people cross the names low as well as high.
 */
export function turnedDown(into, out, reached = true) {
  if (!into || !out) return false
  if (!reached && degrees(into) < -15) return false
  const leaving = degrees(out)
  return leaving >= 40 && leaving - degrees(into) >= 25
}
