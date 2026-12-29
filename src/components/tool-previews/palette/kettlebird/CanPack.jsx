// Twelve Kettlebird cans in their open tray: the same photographed cans as the rest of the site, repainted in the palette's
// colours and stood in rows between the tray's back and its front wall (scripts/previews/pack-tray.py made both).
import { useEffect, useRef, useState } from 'react'
import { CANS, canInk, paintCan } from './canPaint.js'
import { picture, readLayers } from './canPictures.js'

const SIZE = { width: 1200, height: 728 }
// Where each row stands in the tray's picture, from the back: the first can's middle, the gap to the next, the floor,
// the can's height, and how much light reaches it.
const ROWS = [
  { x: 306.4, step: 195.7, foot: 526.2, height: 519.5, light: 0.26 },
  { x: 295.8, step: 202.8, foot: 551.7, height: 538.3, light: 0.42 },
  { x: 284.4, step: 210.4, foot: 579.1, height: 558.4, light: 1 },
]
const SNUG = { x: 130, y: 14, width: 940, height: 604 }   // the tray without the floor round it, for a small picture
const PAINT_AT = 600                                       // px tall: each can is painted once and drawn four times or more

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
        ctx.filter = light < 1 ? `brightness(${light})` : 'none'
        for (let i = 0; i < 4; i++) {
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
      for (let i = 0; i < 4; i++) {
        const { fill } = flavours[i % flavours.length]
        ctx.fillStyle = fill
        ctx.strokeStyle = canInk(fill)
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.roundRect(284 + i * 210 - 98, 26, 196, 540, 22)
        ctx.fill()
        ctx.stroke()
      }
      ctx.fillStyle = '#c4a27e'
      ctx.fillRect(156, 490, 888, 118)
      setState('flat')
    })
    return () => { live = false }
  }, [near, kinds, width, snug])

  return <canvas ref={canvas} className="kb-pack" data-state={state} style={{ width, height }} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} />
}
