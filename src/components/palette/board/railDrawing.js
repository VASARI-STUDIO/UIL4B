// The shirt rail's drawing. Layers are baked pictures; a colour change is flat
// fills under finished shading, so it costs one pass per shirt.
import { hexToHct } from '../../../utils/colors'

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const dpr = () => Math.min(window.devicePixelRatio || 1, 3)
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c }
const pics = {}
const pic = (name) => (pics[name] ||= new Promise((ok, no) => {
  const img = new Image()
  img.onload = () => ok(img)
  img.onerror = () => { delete pics[name]; no(new Error(name)) }
  img.src = `${import.meta.env.BASE_URL}palette-rail/${name}.webp`
}))
export const loadRail = (theme) => Promise.all([`room-${theme}`, 'door-gloss', 'shirts'].map(pic)).then(([room, gloss, shirts]) => ({ room, gloss, shirts }))

// S, D, pad: the shirt the atlas was made from. room, gloss: crops as shares of the hall photo.
const BK = { S: 126, D: 3, pad: 6, room: { x: 189 / 1248, w: 959 / 1248 }, gloss: { x: 386 / 624, y: 12 / 416, w: 160 / 624, h: 308 / 416 } }
const CW = (BK.S + BK.pad * 2) * BK.D
const CH = (Math.ceil(BK.S * 1.25) + BK.pad * 2) * BK.D

function geometry({ w, h }, n, page) {
  const U = page || Math.max(w, Math.ceil(h / 0.8))
  const F = Math.round(U * 0.765) // where the wall ends and the door begins
  const S = Math.round(U * (0.25 + 0.36 / n))
  const half = S * 0.439
  const c1 = F - half + 2
  const c0 = Math.max(U * 0.07, c1 - (n - 1) * half * 1.96)
  const pitch = (c1 - c0) / Math.max(1, n - 1)
  return { U, n, F, S, pitch, at: Array.from({ length: n }, (_, i) => Math.round(c0 + i * pitch)), H: Math.ceil(U * 0.8), rail: 7, top: 8, pad: 12, left: page ? 0 : Math.round((w - U) / 2), y0: Math.round(clamp((96 - h) * 0.4, 0, 20)) }
}

function shadowOf(mask, pitch, D) {
  const shade = canvas(mask.width, mask.height)
  const g = shade.getContext('2d')
  const far = mask.width * 3
  const reach = clamp(pitch * 0.11, 2, 6)
  for (const [dx, dy, blur, a] of [[reach, 4, reach * 1.4, 0.36], [1.2, 1, 3, 0.36]]) {
    g.shadowColor = `rgba(44,28,26,${a})`
    g.shadowBlur = blur * D
    g.shadowOffsetX = far + dx * D
    g.shadowOffsetY = dy * D
    g.drawImage(mask, -far, 0)
  }
  return shade
}

const HOOK = 'M20 60V36C20 27 33 27 33 15A13 13 0 0 0 7 15'
const SHINE = 'M19 60V36C19 27 32 27 32 15A12 12 0 0 0 8 14'
function hooks(c, { U, F, S, at, rail, top }, theme, D) {
  c.width = Math.round(U * D)
  c.height = 60 * D
  c.style.width = `${U}px`
  c.style.height = '60px'
  const x = c.getContext('2d')
  const end = F - 7
  const th = 3.5
  x.scale(D, D)
  x.save()
  x.shadowColor = 'rgba(44,28,26,.45)'
  x.shadowBlur = 3 * D
  x.shadowOffsetX = 3 * D
  x.shadowOffsetY = 3.5 * D
  x.fillStyle = theme === 'dark' ? '#E9E4DC' : '#2A2422'
  x.fillRect(-9, rail, end + 9, th)
  x.beginPath()
  x.arc(end, rail + th / 2, 2.9, 0, 7)
  x.fill()
  x.restore()
  x.fillStyle = 'rgba(255,255,255,.35)'
  x.fillRect(-9, rail + 0.6, end + 9, 0.8)
  const k = (top + S * 0.109 + 4 - (rail - 3)) / 58
  for (const cx of at) {
    x.save()
    x.translate(cx - 20 * k, rail - 3 - 2 * k)
    x.scale(k, k)
    x.lineCap = 'round'
    x.lineWidth = 4.6
    x.strokeStyle = '#6F7377'
    x.stroke(new Path2D(HOOK))
    x.lineWidth = 1.5
    x.strokeStyle = '#D9DCDE'
    x.stroke(new Path2D(SHINE))
    x.restore()
  }
}

export function makeRail(host, size, n, theme, photo, page) {
  const D = dpr()
  const G = geometry(size, n, page)
  const world = document.createElement('span')
  world.className = 'pal-rail-world'
  Object.assign(world.style, { left: `${G.left}px`, top: `${-G.y0}px`, width: `${G.U}px`, height: `${G.H}px` })
  const door = document.createElement('span')
  Object.assign(door.style, { left: `${G.F - 6}px`, top: '0', width: `${G.U - G.F + 6}px`, height: `${G.H}px` })
  const layer = () => {
    const c = canvas(G.U * D, G.H * D)
    Object.assign(c.style, { left: '0', top: '0', width: `${G.U}px`, height: `${G.H}px` })
    return c
  }
  const room = layer()
  const gloss = layer()
  const PW = G.U * 1.6
  const x0 = 0.6322 * PW - G.F
  const R = BK.room
  const L = BK.gloss
  room.getContext('2d').drawImage(photo.room, (PW * R.x - x0) * D, 0, PW * R.w * D, (PW / 2) * D)
  gloss.getContext('2d').drawImage(photo.gloss, (PW * L.x - x0) * D, (PW / 1.5) * L.y * D, PW * L.w * D, (PW / 1.5) * L.h * D)
  const top = canvas(1, 1)
  Object.assign(top.style, { left: '0', top: '0' })
  hooks(top, G, theme, D)
  const k = (G.S * D) / (BK.S * BK.D)
  const w = (G.S + G.pad * 2) * D
  const h = (Math.ceil(G.S * 1.25) + G.pad * 2) * D
  const kit = [0, 1, 2].map((hang) => {
    const [folds, sheen, trim] = [0, 1, 2].map((row) => {
      const c = canvas(w, h)
      const g = c.getContext('2d')
      g.imageSmoothingQuality = 'high'
      g.drawImage(photo.shirts, hang * CW, row * CH, CW, CH, c.width / 2 - (CW * k) / 2, G.pad * D - BK.pad * BK.D * k, CW * k, CH * k)
      return c
    })
    return { folds, sheen, trim, shade: shadowOf(folds, G.pitch, D) }
  })
  const shirts = G.at.map((cx, i) => {
    const c = canvas(w, h)
    Object.assign(c.style, { left: `${cx - w / D / 2}px`, top: `${G.top - G.pad}px`, width: `${w / D}px`, height: `${h / D}px`, zIndex: String(G.n - i) })
    return { c, k: kit[i % 3] }
  })
  world.append(door, room, gloss, top, ...shirts.map((s) => s.c))
  host.replaceChildren(world)
  return { door, gloss, shirts, painted: [] }
}

const lum = (hex) => hexToHct(hex)[2]
const chroma = (hex) => hexToHct(hex)[1]
const most = (list, f) => list.reduce((b, v) => (b === null || f(v) > f(b) ? v : b), null)
// The door wears a second colour of the palette, chosen the way the campaign chooses it.
function doorColour(list) {
  const day = lum(list[0]) >= 45 ? list[0] : most(list, lum)
  const others = list.filter((h) => h !== day)
  const deep = most(others.filter((h) => lum(h) < 55), chroma) || most(others, (h) => -lum(h)) || list[0]
  return most(others.filter((h) => h !== deep), chroma) || deep
}
const darkness = (hex) => clamp((45 - lum(hex)) / 18)

export function drawRail({ door, gloss, shirts, painted }, list) {
  shirts.forEach(({ c, k }, i) => {
    const hex = list[i]
    if (painted[i] === hex) return
    painted[i] = hex
    const x = c.getContext('2d')
    const dark = darkness(hex)
    x.globalCompositeOperation = 'source-over'
    x.globalAlpha = 1
    x.fillStyle = hex
    x.fillRect(0, 0, c.width, c.height)
    if (dark < 1) { x.globalCompositeOperation = 'multiply'; x.globalAlpha = 1 - dark; x.drawImage(k.folds, 0, 0); x.globalCompositeOperation = 'source-over' }
    if (dark > 0) { x.globalCompositeOperation = 'screen'; x.globalAlpha = dark; x.drawImage(k.sheen, 0, 0); x.globalCompositeOperation = 'source-over' }
    x.globalAlpha = 1
    x.drawImage(k.trim, 0, 0)
    x.globalCompositeOperation = 'destination-in'
    x.drawImage(k.folds, 0, 0)
    x.globalCompositeOperation = 'destination-over'
    x.drawImage(k.shade, 0, 0)
  })
  const wear = doorColour(list)
  door.style.background = wear
  gloss.style.opacity = String(darkness(wear))
}
