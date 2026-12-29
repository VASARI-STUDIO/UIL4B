// Twelve Kettlebird cans in their open tray: the same photographed cans as the rest of the site, repainted in the palette's
// colours and stood between the tray's back and its front wall (scripts/previews/pack-tray.py made both). The back six
// stand on a low step, so all twelve can be counted and it still reads as one tray.
import { useEffect, useRef, useState } from 'react'
import { CANS, canInk, paintCan } from './canPaint.js'
import { picture, readLayers } from './canPictures.js'

const SIZE = { width: 1200, height: 643 }
// Where each row stands in the tray's picture, from the back: the first can's middle, the gap to the next, the floor,
// the can's height, and how much light reaches it.
const ROWS = [
  { x: 172, step: 164.6, foot: 441.7, height: 437, light: 0.9 },
  { x: 156.6, step: 170.8, foot: 576.9, height: 453.3, light: 1 },
]
const ACROSS = 6
const SNUG = { x: 40, y: 6, width: 1088, height: 606 }   // the tray without the floor round it, for a small picture
const PAINT_AT = 600                                       // px tall: each can is painted once and drawn four times

async function painted(can, fill) {
  const set = await readLayers(can, PAINT_AT)
  const cv = document.createElement('canvas')
  cv.width = set.w
  cv.height = set.h
  cv.getContext('2d').putImageData(new ImageData(paintCan(can, fill, set), set.w, set.h), 0, 0)
  // Half size first: a browser drops detail when it shrinks a picture a long way in one step.
  const half = document.createElement('canvas')
  half.width = set.w / 2
  half.height = set.h / 2
  const ctx = half.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(cv, 0, 0, half.width, half.height)
  return { full: cv, half }
}

/** @param {{can: string, fill: string}[]} props.cans the flavours, which take turns along each row
 *  @param {number} props.width scene px
 *  @param {boolean} [props.snug] a small picture: the tray fills it, and no floor shows
 *  @param {string} [props.label] says what it is; without one it is decoration */
export default function CanPack({ cans, width, snug = false, label }) {
  const canvas = useRef(null)
  const [near, setNear] = useState(snug || typeof IntersectionObserver === 'undefined')
  const [state, setState] = useState('loading')
  const part = snug ? SNUG : { x: 0, y: 0, ...SIZE }
  const height = Math.round((width * part.height) / part.width)
  const kinds = cans.map((c) => `${c.can}${c.fill}`).join()

  // The large one waits until the page has scrolled near it.
  useEffect(() => {
    if (near) return undefined
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true) }, { rootMargin: '900px' })
    watch.observe(canvas.current)
    return () => watch.disconnect()
  }, [near])

  useEffect(() => {
    if (!near) return undefined
    let live = true
    const flavours = kinds.split(',').map((k) => ({ can: k.slice(0, -7), fill: k.slice(-7) }))
    const cv = canvas.current
    const area = snug ? SNUG : { x: 0, y: 0, ...SIZE }
    const w = Math.min(SIZE.width, Math.round(width * Math.min((window.devicePixelRatio || 1) * 1.25, 3)))
    const k = w / area.width
    const start = () => {
      cv.width = w
      cv.height = Math.round(area.height * k)
      const ctx = cv.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.setTransform(k, 0, 0, k, -area.x * k, -area.y * k)
      return ctx
    }
    Promise.all([picture('tray-back'), picture('tray-front'), ...flavours.map((f) => painted(f.can, f.fill))]).then(([back, front, ...set]) => {
      if (!live) return
      const ctx = start()
      ctx.drawImage(back, 0, 0, SIZE.width, SIZE.height)
      ROWS.forEach(({ x, step, foot, height: tall, light }, row) => {
        if (row) {
          // The front row keeps the light off the foot of the row behind it.
          const top = foot - tall
          const shade = ctx.createLinearGradient(0, top - 74, 0, top + 22)
          shade.addColorStop(0, 'rgb(0 0 0 / 0)')
          shade.addColorStop(1, 'rgb(0 0 0 / .62)')
          ctx.filter = 'none'
          ctx.globalCompositeOperation = 'source-atop'
          ctx.fillStyle = shade
          ctx.fillRect(x - 70, 0, step * (ACROSS - 1) + 140, SIZE.height)
          ctx.globalCompositeOperation = 'source-over'
        }
        ctx.filter = light < 1 ? `brightness(${light})` : 'none'
        for (let i = 0; i < ACROSS; i++) {
          const at = (i + ROWS.length - 1 - row) % set.length
          const { width: cw, height: ch } = CANS[flavours[at].can]
          const wide = (tall * cw) / ch
          ctx.drawImage(tall * k < PAINT_AT / 2 ? set[at].half : set[at].full, x + i * step - wide / 2, foot - tall * 0.994, wide, tall)
        }
      })
      ctx.filter = 'none'
      ctx.drawImage(front, 0, 0, SIZE.width, SIZE.height)
      setState('ready')
    }).catch(() => {
      // No pictures: plain cans in a plain tray, so the space is never empty.
      if (!live) return
      const ctx = start()
      for (let n = 0; n < ACROSS * 2; n++) {
        const row = n < ACROSS ? 0 : 1
        const { x, step, foot } = ROWS[row]
        const { fill } = flavours[(n + 1 - row) % flavours.length]
        ctx.fillStyle = fill
        ctx.strokeStyle = canInk(fill)
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.roundRect(x + (n % ACROSS) * step - 76, foot - 446, 152, 440, 18)
        ctx.fill()
        ctx.stroke()
      }
      ctx.fillStyle = '#c4a27e'
      ctx.fillRect(48, 555, 1070, 48)
      setState('flat')
    })
    return () => { live = false }
  }, [near, kinds, width, snug])

  return <canvas ref={canvas} className="kb-pack" data-state={state} style={{ width, height }} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} />
}
