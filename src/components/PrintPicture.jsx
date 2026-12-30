import { useEffect, useRef, useState } from 'react'
import { BACKDROP_SMALL, backdropFocus, backdropReady, loadBackdrop } from '../utils/galleryBackdrop'
import { dotSize, drawPrint } from '../utils/printPicture'

// True once the picture at `url` is in. It is only asked for while `wanted`.
export function usePictureReady(url, wanted = true) {
  const [seen, setSeen] = useState(null)
  useEffect(() => {
    // Asked even when the picture is already in: it can arrive between this band's render
    // and this effect, and skipping then would leave the band without it.
    if (!wanted || !url) return undefined
    let live = true
    loadBackdrop(url).then(ok => { if (live && ok) setSeen(url) })
    return () => { live = false }
  }, [url, wanted])
  return !!url && (seen === url || !!backdropReady(url))
}

// A loaded picture, drawn as print dots to fill its box. It is decoration behind words:
// `nameSelector` and `smallSelector` find the name and the small line beside it, which it
// stays darker under. `onDrawn` runs when the dots are first on the page. `redraw` is any
// value that changes when that name's width does.
export default function PrintPicture({ url, className, nameSelector, smallSelector, redraw, covered = false, onDrawn }) {
  const box = useRef(null)
  const canvas = useRef(null)
  useEffect(() => {
    const el = box.current
    const img = backdropReady(url)
    if (!el || !img) return undefined
    let last = ''
    let stop = () => {}
    let frame = 0
    const draw = () => {
      const { width, height } = el.getBoundingClientRect()
      const ratio = window.devicePixelRatio
      const endOf = (selector, none) => {
        const line = selector && el.parentElement?.querySelector(selector)
        if (!line || !width) return none
        const words = document.createRange()
        words.selectNodeContents(line)
        return (words.getBoundingClientRect().right - el.getBoundingClientRect().left) / width
      }
      // A name still waiting for its font has no known end, so the whole width stays dark.
      const nameEnd = endOf(nameSelector, nameSelector ? 1 : 0.5)
      const smallEnd = endOf(smallSelector, 0)
      const now = [width, height, ratio, nameEnd.toFixed(3), smallEnd.toFixed(3)].join()
      if (now === last) return
      last = now
      const phone = window.matchMedia(BACKDROP_SMALL).matches
      // A browser that will not draw or read a canvas shows the dark ground behind it.
      stop()
      try {
        stop = drawPrint(canvas.current, img, {
          width, height, phone, nameEnd, smallEnd, onDone: onDrawn, dot: dotSize(phone, ratio), focus: phone ? backdropFocus(url) : 0.5, covered,
        })
      } catch { onDrawn?.() /* decoration only: the words stay readable without it */ }
    }
    // Measured once the band is on the screen, when its size is already known.
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { frame = requestAnimationFrame(draw) }) }
    later()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(later)
    ro?.observe(el)
    return () => { ro?.disconnect(); cancelAnimationFrame(frame); stop() }
  }, [url, nameSelector, smallSelector, redraw, covered, onDrawn])
  return <span className={className} ref={box} aria-hidden="true"><canvas ref={canvas} /></span>
}
