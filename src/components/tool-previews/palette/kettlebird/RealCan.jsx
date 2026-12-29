// One Kettlebird can: a photograph, repainted on a canvas in the palette's colour (canPaint.js).
// It holds its own size from the first frame, so nothing moves when the picture arrives. If the pictures cannot
// load or be read, a flat drawn can stands in.
import { useEffect, useRef, useState } from 'react'
import { CANS, canInk, paintCan, readable } from './canPaint.js'

const BASE = '/previews/kettlebird'
const pictures = new Map()
const layers = new Map()
const stalled = new Map() // how many times each picture never answered

function picture(file) {
  if (!pictures.has(file)) {
    const img = new Image()
    // A browser joins a new request to one still waiting on the same address, so a retry gets its own.
    const tries = stalled.get(file)
    img.src = `${BASE}/${file}.webp${tries ? `?try=${tries}` : ''}`
    const entry = { done: false }
    entry.ready = img.decode().then(() => { entry.done = true; return img })
    entry.ready.catch(() => { if (pictures.get(file) === entry) pictures.delete(file) }) // a dropped connection is tried again next time
    pictures.set(file, entry)
  }
  return pictures.get(file).ready
}

/** Forget a request that has not answered, so the next try starts a fresh one. */
function giveUpOn(file) {
  if (!pictures.has(file) || pictures.get(file).done) return
  pictures.delete(file)
  stalled.set(file, (stalled.get(file) || 0) + 1)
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

/** How long to wait for the pictures before a drawn can stands in. If they arrive later, the photograph takes over. */
const PATIENCE = 6000

/**
 * @param {object} props
 * @param {string} props.id names this can to `onReport`
 * @param {'wing'|'steam'} props.can
 * @param {string} props.fill #rrggbb
 * @param {number} props.height scene px
 * @param {boolean} [props.flip] mirror the metal
 * @param {boolean} [props.reflect] draw the faint reflection under it
 * @param {boolean} [props.drawn] show the drawn can even if this one has its photograph, so the set matches
 * @param {number} [props.attempt] a new number tries the pictures again
 * @param {(id: string, result: 'ready'|'failed'|'gone') => void} props.onReport
 */
export default function RealCan({ id, can, fill, height, flip = false, reflect = false, drawn = false, attempt = 0, onReport }) {
  const canvas = useRef(null)
  const mirror = useRef(null)
  const [state, setState] = useState('loading')
  const { width: W, height: H } = CANS[can]

  useEffect(() => {
    let live = true
    const settle = (next) => {
      if (!live) return
      setState(next === 'ready' ? 'ready' : 'flat')
      onReport(id, next)
    }
    const slow = setTimeout(() => {
      giveUpOn(can)
      giveUpOn(`${can}-map`)
      settle('failed')
    }, PATIENCE)
    const h = Math.min(H, Math.max(H / 2, Math.round(height * Math.min(window.devicePixelRatio || 1, 3))))
    readLayers(can, h, flip).then((set) => {
      clearTimeout(slow)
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
      settle('ready')
    }).catch(() => {
      clearTimeout(slow)
      settle('failed')
    })
    return () => { live = false; clearTimeout(slow) }
  }, [id, can, fill, height, flip, H, attempt, onReport])

  useEffect(() => () => onReport(id, 'gone'), [id, onReport])

  const width = Math.round((height * W) / H)
  const flat = drawn || state === 'flat'
  return (
    <span className="kb-real" data-can={can} data-state={flat ? 'flat' : state} style={{ width, height }}>
      <canvas ref={canvas} aria-hidden="true" hidden={flat} />
      {reflect && <canvas ref={mirror} className="kb-under" aria-hidden="true" hidden={flat} />}
      {flat && <span className="kb-flat" style={{ background: fill, color: canInk(fill), fontSize: height * 0.18 }}><span>KETTLEBIRD</span></span>}
    </span>
  )
}
