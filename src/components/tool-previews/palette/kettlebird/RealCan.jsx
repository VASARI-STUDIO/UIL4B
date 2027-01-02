// One Kettlebird can: a photograph, repainted on a canvas in the palette's colour (canPaint.js).
// It holds its own size from the first frame, so nothing moves when the picture arrives. If the pictures cannot
// load or be read, a flat drawn can stands in.
import { useEffect, useRef, useState } from 'react'
import { CANS, canInk, paintCan } from './canPaint.js'
import { giveUpOn, readLayers } from './canPictures.js'

/** How long to wait for the pictures before a drawn can stands in. If they arrive later, the photograph takes over. */
const PATIENCE = 6000

/**
 * @param {object} props
 * @param {string} props.id names this can to `onReport`
 * @param {'wing'|'steam'|'sunrise'} props.can
 * @param {string} props.fill #rrggbb
 * @param {number} props.height scene px
 * @param {boolean} [props.reflect] draw the faint reflection under it
 * @param {boolean} [props.drawn] show the drawn can even if this one has its photograph, so the set matches
 * @param {number} [props.attempt] a new number tries the pictures again
 * @param {(id: string, result: 'ready'|'failed'|'gone') => void} props.onReport
 */
export default function RealCan({ id, can, fill, height, reflect = false, drawn = false, attempt = 0, onReport }) {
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
    readLayers(can, h).then((set) => {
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
  }, [id, can, fill, height, H, attempt, onReport])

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
