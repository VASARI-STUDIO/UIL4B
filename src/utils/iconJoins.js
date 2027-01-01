// Lines that meet are one shape, however the pack drew them.
//
// A pack may draw an arrow as a shaft and two separate strokes that only touch at the tip. Round
// ends hide the seam. A flat end there leaves a bite out of the point, a square end pokes past
// it, and the chosen corner never shows, because to SVG there is no corner. `joinLines` rewrites
// the paths so the two outer lines at a meeting point are one line with a real corner, and any
// other line that stops there stops on the point. Free ends, round-ended dots and shapes with a
// fill are left alone, and at round ends with round corners the drawing looks the same as before.

export const NEAR = 1 / 480 // of the icon's box: 0.05 on 24 units. Packs round their numbers this coarsely.
const TURN = 0.01 // the length of the step back that keeps a square end from passing the point
const STRAIGHT = Math.PI - 0.02 // lines spread over less than half a turn leave a side open; at this gap or more it needs a corner
const ARGS = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }

const num = (n) => String(Math.round(n * 1000) / 1000)
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** Path data as absolute lines, curves and arcs, one list per separate line. Null when it does not parse. */
export function parseLines(d) {
  const text = String(d ?? '')
  const out = []
  let at = 0
  let p = [0, 0]
  let sub = null
  let ctrl = null
  let last = ''
  const read = (re) => {
    re.lastIndex = at
    const m = re.exec(text)
    if (m) at = re.lastIndex
    return m ? m[1] : null
  }
  while (/[^\s,]/.test(text.slice(at))) {
    const cmd = read(/[\s,]*([a-z])/iy)
    let kind = cmd?.toLowerCase()
    if (!cmd || !(kind in ARGS) || (!sub && kind !== 'm')) return null
    const rel = cmd === kind
    if (kind === 'z') {
      // The side a close draws is a line like any other.
      if (dist(p, sub.start) > 1e-3) sub.segs.push({ a: p, b: sub.start, c: [], arc: null })
      sub.closed = true
      sub.draws = true
      p = sub.start
      last = 'z'
      continue
    }
    for (let first = true; ; first = false) {
      const v = []
      for (let i = 0; i < ARGS[kind]; i += 1) {
        const n = read(kind === 'a' && (i === 3 || i === 4) ? /[\s,]*([01])/y : /[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)/iy)
        if (n === null) break
        v.push(Number(n))
      }
      if (!v.length && !first) break
      if (v.length < ARGS[kind]) return null
      const o = rel ? p : [0, 0]
      if (kind === 'm') {
        p = [o[0] + v[0], o[1] + v[1]]
        sub = { start: p, segs: [], closed: false }
        out.push(sub)
        kind = 'l' // numbers after a move are lines
        last = 'm'
        continue
      }
      if (sub.closed) { sub = { start: p, segs: [], closed: false }; out.push(sub) }
      const pt = (i) => [o[0] + v[i], o[1] + v[i + 1]]
      const mirror = (set) => (ctrl && set.includes(last) ? [2 * p[0] - ctrl[0], 2 * p[1] - ctrl[1]] : p)
      let to = kind === 'h' ? [o[0] + v[0], p[1]] : kind === 'v' ? [p[0], o[1] + v[0]] : pt(v.length - 2)
      const seg = { a: p, b: to, c: [], arc: null }
      if (kind === 'c') seg.c = [pt(0), pt(2)]
      else if (kind === 's') seg.c = [mirror('cs'), pt(0)]
      else if (kind === 'q') seg.c = [pt(0)]
      else if (kind === 't') seg.c = [mirror('qt')]
      else if (kind === 'a' && v[0] && v[1]) seg.arc = { rx: Math.abs(v[0]), ry: Math.abs(v[1]), turn: v[2], large: v[3], sweep: v[4] }
      ctrl = seg.c[seg.c.length - 1] || null
      sub.draws = true
      if (dist(seg.a, seg.b) > 0 || seg.c.length) sub.segs.push(seg)
      p = to
      last = kind
    }
  }
  return out
}

// An arc's centre form (SVG 1.1, F.6.5).
function centre({ a, b, arc }) {
  const f = arc.turn * Math.PI / 180
  const cos = Math.cos(f)
  const sin = Math.sin(f)
  const dx = (a[0] - b[0]) / 2
  const dy = (a[1] - b[1]) / 2
  const x = cos * dx + sin * dy
  const y = cos * dy - sin * dx
  let { rx, ry } = arc
  const over = (x / rx) ** 2 + (y / ry) ** 2
  if (over > 1) { rx *= Math.sqrt(over); ry *= Math.sqrt(over) }
  const k = (arc.large === arc.sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y * y - ry * ry * x * x) / (rx * rx * y * y + ry * ry * x * x)))
  const cx = k * rx * y / ry
  const cy = -k * ry * x / rx
  const from = Math.atan2((y - cy) / ry, (x - cx) / rx)
  let by = Math.atan2((-y - cy) / ry, (-x - cx) / rx) - from
  if (arc.sweep && by < 0) by += 2 * Math.PI
  if (!arc.sweep && by > 0) by -= 2 * Math.PI
  return { rx, ry, cos, sin, from, by, x: cos * cx - sin * cy + (a[0] + b[0]) / 2, y: sin * cx + cos * cy + (a[1] + b[1]) / 2 }
}

function pointAt(seg, t) {
  if (seg.arc) {
    const o = (seg.at ??= centre(seg))
    const u = o.from + o.by * t
    const x = o.rx * Math.cos(u)
    const y = o.ry * Math.sin(u)
    return [o.x + o.cos * x - o.sin * y, o.y + o.sin * x + o.cos * y]
  }
  let pts = [seg.a, ...seg.c, seg.b]
  while (pts.length > 1) pts = pts.slice(1).map((p, i) => lerp(pts[i], p, t))
  return pts[0]
}

const samples = (seg) => (seg.pts ??= seg.arc || seg.c.length ? Array.from({ length: 33 }, (_, i) => pointAt(seg, i / 32)) : [seg.a, seg.b])
const lengthOf = (sub) => sub.segs.reduce((n, s) => n + samples(s).reduce((m, p, i, all) => (i ? m + dist(all[i - 1], p) : 0), 0), 0)

const reversed = (seg) => ({ a: seg.b, b: seg.a, c: [...seg.c].reverse(), arc: seg.arc && { ...seg.arc, sweep: seg.arc.sweep ? 0 : 1 } })

// Whether two lines are the same line, drawn either way round.
function sameLine(a, b, near) {
  if (a.closed !== b.closed || a.segs.length !== b.segs.length) return false
  const matches = (segs) => a.segs.every((s, i) => {
    const t = segs[i]
    const [p, q] = [[s.a, ...s.c, s.b], [t.a, ...t.c, t.b]]
    if (p.length !== q.length || !s.arc !== !t.arc || p.some((x, j) => dist(x, q[j]) > near)) return false
    return !s.arc || (s.arc.large === t.arc.large && s.arc.sweep === t.arc.sweep && Math.abs(s.arc.rx - t.arc.rx) <= near && Math.abs(s.arc.ry - t.arc.ry) <= near)
  })
  return matches(b.segs) || matches(b.segs.map(reversed).reverse())
}

// Which way a line leaves its first point.
function heading(segs) {
  const s = segs[0]
  const to = s.arc ? pointAt(s, 0.001) : [...s.c, s.b].find((p) => dist(p, s.a) > 1e-4) || s.b
  return Math.atan2(to[1] - s.a[1], to[0] - s.a[0])
}
const headingAt = (sub, end) => heading(end ? sub.segs.map(reversed).reverse() : sub.segs)
const pointOf = (sub, end) => (end ? sub.segs[sub.segs.length - 1].b : sub.segs[0].a)

/**
 * Whether a line runs smoothly back into its own start, as a circle drawn from two arcs does. It
 * has no ends to shape: a round end there never shows, and it fills the middle of a small circle
 * whose stroke is wider than the circle.
 */
export function isLoop(sub, near) {
  const n = sub.segs.length
  if (!n || dist(sub.segs[0].a, sub.segs[n - 1].b) > near || lengthOf(sub) < near * 4) return false
  const turn = Math.abs(headingAt(sub, 0) - headingAt(sub, 1))
  return Math.abs(turn - Math.PI) < 0.2
}

// The widest gap between directions, and the two directions either side of it.
function widestGap(rays) {
  const all = [...rays].sort((a, b) => a.dir - b.dir)
  let best = { gap: -1 }
  all.forEach((r, i) => {
    const next = all[(i + 1) % all.length]
    const gap = i === all.length - 1 ? next.dir + 2 * Math.PI - r.dir : next.dir - r.dir
    if (gap > best.gap) best = { gap, pair: [r, next] }
  })
  return best
}

// Every line that passes through `p` without stopping there.
function passing(subs, p, near) {
  const out = []
  for (const sub of subs) {
    const n = sub.segs.length
    for (let i = 0; i < n; i += 1) {
      const seg = sub.segs[i]
      if (dist(seg.a, p) <= near) {
        if (i === 0 && !sub.closed) continue
        const before = sub.segs[(i - 1 + n) % n]
        out.push({ sub, at: i, dir: heading([reversed(before)]) }, { sub, at: i, dir: heading([seg]) })
        continue
      }
      if (dist(seg.b, p) <= near) continue
      const pts = samples(seg)
      for (let j = 1; j < pts.length; j += 1) {
        const [a, b] = [pts[j - 1], pts[j]]
        const len = dist(a, b)
        if (!len) continue
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / len ** 2))
        if (dist(lerp(a, b, t), p) > near) continue
        const dir = Math.atan2(b[1] - a[1], b[0] - a[0])
        out.push({ sub, at: null, dir }, { sub, at: null, dir: dir > 0 ? dir - Math.PI : dir + Math.PI })
        break
      }
    }
  }
  return out
}

function clustersOf(subs, near) {
  const spots = []
  for (const sub of subs) {
    if (sub.closed || !sub.key) continue
    for (const end of [0, 1]) {
      const p = pointOf(sub, end)
      const ray = { sub, end, dir: headingAt(sub, end) }
      const spot = spots.find((s) => dist(s.p, p) <= near)
      if (spot) spot.ends.push(ray)
      else spots.push({ p, ends: [ray] })
    }
  }
  for (const s of spots) s.past = passing(subs, s.p, near)
  return spots.filter((s) => s.ends.length + s.past.length > 1)
}

const text = (seg) => {
  const to = seg.b.map(num).join(' ')
  if (seg.arc) return `A${[seg.arc.rx, seg.arc.ry, seg.arc.turn].map(num).join(' ')} ${seg.arc.large} ${seg.arc.sweep} ${to}`
  if (seg.c.length) return `${seg.c.length === 2 ? 'C' : 'Q'}${seg.c.flat().map(num).join(' ')} ${to}`
  return `L${to}`
}

/**
 * Join a list of lines. Each is { segs, closed, key }; only lines with the same `key` can become
 * one line, and a line with no key is never changed but still counts as something to stop on.
 * Returns null when nothing meets, else the paths: [{ d, from }] with `from` the first line's index.
 */
export function joinSubpaths(input, { near, turnBack }) {
  let subs = input.map((s, from) => ({ ...s, from, was: s }))
  // A corner another line belongs outside of is opened first, so the two outer lines can meet.
  for (let guard = 0; guard < 24; guard += 1) {
    let cut = null
    for (const spot of clustersOf(subs, near)) {
      const { gap, pair } = widestGap([...spot.ends, ...spot.past])
      if (gap < STRAIGHT || pair[0].sub === pair[1].sub && pair[0].at === pair[1].at && pair[0].at != null) continue
      cut = pair.find((r) => r.at != null && r.sub.key)
      if (cut) break
    }
    if (!cut) break
    const { sub, at } = cut
    const [head, tail] = [sub.segs.slice(0, at), sub.segs.slice(at)]
    const parts = sub.closed ? [[...tail, ...head]] : [head, tail]
    subs = subs.flatMap((s) => (s === sub ? parts.map((segs) => ({ key: sub.key, from: sub.from, segs, closed: false })) : [s]))
  }

  const spots = clustersOf(subs, near)
  if (!spots.length) return null
  const mates = new Map() // `${line} ${end}` -> { sub, end } it carries on into
  const stops = new Set()
  const id = (r) => `${subs.indexOf(r.sub)} ${r.end}`
  for (const spot of spots) {
    const { gap, pair } = widestGap([...spot.ends, ...spot.past])
    let [a, b] = spot.ends.length === 2 && !spot.past.length ? spot.ends : gap >= STRAIGHT ? pair : []
    if (a && (a.end == null || b.end == null || a.sub.key !== b.sub.key)) a = b = null
    if (a) { mates.set(id(a), b); mates.set(id(b), a) }
    for (const r of spot.ends) {
      // The numbers agree exactly afterwards, so no sliver is left between the two.
      const segs = r.sub.segs
      if (r.end) segs[segs.length - 1] = { ...segs[segs.length - 1], b: spot.p, at: undefined, pts: undefined }
      else segs[0] = { ...segs[0], a: spot.p, at: undefined, pts: undefined }
      if (r !== a && r !== b) stops.add(id(r))
    }
  }
  if (!mates.size && !turnBack && subs.length === input.length) return null

  const done = new Set()
  const out = []
  const walk = (sub, end, closed) => {
    // From `end` of `sub`, through every line it carries on into.
    const segs = []
    let at = { sub, end }
    const firstStop = stops.has(id(at))
    for (;;) {
      done.add(at.sub)
      segs.push(...(at.end ? at.sub.segs.map(reversed).reverse() : at.sub.segs))
      const far = { sub: at.sub, end: at.end ? 0 : 1 }
      const next = mates.get(id(far))
      if (!next || done.has(next.sub)) { at = far; break }
      at = next
    }
    const back = (dir, p) => `${num(p[0] + Math.cos(dir) * TURN)} ${num(p[1] + Math.sin(dir) * TURN)}`
    const start = segs[0].a
    let d = turnBack && firstStop ? `M${back(heading(segs), start)}L${start.map(num).join(' ')}` : `M${start.map(num).join(' ')}`
    d += segs.map(text).join('')
    if (closed) d += 'Z'
    else if (turnBack && stops.has(id(at))) d += `L${back(heading([reversed(segs[segs.length - 1])]), segs[segs.length - 1].b)}`
    out.push({ d, from: sub.from })
  }
  for (const sub of subs) {
    if (done.has(sub)) continue
    if (sub.closed || !sub.key) { out.push({ d: `M${sub.segs[0].a.map(num).join(' ')}${sub.segs.map(text).join('')}${sub.closed && !sub.loop ? 'Z' : ''}`, from: sub.from }); done.add(sub); continue }
    const free = [0, 1].find((e) => !mates.has(id({ sub, end: e })))
    if (free != null) walk(sub, free, false)
  }
  for (const sub of subs) if (!done.has(sub)) walk(sub, 0, true)
  return out
}

/**
 * The sharp corners of path data: where each is, the way its point faces, and how far the point
 * reaches as a multiple of half the stroke, with the shorter of its two lines as `arm`. Corners past
 * `limit` are cut off, so they are left out.
 */
export function sharpCorners(d, limit) {
  const out = []
  for (const sub of parseLines(d) || []) {
    const n = sub.segs.length
    for (let i = sub.closed ? 0 : 1; i < n; i += 1) {
      const [before, after] = [sub.segs[(i - 1 + n) % n], sub.segs[i]]
      const into = heading([reversed(before)])
      const away = heading([after])
      const half = Math.abs(Math.atan2(Math.sin(into - away), Math.cos(into - away))) / 2
      const reach = 1 / Math.sin(half)
      if (reach > limit || reach < 1.01) continue
      const x = -(Math.cos(into) + Math.cos(away))
      const y = -(Math.sin(into) + Math.sin(away))
      out.push({ at: after.a, face: [x / Math.hypot(x, y), y / Math.hypot(x, y)], reach, arm: Math.min(dist(before.a, before.b), dist(after.a, after.b)) })
    }
  }
  return out
}

const LOOKS = ['fill', 'stroke', 'stroke-width', 'stroke-opacity', 'opacity']

// Shapes that are never rewritten, as path data, so lines that stop on them are known.
function shapeData(el, tag) {
  const n = (a) => parseFloat(el.getAttribute(a)) || 0
  if (tag === 'path') return el.getAttribute('d')
  if (tag === 'line') return `M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}`
  if (tag === 'polyline' || tag === 'polygon') return `M${el.getAttribute('points') || ''}${tag === 'polygon' ? 'Z' : ''}`
  if (tag === 'circle' || tag === 'ellipse') {
    const rx = n(tag === 'circle' ? 'r' : 'rx')
    const ry = n(tag === 'circle' ? 'r' : 'ry')
    return `M${n('cx') - rx} ${n('cy')}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`
  }
  const w = n('width')
  const h = n('height')
  const rx = Math.min(n('rx') || n('ry'), w / 2)
  const ry = Math.min(n('ry') || n('rx'), h / 2)
  if (!rx) return `M${n('x')} ${n('y')}h${w}v${h}h${-w}Z`
  const turn = (x, y) => `a${rx} ${ry} 0 0 1 ${x} ${y}`
  return `M${n('x') + rx} ${n('y')}h${w - 2 * rx}${turn(rx, ry)}v${h - 2 * ry}${turn(-rx, ry)}h${2 * rx - w}${turn(-rx, -ry)}v${2 * ry - h}${turn(rx, -ry)}Z`
}

/**
 * Rewrite the lines of `svg` that meet. `rows` are its stroked shapes as [{ el, w0 }], `look(el, name)`
 * gives the value an element ends up with, `dot(w0)` the length up to which a line is a dot.
 * Returns the elements that were emptied and removed.
 */
export function joinLines(svg, rows, { box, look, dot, turnBack = true }) {
  const near = box * NEAR
  const list = []
  for (const { el, w0 } of rows) {
    const tag = String(el.localName).toLowerCase()
    let moved = false
    for (let n = el; n && n !== svg && n.nodeType === 1; n = n.parentNode) if (n.getAttribute('transform')) moved = true
    if (moved) continue
    const subs = parseLines(shapeData(el, tag))
    if (!subs) continue
    const own = tag === 'path' && look(el, 'fill') === 'none' && !look(el, 'stroke-dasharray') && !el.getAttribute('pathLength')
    const key = own ? LOOKS.map((n) => look(el, n)).join('|') : ''
    const see = ['stroke-opacity', 'opacity'].some((n) => Number(look(el, n) ?? 1) < 1)
    // A move with nothing after it draws nothing, and must not become a dot.
    for (const s of subs) if (s.draws) list.push({ el, sub: s, key, see, dot: !s.segs.length || (!s.closed && lengthOf(s) <= dot(w0)) })
  }
  // Some packs draw a line twice, one copy on the other. A copy has no ends of its own to meet, so
  // only one is kept. See-through copies build up a darker line, so those stay.
  const lines = []
  let doubled = false
  for (const l of list) {
    if (l.dot) continue
    if (l.key && !l.see && lines.some((m) => m.key === l.key && sameLine(m.sub, l.sub, near))) doubled = true
    else lines.push(l)
  }
  const paths = joinSubpaths(lines.map(({ sub, key }) => {
    const loop = !sub.closed && isLoop(sub, near)
    return { segs: [...sub.segs], closed: sub.closed || loop, loop, key }
  }), { near, turnBack })
  if (!paths && !doubled) return []
  const drawn = paths ?? lines.map((l, from) => ({ d: `M${l.sub.segs[0].a.map(num).join(' ')}${l.sub.segs.map(text).join('')}${l.sub.closed ? 'Z' : ''}`, from }))
  const removed = []
  for (const el of new Set(list.filter((l) => l.key && !l.dot).map((l) => l.el))) {
    const dots = list.filter((l) => l.dot && l.el === el).map(({ sub }) => `M${sub.start.map(num).join(' ')}${sub.segs.map(text).join('') || 'h0'}${sub.closed ? 'Z' : ''}`)
    const d = [...drawn.filter((p) => lines[p.from].el === el).map((p) => p.d), ...dots].join('')
    if (d) el.setAttribute('d', d)
    else { el.remove(); removed.push(el) }
  }
  return removed
}
