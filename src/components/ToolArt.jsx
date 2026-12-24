// One tool's picture: a still, and the short move it makes when its link or button is pointed at,
// focused or pressed. The move is a strip of frames, fetched the first time it is wanted.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import useOnline from '../hooks/useOnline'
import NavIcon from './NavIcon'
import '../styles/tool-art.css'

const INTENT_MS = 80
const ready = new Map()
const load = (src) => {
  if (!ready.has(src)) {
    const image = new Image()
    image.src = src
    ready.set(src, image.decode().catch((err) => { ready.delete(src); throw err }))
  }
  return ready.get(src)
}

export default function ToolArt({ id }) {
  const root = useRef(null)
  const [strip, setStrip] = useState(false)
  const [on, setOn] = useState(false)
  const src = `/tool-art/${id}.avif`
  // Until the still arrives its place is held by a plain tile.
  const [waiting, setWaiting] = useState(true)
  // One that cannot be fetched gives way to the tool's line icon, and is asked for again after a reconnect.
  const [missed, setMissed] = useState(false)
  const online = useOnline()
  const [wasOnline, setWasOnline] = useState(online)
  if (online !== wasOnline) { setWasOnline(online); if (online) setMissed(false) }
  useLayoutEffect(() => { if (root.current?.querySelector('img')?.complete) setWaiting(false) }, [id])

  useEffect(() => {
    const host = root.current?.closest('a,button')
    if (!host) return undefined
    let timer
    let wanted = false
    const play = (wait) => {
      if (wanted) return
      wanted = true
      const from = performance.now()
      load(src).then(() => {
        if (!wanted) return
        // The strip's first frame is the still, so it can take over before it moves.
        setStrip(true)
        clearTimeout(timer)
        timer = setTimeout(() => { if (wanted) setOn(true) }, Math.max(34, wait - (performance.now() - from)))
      }, () => {})
    }
    const rest = () => { wanted = false; clearTimeout(timer); setOn(false) }
    const focused = () => host.matches(':focus-visible')
    const events = {
      pointerenter: (e) => { if (e.pointerType === 'mouse') play(INTENT_MS) },
      pointerleave: () => { if (!focused()) rest() },
      pointerdown: (e) => { if (e.pointerType !== 'mouse') play(0) },
      pointercancel: rest,
      focus: () => { if (focused()) play(0) },
      blur: rest,
    }
    Object.entries(events).forEach(([name, fn]) => host.addEventListener(name, fn))
    return () => {
      wanted = false
      clearTimeout(timer)
      Object.entries(events).forEach(([name, fn]) => host.removeEventListener(name, fn))
    }
  }, [src])

  return (
    <span ref={root} className="tool-art" data-art={id} data-wait={waiting || undefined} data-strip={strip || undefined} data-on={on || undefined} aria-hidden="true">
      {missed ? <NavIcon id={id} /> : <img src={`/tool-art/${id}-rest.webp`} alt="" width="680" height="453" decoding="async" draggable="false" onLoad={() => setWaiting(false)} onError={() => { setMissed(true); setWaiting(true) }} />}
      {strip && <i style={{ backgroundImage: `url(${src})` }} />}
    </span>
  )
}
