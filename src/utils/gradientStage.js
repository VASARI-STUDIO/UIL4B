// Geometry of the picture you edit on: where each stop, handle and label sits.
// Pure numbers in picture pixels; no React, no DOM.

const RAD = Math.PI / 180
const clamp = (v, low, high) => Math.max(low, Math.min(high, v))
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Each mesh point's pool size (width, height, in percent of the box), as the paint draws it. */
export const MESH_SPREAD = [[95, 104], [80, 70], [68, 83], [68, 61], [70, 50]]
// The dotted ring sits inside the pool's soft edge.
const RING = 0.61

/**
 * A linear gradient's line at the true CSS angle. It is never bent or rescaled: a stop whose place is
 * outside the frame slides along its own colour band, square to the line, until it can be held.
 */
export function linearGeometry(width, height, angle, phone = false) {
  const a = angle * RAD
  const dir = [Math.sin(a), -Math.cos(a)]
  const normal = [-dir[1], dir[0]]
  const length = Math.abs(width * dir[0]) + Math.abs(height * dir[1])
  const margin = phone ? 22 : 28
  const slack = phone ? 5 : 8
  const keep = 1 - 2 * (margin * (Math.abs(dir[0]) + Math.abs(dir[1])) + slack) / length
  const limit = (length * keep) / 2
  const along = (t) => [width / 2 + dir[0] * t, height / 2 + dir[1] * t]
  const onLine = (q) => along(clamp(q, -limit, limit))
  const place = (q) => {
    const o = onLine(q)
    let low = -1e9
    let high = 1e9
    for (const [i, size] of [[0, width], [1, height]]) {
      if (Math.abs(normal[i]) < 1e-6) continue
      let u = (margin - o[i]) / normal[i]
      let v = (size - margin - o[i]) / normal[i]
      if (u > v) [u, v] = [v, u]
      low = Math.max(low, u)
      high = Math.min(high, v)
    }
    const s = clamp(0, low, high)
    return [o[0] + normal[0] * s, o[1] + normal[1] * s]
  }
  const reach = (inset) => [
    Math.abs(dir[0]) > 1e-6 ? (width / 2 - inset) / Math.abs(dir[0]) : 1e9,
    Math.abs(dir[1]) > 1e-6 ? (height / 2 - inset) / Math.abs(dir[1]) : 1e9,
  ]
  const hold = Math.min(limit, ...reach(margin))
  const full = Math.min(length / 2, ...reach(0))
  const offset = (p) => length * (p / 100 - 0.5)
  const at = (p) => place(offset(p))
  return {
    kind: 'linear', dir, normal, length,
    // Where a press on the line adds a stop, and the solid line itself.
    holds: [along(-hold), along(hold)],
    line: [along(-full), along(full)],
    at,
    band: (p) => {
      const a0 = at(p)
      const o = onLine(offset(p))
      return dist(a0, o) > 2 ? [a0, o] : null
    },
    percentAt: (x, y) => (((x - width / 2) * dir[0] + (y - height / 2) * dir[1]) / length + 0.5) * 100,
  }
}

/** CSS draws an ellipse to the farthest corner; stops run along the line to that corner. */
export function radialGeometry(width, height, centre, phone = false) {
  const cx = (width * centre.x) / 100
  const cy = (height * centre.y) / 100
  const margin = phone ? 34 : 44
  const corner = [(cx <= width / 2 ? width : 0) - cx, (cy <= height / 2 ? height : 0) - cy]
  let fits = 1
  for (const [a, c, size] of [[0, cx, width], [1, cy, height]]) {
    if (corner[a]) fits = Math.min(fits, ((corner[a] > 0 ? size - margin : margin) - c) / corner[a])
  }
  const rx = Math.max(cx, width - cx) * Math.SQRT2
  const ry = Math.max(cy, height - cy) * Math.SQRT2
  const q0 = Math.atan2(corner[1] / ry, corner[0] / rx)
  const edge = phone ? 22 : 28
  const inside = (x, y) => x >= edge && y >= edge && x <= width - edge && y <= height - edge
  return {
    kind: 'radial', cx, cy, corner, rx, ry,
    at: (p) => {
      const t = p / 100
      // Past the margin, a stop slides round its own ring.
      if (t > fits) {
        for (let a = 0; a <= 180; a += 1) {
          for (const g of [a, -a]) {
            const x = cx + rx * t * Math.cos(q0 + g * RAD)
            const y = cy + ry * t * Math.sin(q0 + g * RAD)
            if (inside(x, y)) return [x, y]
          }
        }
      }
      const u = Math.min(t, fits)
      return [cx + corner[0] * u, cy + corner[1] * u]
    },
    percentAt: (x, y) => Math.hypot((x - cx) / rx, (y - cy) / ry) * 100,
  }
}

export function conicGeometry(width, height, centre, angle, phone = false) {
  const cx = (width * centre.x) / 100
  const cy = (height * centre.y) / 100
  const r = Math.min(width, height) * (phone ? 0.36 : 0.34)
  return {
    kind: 'conic', cx, cy, r,
    at: (p) => {
      const a = (angle + p * 3.6) * RAD
      return [cx + Math.sin(a) * r, cy - Math.cos(a) * r]
    },
    percentAt: (x, y) => ((((Math.atan2(x - cx, -(y - cy)) / RAD - angle) % 360) + 360) % 360) / 3.6,
  }
}

const meshPlace = (p, width, height) => [clamp((p.x * width) / 100, 26, width - 26), clamp((p.y * height) / 100, 26, height - 26)]

export function stageGeometry({ type, width, height, angle, centre, phone = false, points = [] }) {
  if (type === 'Linear') return linearGeometry(width, height, angle, phone)
  if (type === 'Radial') return radialGeometry(width, height, centre, phone)
  if (type === 'Conic') return conicGeometry(width, height, centre, angle, phone)
  return { kind: 'mesh', at: (_, i) => (points[i] ? meshPlace(points[i], width, height) : null), percentAt: () => 0 }
}

const whole = (v) => Math.round(clamp(v, 0, 100))

/** The stop position a pointer at (x, y) gives. */
export const percentFromPointer = (geometry, x, y) => whole(geometry.percentAt(x, y))

/** The centre a pointer at (x, y) gives, in percent. */
export const centreFromPointer = (x, y, width, height) => ({ x: whole((x / width) * 100), y: whole((y / height) * 100) })

/** A mesh point may sit a little outside the picture. */
export const meshPointFromPointer = (x, y, width, height) => ({
  x: Math.round(clamp((x / width) * 100, -10, 110)),
  y: Math.round(clamp((y / height) * 100, -10, 110)),
})

/** A mesh point's spread, measured in the dotted ring's own two radii. */
export function meshSpreadFromPointer(x, y, width, height, point, index) {
  const [w, h] = MESH_SPREAD[index]
  const z = Math.hypot(((x / width) * 100 - point.x) / (w * RING), ((y / height) * 100 - point.y) / (h * RING)) * 100
  return Math.round(clamp(z, 20, 160))
}

/** The pointer's bearing round the middle of a box, in CSS degrees. */
export const bearing = (x, y, width, height) => Math.atan2(x - width / 2, -(y - height / 2)) / RAD

/** The angle after turning from `start` by the pointer's travel; `snap` holds it to 15 degrees. */
export function turnedAngle(start, fromBearing, toBearing, snap = false) {
  let v = (((start + toBearing - fromBearing) % 360) + 360) % 360
  if (snap) v = Math.round(v / 15) * 15
  return Math.round(v) % 360
}

/** The percent a press on the line would add a stop at, or null when it isn't on the line. */
export function pressOnLine(geometry, x, y, phone = false) {
  if (geometry.kind !== 'linear' && geometry.kind !== 'radial') return null
  const [a, b] = geometry.kind === 'linear' ? geometry.holds : [[geometry.cx, geometry.cy], geometry.at(100)]
  const v = [b[0] - a[0], b[1] - a[1]]
  const t = ((x - a[0]) * v[0] + (y - a[1]) * v[1]) / (v[0] ** 2 + v[1] ** 2)
  if (!(t >= 0.02 && t <= 0.98)) return null
  const q = [a[0] + v[0] * t, a[1] + v[1] * t]
  if (Math.hypot(q[0] - x, q[1] - y) > (phone ? 14 : 9)) return null
  return percentFromPointer(geometry, q[0], q[1])
}

const path = (a, b) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`

// The first of several spots that stays on the picture and clear of the others.
function stepAside([x, y], r, angles, { width, height, geometry, seen }) {
  let best = null
  angles.forEach((a, k) => {
    const q = [x + Math.cos(a) * r, y + Math.sin(a) * r]
    const offEdge = q[0] < 18 || q[1] < 18 || q[0] > width - 18 || q[1] > height - 18
    const onCentre = geometry.cx != null && dist(q, [geometry.cx, geometry.cy]) < 42
    const cost = (offEdge ? 100 : 0) + (onCentre ? 50 : 0) + seen.filter((v) => dist(v, q) < 42).length * 10 + k
    if (!best || cost < best[1]) best = [q, cost]
  })
  return best[0]
}

// Discs that would overlap step sideways, each along its own colour band where there is one.
function placeDiscs(input, geometry, lines) {
  const { type, width, height, stops, active, phone = false, tablet = false } = input
  const computer = !phone && !tablet
  const seen = []
  const discs = []
  stops.forEach((stop, i) => {
    const spot = geometry.at(stop.position, i)
    if (!spot) return
    let [x, y] = spot
    // A radial centre can sit on the edge. Its handle stays whole inside the picture, as a mesh point does.
    if (type === 'Radial' && !i && stop.position < 4) [x, y] = [clamp(x, 26, width - 26), clamp(y, 26, height - 26)]
    const around = { width, height, geometry, seen }
    if (type === 'Conic' && seen.some((q) => dist(q, [x, y]) < 20)) {
      const a = Math.atan2(y - geometry.cy, x - geometry.cx)
      const from = [x, y]
      ;[x, y] = stepAside(from, computer ? 40 : 46, [a, a + 0.8, a - 0.8, a + Math.PI / 2, a - Math.PI / 2, a + Math.PI], around)
      lines.push({ kind: 'line', d: path(from, [x, y]) })
    }
    if (type === 'Radial' && !computer && i && stops.length < 9 && seen.some((q) => dist(q, [x, y]) < 40)) {
      const a = Math.atan2(y - geometry.cy, x - geometry.cx)
      const from = [x, y]
      ;[x, y] = stepAside(from, 46, [a + Math.PI / 2, a - Math.PI / 2, a + 0.8, a - 0.8, a], around)
      lines.push({ kind: 'line', d: path(from, [x, y]) })
    }
    if (type === 'Linear') {
      const gap = phone ? 26 : 32
      const step = computer ? 32 : stops.length > 8 ? gap : 46
      const [x0, y0] = [x, y]
      let q = 0
      while (seen.some((z) => dist(z, [x, y]) < gap) && q < 6) {
        q += 1
        const o = (q % 2 ? 1 : -1) * Math.ceil(q / 2) * step
        x = x0 + geometry.normal[0] * o
        y = y0 + geometry.normal[1] * o
        const edge = phone && stops.length > 8 && i !== active ? 11 : 16
        if (x < edge || y < edge || x > width - edge || y > height - edge) { x = x0; y = y0 }
      }
    }
    seen.push([x, y])
    discs.push({ i, x, y })
  })
  return discs
}

// The turn handle sits in the middle of the line, or slides along it to a free gap, or steps to the side.
function placeTurnHandle(input, geometry) {
  const { width, height, stops } = input
  let x = width / 2
  let y = height / 2
  let arm = null
  const [a, b] = geometry.holds
  const v = [b[0] - a[0], b[1] - a[1]]
  const vl = Math.hypot(...v)
  const u = [v[0] / vl, v[1] / vl]
  const spots = stops.map((s) => geometry.at(s.position))
  if (spots.some((q) => dist(q, [x, y]) < 46)) {
    const free = (t) => spots.every((z) => Math.hypot(z[0] - x - u[0] * t, z[1] - y - u[1] * t) >= 46)
    let found = false
    for (let t = 8; t < vl / 2 - 40; t += 6) {
      const h = [-t, t].find(free)
      if (h != null) { x += u[0] * h; y += u[1] * h; found = true; break }
    }
    if (!found) {
      const side = [x - u[1] * 46, y + u[0] * 46]
      const from = [x, y]
      if (side[0] > 20 && side[1] > 20 && side[0] < width - 20 && side[1] < height - 20) [x, y] = side
      else { x += u[1] * 46; y -= u[0] * 46 }
      arm = path(from, [x, y])
    }
  }
  return { x, y, arm }
}

// The mesh spread handle: on the ring where there is most clear space; it keeps its angle while held.
function placeRing(input, geometry) {
  const { width, height, points, active, heldRing } = input
  const point = points[active]
  if (!point) return null
  const [w, h] = MESH_SPREAD[active]
  const scale = (point.size ?? 100) / 100
  const rx = ((w * scale) / 100) * width * RING
  const ry = ((h * scale) / 100) * height * RING
  const others = points.map((p) => meshPlace(p, width, height))
  let best = null
  for (let k = 0; k < 24; k += 1) {
    const a = k * 15 * RAD
    const x = (point.x * width) / 100 + rx * Math.cos(a)
    const y = (point.y * height) / 100 + ry * Math.sin(a)
    if (x < 24 || y < 24 || x > width - 24 || y > height - 24) continue
    const score = Math.min(80, ...others.map((q) => Math.hypot(q[0] - x, q[1] - y))) - k * 0.4 - (k % 3 ? 6 : 0)
    if (heldRing === k) { best = [1e4, x, y, k]; break }
    if (!best || score > best[0]) best = [score, x, y, k]
  }
  const centre = geometry.at(0, active)
  const ellipse = { cx: (point.x * width) / 100, cy: (point.y * height) / 100, rx, ry }
  if (!best) return { ellipse }
  const [, x, y, step] = best
  return { ellipse, x, y, step, turn: Math.round(Math.atan2(y - centre[1], x - centre[0]) / RAD), spoke: path(centre, [x, y]) }
}

// A stop that slid off the line, or sits in a crowd, says where it belongs.
function placeLabels(input, geometry, discs, knob) {
  const { type, width, height, stops, active, multi, large } = input
  const scale = large ? 1.6 : 1
  const spots = discs.map((d) => [d.x, d.y])
  const labels = []
  discs.forEach((disc, i) => {
    const stop = stops[disc.i]
    let aim
    if (type === 'Conic') {
      aim = spots.some((q, j) => j !== i && dist(q, spots[i]) < 48) ? [spots[i], [geometry.cx, geometry.cy]] : null
    } else {
      const band = geometry.band(stop.position)
      aim = band && [spots[i], band[1]]
    }
    if (!aim || (disc.i === active && !multi)) return
    const [a, z] = aim
    const text = `${Math.round(stop.position)}%`
    const half = (text.length * 4 + 7) * scale
    const away = Math.atan2(z[1] - a[1], z[0] - a[0])
    const kept = stop.lockColour || stop.lockPosition
    let best = null
    for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = [a[0] + sx * (22 + half), a[1] + sy * ((scale > 1 ? 38 : 32) + (kept ? 5 : 0))]
      if (!sx) {
        const x = clamp(q[0], half + 8, width - half - 8)
        if (Math.abs(x - q[0]) < 17) q[0] = x
      }
      const turn = Math.atan2(sy, sx) - away
      const cost = (q[0] < half + 8 || q[1] < 10 * scale + 8 || q[0] > width - half - 8 || q[1] > height - 10 * scale - 8 ? 9 : 0)
        + (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < 0.75 ? 3 : 0)
        + (type === 'Conic' && Math.hypot(a[0] - geometry.cx, a[1] - geometry.cy) > geometry.r + 20 && Math.hypot(q[0] - geometry.cx, q[1] - geometry.cy) < geometry.r + 30 ? 3 : 0)
        + [...spots, ...(knob ? [[knob.x, knob.y]] : [])].filter((v) => v !== spots[i] && Math.abs(v[0] - q[0]) < half + 18 && Math.abs(v[1] - q[1]) < 28).length * 4
        + (sx ? 0 : 0.5)
        + labels.filter((v) => Math.abs(v.x - q[0]) < half * 2 + 4 && Math.abs(v.y - q[1]) < 22).length * 4
      if (!best || cost < best[1]) best = [q, cost]
    }
    if (best[1] >= 3.6) return
    labels.push({ i: disc.i, x: best[0][0], y: best[0][1], half, text })
  })
  return labels
}

// The chosen stop's tag looks for a clear place: beside the stop, then round it, then anywhere,
// never over a stop, a handle or the edge.
function placeTag(input, geometry, discs, { knob, ring, labels }) {
  const { type, width, height, stops, active, phone = false, large, dragging } = input
  const disc = discs.find((d) => d.i === active)
  const stop = stops[active]
  const mesh = type === 'Mesh'
  if (input.multi || (mesh && stops.length > 5) || !stop || !disc) return null
  const at = [disc.x, disc.y]
  const along = mesh ? [1, 0]
    : type === 'Linear' ? [geometry.holds[1][0] - geometry.holds[0][0], geometry.holds[1][1] - geometry.holds[0][1]]
      : type === 'Radial' ? geometry.corner
        : [at[1] - geometry.cy, geometry.cx - at[0]]
  const vl = Math.hypot(...along) || 1
  const step = phone && !large && !mesh && (stops.length > 6 || stops.some((q, i) => i !== active && Math.abs(q.position - stop.position) < 8))
  const order = stops.map((q, i) => [q.position, i]).sort((a, b) => a[0] - b[0]).map((q) => q[1])
  const rank = order.indexOf(active)
  const atEnd = rank < 1 || rank > order.length - 2
  const hw = step ? (atEnd ? 60 : 84) : mesh ? (large ? 74 : phone ? 50 : 39) : large ? 95 : phone ? 70 : 58
  const hh = step || large ? 22 : phone ? 17 : 15
  const u = [along[1] / vl, -along[0] / vl]
  const reachOut = (du, dv) => 26 + Math.abs(du) * hw + Math.abs(dv) * hh
  const inside = ([x, y]) => x > hw + 8 && y > hh + 8 && x < width - hw - 8 && y < height - hh - 8
  const busy = discs.map((d) => [d.x, d.y])
  if (knob) busy.push([knob.x, knob.y])
  if (ring?.x != null) {
    const t = Math.min(0.6, 48 / Math.hypot(ring.x - at[0], ring.y - at[1]))
    busy.push([ring.x, ring.y], [at[0] + (ring.x - at[0]) * t, at[1] + (ring.y - at[1]) * t])
  }
  if (geometry.cx != null && (type === 'Conic' || stops[0].position >= 4)) busy.push([geometry.cx, geometry.cy])
  const all = busy.filter((q) => dist(q, at) > 4)
  const bump = (x, y) => all.filter((q) => Math.abs(q[0] - x) < hw + (step ? 14 : 16) && Math.abs(q[1] - y) < hh + 16).length
  const onLabel = (x, y) => (labels.some((v) => Math.abs(v.x - x) < v.half + hw + 3 && Math.abs(v.y - y) < hh + 14) ? 160 : 0)

  let best = null
  let spot = null
  const offer = (cost, x, y) => { if (best === null || cost < best) { best = cost; spot = [x, y] } }
  for (let k = 0; k < 24; k += 1) {
    const t = ((k % 2 ? -1 : 1) * Math.ceil(k / 2) * Math.PI) / 12
    const du = u[0] * Math.cos(t) - u[1] * Math.sin(t)
    const dv = u[0] * Math.sin(t) + u[1] * Math.cos(t)
    for (let m = 0; m < 6; m += 1) {
      const e = reachOut(du, dv) + m * 18
      const q = [at[0] + du * e, at[1] + dv * e]
      if (inside(q)) offer(bump(q[0], q[1]) * 1000 + onLabel(q[0], q[1]) + m * 18 + Math.min(k, 24 - k) * 6 + (k > 11 ? 1 : 0), q[0], q[1])
    }
  }
  for (let x = hw + 9; x < width - hw - 8; x += 12) {
    for (let y = hh + 9; y < height - hh - 8; y += 12) {
      const over = Math.abs(x - at[0]) < hw + 22 && Math.abs(y - at[1]) < hh + 22
      const base = 70 + Math.hypot(x - at[0], y - at[1]) + (over ? 1500 : 0)
      if (best !== null && base >= best) continue
      offer(bump(x, y) * 1000 + onLabel(x, y) + base, x, y)
    }
  }
  if (!spot) spot = [at[0] + u[0] * reachOut(u[0], u[1]), at[1] + u[1] * reachOut(u[0], u[1])]

  let x = clamp(spot[0], hw + 8, width - hw - 8)
  let y = clamp(spot[1], hh + 8, height - hh - 8)
  const gap = Math.hypot(Math.max(0, Math.abs(x - at[0]) - hw), Math.max(0, Math.abs(y - at[1]) - hh))
  const nearer = all.some((q) => Math.hypot(q[0] - x, q[1] - y) < Math.hypot(at[0] - x, at[1] - y))
  const joined = gap > (step ? 30 : large ? 8 : nearer ? 8 : 32) && !dragging
  const lx = Math.max(x - hw + 18, Math.min(x + hw - 18, at[0]))
  const ly = Math.max(y - hh, Math.min(y + hh, at[1]))
  if (joined && !step) x = clamp(x, hw + 18, width - hw - 18)
  return {
    x, y, hw, hh,
    step: step ? { previous: rank < 1 ? null : order[rank - 1], next: rank > order.length - 2 ? null : order[rank + 1] } : null,
    join: joined ? path(at, [lx, ly]) : null,
  }
}

// On a phone a finger hides the stop it moves, so a larger label rides above it.
function placeBubble(input, discs) {
  const { width, height, active, fromRail } = input
  const disc = discs.find((d) => d.i === active)
  if (!disc) return null
  if (fromRail) return { x: clamp(27 + ((width - 54) * input.stops[active].position) / 100, 84, width - 84), y: height - 38 }
  let best = null
  ;[[0, -84], [-96, -62], [96, -62], [-122, 0], [122, 0], [0, 92]].forEach(([dx, dy], k) => {
    const q = [clamp(disc.x + dx, 84, width - 84), disc.y + dy]
    const cost = (q[1] < 36 || q[1] > height - 36 ? 100 : 0)
      + (Math.abs(q[0] - disc.x) < 98 && Math.abs(q[1] - disc.y) < 50 ? 60 : 0)
      + discs.filter((v) => v.i !== active && Math.abs(v.x - q[0]) < 94 && Math.abs(v.y - q[1]) < 46).length * 10 + k
    if (!best || cost < best[1]) best = [q, cost]
  })
  return { x: best[0][0], y: best[0][1] }
}

/**
 * Everything drawn over the picture. `stops` are { position, lockColour, lockPosition };
 * `points` are the mesh's { x, y, size }. `dragging` is true while a stop or point moves.
 */
export function layoutStage(input) {
  const { type, stops, active, multi, phone = false, dragging = false } = input
  const geometry = stageGeometry(input)
  const lines = []
  let ellipse = null
  let ring = null
  if (type === 'Linear') {
    for (const stop of stops) {
      const band = geometry.band(stop.position)
      if (band) lines.push({ kind: 'guide', d: path(band[0], band[1]) })
    }
    lines.push({ kind: 'line', d: path(geometry.line[0], geometry.line[1]) })
  } else if (type === 'Radial') {
    lines.push({ kind: 'line', d: path([geometry.cx, geometry.cy], geometry.at(100)) })
    const s = (stops[active]?.position ?? 0) / 100
    if (s > 0.02 && active > 0) {
      ellipse = { cx: geometry.cx, cy: geometry.cy, rx: Math.abs(geometry.corner[0]) * s * 1.4142, ry: Math.abs(geometry.corner[1]) * s * 1.4142 }
    }
  } else if (type === 'Conic') {
    const { cx, cy, r } = geometry
    lines.push({ kind: 'line', d: `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0` })
  } else {
    ring = placeRing(input, geometry)
    if (ring) ellipse = ring.ellipse
  }
  const discs = placeDiscs(input, geometry, lines)
  // While the first radial stop sits at the middle it is the centre handle too.
  const centreOnStop = type === 'Radial' && stops[0]?.position < 4
  const centre = (type === 'Radial' && !centreOnStop) || type === 'Conic' ? { x: geometry.cx, y: geometry.cy } : null
  let knob = null
  if (type === 'Linear') {
    knob = placeTurnHandle(input, geometry)
    if (knob.arm) lines.unshift({ kind: 'line', d: knob.arm })
  }
  const labels = (type === 'Linear' || type === 'Conic') && !dragging ? placeLabels(input, geometry, discs, knob) : []
  const tag = placeTag(input, geometry, discs, { knob, ring, labels })
  const shown = tag && !dragging
    ? labels.filter((v) => !(Math.abs(v.x - tag.x) < v.half + tag.hw + 3 && Math.abs(v.y - tag.y) < tag.hh + 14))
    : labels
  const bubble = phone && dragging && !multi ? placeBubble(input, discs) : null
  return {
    geometry, lines, ellipse, ring, discs, centre, centreOnStop,
    knob: phone && dragging ? null : knob,
    labels: shown,
    tag: bubble ? null : tag,
    bubble,
  }
}

/** Stops in position order (stable), and where the chosen one lands. Used when a drag is let go. */
export function settleOrder(stops, active) {
  const order = stops.map((s, i) => [s, i]).sort((a, b) => a[0].position - b[0].position || a[1] - b[1])
  if (order.every(([, i], at) => i === at)) return null
  return { stops: order.map(([s]) => s), active: order.findIndex(([, i]) => i === active) }
}

/** What the screen calls a stop: its palette role where it has one, else its place in the run. */
export function placeName(stops, i) {
  const rank = stops.filter((s, j) => s.position < stops[i].position || (s.position === stops[i].position && j < i)).length
  return rank === 0 ? 'Start' : rank === stops.length - 1 ? 'End' : stops.length === 3 ? 'Mid' : `Mid ${rank}`
}

// The one name the panel and its messages use: a mesh point by its number, then the
// stop's palette role, then its place along the line.
export function panelName(role, stops, i, mesh) {
  if (mesh && stops.length < 6) return `Point ${i + 1}`
  return role && !role.custom ? role.label : placeName(stops, i)
}

export function stopName(role, stops, i) {
  return `${role && !role.custom ? role.label : placeName(stops, i)}, stop ${i + 1}`
}

/** The ink for a number that sits on a colour: white where it reads, else near black. */
export const inkOn = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) > 4.5 ? '#fff' : '#121418'
}
