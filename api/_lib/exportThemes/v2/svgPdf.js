// A flat SVG drawn as a one-page vector PDF, with no library and no font: the logo pack's SVGs are outlined paths, so each becomes
// PDF path operators. svgToPdf(svg) returns a Buffer, or null when the SVG holds anything it would draw differently from a browser
// (text, pictures, gradients, filters, clips, masks, dashes, group opacity, CSS): a logo it cannot draw faithfully gets no PDF
// rather than a wrong one.
import { deflateSync } from 'node:zlib'

const NAMED = { black: '#000000', white: '#ffffff', red: '#ff0000', none: 'none', transparent: 'none' }
const num = (v) => { const n = Math.round(v * 1000) / 1000; return Object.is(n, -0) ? '0' : String(n) }

// ---- the tree ----------------------------------------------------------------------------------------------------------------
function parse(svg) {
  const root = { name: '#root', attrs: {}, kids: [] }, stack = [root]
  const src = svg.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->/g, '')
  const re = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g
  let last = 0, m, seen = 0
  while ((m = re.exec(src))) {
    if (/\S/.test(src.slice(last, m.index).replace(/<[^>]*$/, ''))) { if (stack.at(-1).name !== 'title' && stack.at(-1).name !== 'desc') throw new Error('text content') }
    last = re.lastIndex
    seen += 1
    if (m[1]) { stack.pop(); continue }
    const attrs = {}
    for (const a of m[3].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = a[2] ?? a[3]
    const node = { name: m[2], attrs, kids: [] }
    stack.at(-1).kids.push(node)
    if (!m[4]) stack.push(node)
  }
  if (seen !== (src.match(/<\/?[A-Za-z]/g) || []).length) throw new Error('markup')
  const top = root.kids.find((k) => k.name === 'svg')
  if (!top) throw new Error('no svg')
  return top
}

// ---- matrices (a b c d e f) ---------------------------------------------------------------------------------------------------
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]
function transformOf(t) {
  let m = [1, 0, 0, 1, 0, 0]
  for (const [, fn, args] of String(t || '').matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const a = args.trim().split(/[\s,]+/).filter(Boolean).map(Number)
    if (a.some((v) => !Number.isFinite(v))) throw new Error('transform')
    let n
    if (fn === 'translate') n = [1, 0, 0, 1, a[0], a[1] || 0]
    else if (fn === 'scale') n = [a[0], 0, 0, a[1] ?? a[0], 0, 0]
    else if (fn === 'rotate') { const r = (a[0] * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), r0 = [c, s, -s, c, 0, 0]; n = a.length === 3 ? mul(mul([1, 0, 0, 1, a[1], a[2]], r0), [1, 0, 0, 1, -a[1], -a[2]]) : r0 }
    else if (fn === 'matrix' && a.length === 6) n = a
    else if (fn === 'skewX') n = [1, 0, Math.tan((a[0] * Math.PI) / 180), 1, 0, 0]
    else if (fn === 'skewY') n = [1, Math.tan((a[0] * Math.PI) / 180), 0, 1, 0, 0]
    else throw new Error('transform')
    m = mul(m, n)
  }
  return m
}

// ---- paths -------------------------------------------------------------------------------------------------------------------
// Arc to cubic curves (SVG implementation notes, F.6).
function arcToCubics(x1, y1, rx, ry, phiDeg, fa, fs, x2, y2) {
  if (rx === 0 || ry === 0) return [['L', x2, y2]]
  rx = Math.abs(rx); ry = Math.abs(ry)
  const phi = (phiDeg * Math.PI) / 180, c = Math.cos(phi), s = Math.sin(phi)
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, x1p = c * dx + s * dy, y1p = -s * dx + c * dy
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam) }
  const sign = fa === fs ? -1 : 1
  const num2 = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p, den = rx * rx * y1p * y1p + ry * ry * x1p * x1p
  const co = sign * Math.sqrt(Math.max(0, num2 / den)), cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx
  const cx = c * cxp - s * cyp + (x1 + x2) / 2, cy = s * cxp + c * cyp + (y1 + y2) / 2
  const ang = (ux, uy, vx, vy) => { const d = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return d }
  const th1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
  let dth = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
  if (!fs && dth > 0) dth -= 2 * Math.PI
  else if (fs && dth < 0) dth += 2 * Math.PI
  const n = Math.max(1, Math.ceil(Math.abs(dth) / (Math.PI / 2) - 1e-9)), step = dth / n, k = (4 / 3) * Math.tan(step / 4), out = []
  for (let i = 0; i < n; i++) {
    const a = th1 + i * step, b = a + step
    const p = (t, dr) => [cx + rx * Math.cos(t) * c - ry * Math.sin(t) * s + dr * 0, cy + rx * Math.cos(t) * s + ry * Math.sin(t) * c]
    const d1 = (t) => [-rx * Math.sin(t) * c - ry * Math.cos(t) * s, -rx * Math.sin(t) * s + ry * Math.cos(t) * c]
    const [sx, sy] = p(a), [ex, ey] = p(b), [ax, ay] = d1(a), [bx, by] = d1(b)
    out.push(['C', sx + k * ax, sy + k * ay, ex - k * bx, ey - k * by, i === n - 1 ? x2 : ex, i === n - 1 ? y2 : ey])
  }
  return out
}

function pathOps(d) {
  const toks = String(d).match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)
  if (!toks || toks.join('').length < String(d).replace(/[\s,]/g, '').length) throw new Error('path data')
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, prev = ''
  const out = []
  const n = () => { const v = Number(toks[i++]); if (!Number.isFinite(v)) throw new Error('path data'); return v }
  while (i < toks.length) {
    if (/[A-Za-z]/.test(toks[i])) cmd = toks[i++]
    else if (!cmd) throw new Error('path data')
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0
    if (C === 'Z') { out.push('h'); x = sx; y = sy; prev = 'Z'; continue }
    if (C === 'M') { x = n() + ox; y = n() + oy; sx = x; sy = y; out.push(`${num(x)} ${num(y)} m`); cmd = rel ? 'l' : 'L'; prev = 'M'; continue }
    if (C === 'L') { x = n() + ox; y = n() + oy; out.push(`${num(x)} ${num(y)} l`) }
    else if (C === 'H') { x = n() + ox; out.push(`${num(x)} ${num(y)} l`) }
    else if (C === 'V') { y = n() + oy; out.push(`${num(x)} ${num(y)} l`) }
    else if (C === 'C') { const a = n() + ox, b = n() + oy, c = n() + ox, d2 = n() + oy; x = n() + ox; y = n() + oy; out.push(`${num(a)} ${num(b)} ${num(c)} ${num(d2)} ${num(x)} ${num(y)} c`); px = c; py = d2 }
    else if (C === 'S') { const a = prev === 'C' || prev === 'S' ? 2 * x - px : x, b = prev === 'C' || prev === 'S' ? 2 * y - py : y, c = n() + ox, d2 = n() + oy; x = n() + ox; y = n() + oy; out.push(`${num(a)} ${num(b)} ${num(c)} ${num(d2)} ${num(x)} ${num(y)} c`); px = c; py = d2 }
    else if (C === 'Q' || C === 'T') {
      let qx, qy
      if (C === 'Q') { qx = n() + ox; qy = n() + oy } else { qx = prev === 'Q' || prev === 'T' ? 2 * x - px : x; qy = prev === 'Q' || prev === 'T' ? 2 * y - py : y }
      const ex = n() + ox, ey = n() + oy
      out.push(`${num(x + (2 / 3) * (qx - x))} ${num(y + (2 / 3) * (qy - y))} ${num(ex + (2 / 3) * (qx - ex))} ${num(ey + (2 / 3) * (qy - ey))} ${num(ex)} ${num(ey)} c`)
      x = ex; y = ey; px = qx; py = qy
    } else if (C === 'A') {
      const rx = n(), ry = n(), rot = n(), fa = n(), fs = n(), ex = n() + ox, ey = n() + oy
      for (const seg of arcToCubics(x, y, rx, ry, rot, fa ? 1 : 0, fs ? 1 : 0, ex, ey)) out.push(seg[0] === 'L' ? `${num(seg[1])} ${num(seg[2])} l` : `${seg.slice(1).map(num).join(' ')} c`)
      x = ex; y = ey
    } else throw new Error('path data')
    prev = C
  }
  return out
}

// ---- painting ----------------------------------------------------------------------------------------------------------------
function colour(v, current) {
  let c = String(v ?? '').trim().toLowerCase()
  if (c === 'currentcolor') c = current
  c = NAMED[c] || c
  if (c === 'none') return null
  let m = /^#([0-9a-f]{3})$/.exec(c)
  if (m) c = `#${[...m[1]].map((h) => h + h).join('')}`
  m = /^#([0-9a-f]{6})$/.exec(c)
  if (m) return [0, 2, 4].map((i) => num(parseInt(m[1].slice(i, i + 2), 16) / 255)).join(' ')
  m = /^rgb\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)\s*\)$/.exec(c)
  if (m) return [1, 2, 3].map((i) => num(Math.min(255, Number(m[i])) / 255)).join(' ')
  throw new Error('colour')
}

const BAD = new Set(['text', 'tspan', 'image', 'use', 'defs', 'lineargradient', 'radialgradient', 'pattern', 'clippath', 'mask', 'filter', 'style', 'script', 'foreignobject', 'symbol', 'marker', 'switch'])
const BAD_ATTR = ['style', 'clip-path', 'mask', 'filter', 'stroke-dasharray', 'marker-start', 'marker-mid', 'marker-end', 'class']
const INHERIT = ['fill', 'stroke', 'stroke-width', 'fill-rule', 'fill-opacity', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'color']

function shapeOps(node) {
  const a = node.attrs, f = (k, d = 0) => { const v = a[k] === undefined ? d : parseFloat(a[k]); if (!Number.isFinite(v)) throw new Error('number'); return v }
  switch (node.name) {
    case 'path': return pathOps(a.d || '')
    case 'rect': {
      const x = f('x'), y = f('y'), w = f('width'), h = f('height')
      let rx = a.rx !== undefined ? f('rx') : a.ry !== undefined ? f('ry') : 0, ry = a.ry !== undefined ? f('ry') : rx
      rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2)
      if (!(rx > 0 && ry > 0)) return [`${num(x)} ${num(y)} ${num(w)} ${num(h)} re`]
      return pathOps(`M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`)
    }
    case 'circle': case 'ellipse': {
      const cx = f('cx'), cy = f('cy'), rx = node.name === 'circle' ? f('r') : f('rx'), ry = node.name === 'circle' ? rx : f('ry')
      return pathOps(`M${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}Z`)
    }
    case 'line': return pathOps(`M${f('x1')} ${f('y1')}L${f('x2')} ${f('y2')}`)
    case 'polygon': case 'polyline': {
      const pts = String(a.points || '').trim().split(/[\s,]+/).map(Number)
      if (pts.length < 4 || pts.length % 2 || pts.some((v) => !Number.isFinite(v))) throw new Error('points')
      return pathOps(`M${pts[0]} ${pts[1]}${pts.slice(2).map((v, i) => (i % 2 ? ` ${v}` : `L${v}`)).join('')}${node.name === 'polygon' ? 'Z' : ''}`)
    }
    default: throw new Error(`element ${node.name}`)
  }
}

function box(node) {
  const a = node.attrs, vb = a.viewBox ? a.viewBox.trim().split(/[\s,]+/).map(Number) : null
  const w = parseFloat(a.width), h = parseFloat(a.height)
  if (vb && (vb.length !== 4 || vb.some((v) => !Number.isFinite(v)) || vb[2] <= 0 || vb[3] <= 0)) throw new Error('viewBox')
  return { vb, w: w > 0 ? w : vb?.[2], h: h > 0 ? h : vb?.[3] }
}

// viewBox into a w by h viewport at (x, y): the 'meet' fit, centred or aligned as preserveAspectRatio says
function viewMatrix(vb, x, y, w, h, par) {
  if (!vb) return [1, 0, 0, 1, x, y]
  const [vx, vy, vw, vh] = vb, none = /^none/.test(par || '')
  const sx = w / vw, sy = h / vh, s = none ? null : Math.min(sx, sy)
  const ax = /xMin/.test(par || '') ? 0 : /xMax/.test(par || '') ? 1 : 0.5, ay = /YMin/.test(par || '') ? 0 : /YMax/.test(par || '') ? 1 : 0.5
  const kx = none ? sx : s, ky = none ? sy : s
  return [kx, 0, 0, ky, x - vx * kx + (w - vw * kx) * ax, y - vy * ky + (h - vh * ky) * ay]
}

/** The SVG as a one-page PDF (Buffer), or null where it holds anything this does not draw as a browser would. */
export function svgToPdf(svg, title = 'Logo') {
  try {
    const root = parse(svg), b = box(root)
    if (!(b.w > 0 && b.h > 0)) return null
    const ops = [], gstates = []
    const walk = (node, inh, first) => {
      if (BAD.has(node.name.toLowerCase())) throw new Error(`element ${node.name}`)
      for (const k of BAD_ATTR) if (node.attrs[k] !== undefined) throw new Error(`attr ${k}`)
      if (node.attrs.display === 'none' || node.attrs.visibility === 'hidden') return
      const own = { ...inh }
      for (const k of INHERIT) if (node.attrs[k] !== undefined) own[k] = node.attrs[k]
      const op = node.attrs.opacity !== undefined ? parseFloat(node.attrs.opacity) : 1
      if (op < 1 && !['path', 'rect', 'circle', 'ellipse', 'line', 'polygon', 'polyline'].includes(node.name)) throw new Error('group opacity')
      if (node.name === 'title' || node.name === 'desc') return
      if (node.name === 'svg' || node.name === 'g') {
        ops.push('q')
        if (node.name === 'g' && node.attrs.transform) ops.push(`${transformOf(node.attrs.transform).map(num).join(' ')} cm`)
        if (node.name === 'svg' && !first) {
          const nb = box(node), x = parseFloat(node.attrs.x || '0'), y = parseFloat(node.attrs.y || '0'), w = nb.w, h = nb.h
          if (!(w > 0 && h > 0)) throw new Error('nested svg size')
          ops.push(`${num(x)} ${num(y)} ${num(w)} ${num(h)} re W n`, `${viewMatrix(nb.vb, x, y, w, h, node.attrs.preserveAspectRatio).map(num).join(' ')} cm`)
        }
        for (const k of node.kids) walk(k, own, false)
        ops.push('Q')
        return
      }
      const fill = colour(own.fill ?? '#000000', own.color || '#000000'), stroke = colour(own.stroke ?? 'none', own.color || '#000000')
      if (!fill && !stroke) return
      const fo = (parseFloat(own['fill-opacity'] ?? 1) || 0) * op, so = (parseFloat(own['stroke-opacity'] ?? 1) || 0) * op
      ops.push('q')
      if (node.attrs.transform) ops.push(`${transformOf(node.attrs.transform).map(num).join(' ')} cm`)
      if ((fill && fo < 1) || (stroke && so < 1)) { gstates.push([fill ? fo : 1, stroke ? so : 1]); ops.push(`/G${gstates.length} gs`) }
      if (fill) ops.push(`${fill} rg`)
      if (stroke) {
        ops.push(`${stroke} RG`, `${num(parseFloat(own['stroke-width'] ?? 1))} w`)
        const cap = { butt: 0, round: 1, square: 2 }[own['stroke-linecap'] || 'butt'], join = { miter: 0, round: 1, bevel: 2 }[own['stroke-linejoin'] || 'miter']
        if (cap === undefined || join === undefined) throw new Error('stroke')
        ops.push(`${cap} J`, `${join} j`, `${num(parseFloat(own['stroke-miterlimit'] ?? 4))} M`)
      }
      ops.push(...shapeOps(node))
      const evenodd = own['fill-rule'] === 'evenodd'
      ops.push(fill && stroke ? (evenodd ? 'B*' : 'B') : fill ? (evenodd ? 'f*' : 'f') : 'S', 'Q')
    }
    // the page: y runs down in SVG and up in PDF
    ops.push('q', `1 0 0 -1 0 ${num(b.h)} cm`, `${viewMatrix(b.vb, 0, 0, b.w, b.h, root.attrs.preserveAspectRatio).map(num).join(' ')} cm`)
    const inh = {}
    for (const k of INHERIT) if (root.attrs[k] !== undefined) inh[k] = root.attrs[k]
    for (const k of root.kids) walk(k, inh, false)
    ops.push('Q')
    return writePdf(ops.join('\n'), b.w, b.h, gstates, title)
  } catch { return null }
}

function writePdf(content, w, h, gstates, title) {
  const objs = []
  const add = (body) => { objs.push(body); return objs.length }
  const stream = deflateSync(Buffer.from(content, 'latin1'))
  const gs = gstates.map(([ca, CA], i) => `/G${i + 1} << /Type /ExtGState /ca ${num(ca)} /CA ${num(CA)} >>`).join(' ')
  const catalog = add('<< /Type /Catalog /Pages 2 0 R >>')
  add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(w)} ${num(h)}] /Contents 4 0 R /Resources << /ProcSet [/PDF]${gs ? ` /ExtGState << ${gs} >>` : ''} >> >>`)
  add(Buffer.concat([Buffer.from(`<< /Filter /FlateDecode /Length ${stream.length} >>\nstream\n`), stream, Buffer.from('\nendstream')]))
  const safe = String(title).replace(/[^\x20-\x7e]/g, '').replace(/[()\\]/g, '')
  add(`<< /Title (${safe}) /Producer (UI L4B) >>`)
  const parts = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')], offs = []
  let at = parts[0].length
  objs.forEach((body, i) => {
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), Buffer.isBuffer(body) ? body : Buffer.from(body), Buffer.from('\nendobj\n')])
    offs.push(at); parts.push(b); at += b.length
  })
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info 5 0 R >>\nstartxref\n${at}\n%%EOF\n`
  parts.push(Buffer.from(xref))
  return Buffer.concat(parts)
}
