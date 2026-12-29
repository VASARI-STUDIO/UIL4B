// One Kettlebird can: a photograph, repainted on a canvas in the palette's colour (canPaint.js).
// It holds its own size from the first frame, so nothing moves when the picture arrives. If the pictures cannot
// load or be read, a flat drawn can stands in.
import { useEffect, useRef, useState } from 'react'
import { CANS, canInk, paintCan, readable } from './canPaint.js'

const BASE = '/previews/kettlebird'
const pictures = new Map()
const layers = new Map()

function picture(file) {
  if (!pictures.has(file)) {
    const img = new Image()
    img.src = `${BASE}/${file}.webp`
    const ready = img.decode().then(() => img)
    ready.catch(() => pictures.delete(file)) // a dropped connection is tried again next time
    pictures.set(file, ready)
  }
  return pictures.get(file)
}

/** The can's four layers at one height, as pixels. `flip` mirrors the metal and its light; the name is never mirrored. */
async function readLayers(can, h, flip) {
  const key = `${can}-${h}-${flip}`
  if (layers.has(key)) return layers.get(key)
  const [photo, map] = await Promise.all([picture(can), picture(`${can}-map`)])
  const { width, height } = CANS[can]
  const w = Math.round((h * width) / height)
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  const read = (img, part, mirror) => {
    ctx.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? w : 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(img, part * width, 0, width, height, 0, 0, w, h)
    return ctx.getImageData(0, 0, w, h).data
  }
  const set = { w, h, photo: read(photo, 0, flip), print: read(map, 0, flip), name: read(map, 1, false), soft: read(map, 2, flip) }
  if (!readable(set.photo, w, h)) throw new Error('The can picture cannot be read')
  layers.set(key, set)
  return set
}

/**
 * @param {object} props
 * @param {'wing'|'steam'} props.can
 * @param {string} props.fill #rrggbb
 * @param {number} props.height scene px
 * @param {boolean} [props.flip] mirror the metal
 * @param {boolean} [props.reflect] draw the faint reflection under it
 * @param {() => void} [props.onReady] called once it has something to show, the stand-in included
 */
export default function RealCan({ can, fill, height, flip = false, reflect = false, className = '', onReady }) {
  const canvas = useRef(null)
  const mirror = useRef(null)
  const [state, setState] = useState('loading')
  const told = useRef(onReady)
  useEffect(() => { told.current = onReady })
  const { width: W, height: H } = CANS[can]

  useEffect(() => {
    let live = true
    const h = Math.min(H, Math.max(H / 2, Math.round(height * Math.min(window.devicePixelRatio || 1, 3))))
    readLayers(can, h, flip).then((set) => {
      const cv = canvas.current
      if (!live || !cv) return
      cv.width = set.w
      cv.height = set.h
      cv.getContext('2d').putImageData(new ImageData(paintCan(can, fill, set), set.w, set.h), 0, 0)
      const under = mirror.current
      if (under) {
        under.width = set.w
        under.height = Math.round(set.h * 0.14)
        const ctx = under.getContext('2d')
        ctx.setTransform(1, 0, 0, -1, 0, set.h * 0.991) // the can's foot sits 0.9% up from the picture's edge
        ctx.drawImage(cv, 0, 0)
      }
      setState('ready')
      told.current?.()
    }).catch(() => {
      if (!live) return
      setState('flat')
      told.current?.()
    })
    return () => { live = false }
  }, [can, fill, height, flip, H])

  const width = Math.round((height * W) / H)
  return (
    <span className={`kb-real ${className}`} data-can={can} data-state={state} style={{ width, height }}>
      {state === 'flat' ? (
        <span className="kb-flat" style={{ background: fill, color: canInk(fill), fontSize: height * 0.18 }}><span>KETTLEBIRD</span></span>
      ) : (
        <>
          <canvas ref={canvas} aria-hidden="true" />
          {reflect && <canvas ref={mirror} className="kb-under" aria-hidden="true" />}
        </>
      )}
    </span>
  )
}
