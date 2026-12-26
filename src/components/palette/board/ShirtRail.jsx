import { useEffect, useRef, useState } from 'react'
import { drawRail, loadRail, makeRail } from './railDrawing'

// The campaign's shirt rail in the board's colours. It fills whatever box it is
// given; `page` is how wide the scene is inside that box. Pictures load after
// the first paint, and the box keeps its size while they do.
export default function ShirtRail({ colors, theme, page }) {
  const host = useRef(null)
  const rail = useRef(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [photo, setPhoto] = useState(null)

  useEffect(() => {
    let on = true
    loadRail(theme).then((p) => { if (on) setPhoto({ theme, ...p }) }, () => {})
    return () => { on = false }
  }, [theme])
  useEffect(() => {
    const el = host.current
    const observer = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const signature = colors.join()
  useEffect(() => {
    if (!photo || photo.theme !== theme || !size.w || !size.h) return
    const list = signature.split(',')
    const key = [size.w, size.h, theme, list.length, page].join()
    if (rail.current?.key !== key) rail.current = { key, ...makeRail(host.current, size, list.length, theme, photo, page) }
    drawRail(rail.current, list)
  }, [signature, theme, page, size, photo])

  return <span className="pal-rail" data-theme={theme} ref={host} aria-hidden="true" />
}
