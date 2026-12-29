// One tool's picture in the homepage's dashboard: a still, and the short move it makes when its link or button is pointed at,
// focused or pressed. The move is a strip of frames, fetched the first time it is wanted.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import useOnline from '../../../hooks/useOnline'
import { stillOf, stripOf } from '../../../utils/toolArt'
import NavIcon from '../../NavIcon'
import '../../../styles/pages/home-tool-reel.css'

const INTENT_MS = 80
// A pointer only passing over a tile never fetches its strip.
const PASS_MS = 40
// The strip is let go once it has played back to its first frame (home-tool-reel.css).
const BACK_MS = 460
const ready = new Map()
const load = (src) => {
  if (!ready.has(src)) {
    // Fetched, not unpacked: it is unpacked once, when it is first drawn.
    ready.set(src, new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve()
      image.onerror = (err) => { ready.delete(src); reject(err) }
      image.src = src
    }))
  }
  return ready.get(src)
}

export default function ToolReel({ id }) {
  const root = useRef(null)
  const [strip, setStrip] = useState(false)
  // The strip's own picture is in and can be drawn, so it may take the still's place.
  const [drawn, setDrawn] = useState(false)
  const [on, setOn] = useState(false)
  const src = stripOf(id)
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
    let gone
    let wanted = false
    const play = (wait) => {
      if (wanted) return
      wanted = true
      clearTimeout(gone)
      clearTimeout(timer)
      const from = performance.now()
      timer = setTimeout(() => load(src).then(() => {
        if (!wanted) return
        // The strip's first frame is the still, so it can take over before it moves.
        setStrip(true)
        clearTimeout(timer)
        timer = setTimeout(() => { if (wanted) setOn(true) }, Math.max(34, wait - (performance.now() - from)))
      }, () => {}), wait ? PASS_MS : 0)
    }
    const rest = () => {
      if (!wanted) return
      wanted = false
      clearTimeout(timer)
      setOn(false)
      gone = setTimeout(() => { setStrip(false); setDrawn(false) }, BACK_MS)
    }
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
      clearTimeout(gone)
      Object.entries(events).forEach(([name, fn]) => host.removeEventListener(name, fn))
    }
  }, [src])

  return (
    <span ref={root} className="tool-reel" data-art={id} data-wait={waiting || undefined} data-strip={drawn || undefined} data-on={(on && drawn) || undefined} aria-hidden="true">
      {missed ? <NavIcon id={id} /> : <img {...stillOf(id)} alt="" width="480" height="320" decoding="sync" draggable="false" onLoad={() => setWaiting(false)} onError={() => { setMissed(true); setWaiting(true) }} />}
      {strip && <i><img src={src} alt="" decoding="sync" draggable="false" onLoad={() => setDrawn(true)} /></i>}
    </span>
  )
}
