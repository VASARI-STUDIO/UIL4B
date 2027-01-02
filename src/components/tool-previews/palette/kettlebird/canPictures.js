// Loads the Kettlebird can pictures once and shares them: RealCan.jsx draws one can, CanPack.jsx a tray of twelve.
import { CANS, readable } from './canPaint.js'

const BASE = '/previews/kettlebird'
const pictures = new Map()
const layers = new Map()
const stalled = new Map() // how many times each picture never answered

/** One of the kettlebird pictures, decoded. */
export function picture(file) {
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
export function giveUpOn(file) {
  if (!pictures.has(file) || pictures.get(file).done) return
  pictures.delete(file)
  stalled.set(file, (stalled.get(file) || 0) + 1)
}

/** The can's four layers at one height, as pixels. */
export async function readLayers(can, h) {
  const key = `${can}-${h}`
  if (layers.has(key)) return layers.get(key)
  const [photo, map] = await Promise.all([picture(can), picture(`${can}-map`)])
  const { width, height } = CANS[can]
  const w = Math.round((h * width) / height)
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  const read = (img, part) => {
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(img, part * width, 0, width, height, 0, 0, w, h)
    return ctx.getImageData(0, 0, w, h).data
  }
  const set = { w, h, photo: read(photo, 0), print: read(map, 0), name: read(map, 1), soft: read(map, 2) }
  if (!readable(set.photo, w, h)) throw new Error('The can picture cannot be read')
  layers.set(key, set)
  return set
}
