import { useState } from 'react'

/** A sample page's picture. One that can't be fetched leaves its box plain, never a broken picture, and is tried again when the connection is back or `ask` changes. */
export default function SamplePicture({ offline, ask, onMiss, box, ...img }) {
  const [missing, setMissing] = useState(false)
  const now = `${offline ? 'off' : 'on'} ${ask || ''}`
  const [was, setWas] = useState(now)
  if (was !== now) { setWas(now); if (!offline) setMissing(false) }
  if (missing) return box ? <span className="xk-blank" /> : null
  return <img alt="" decoding="async" onError={() => { setMissing(true); onMiss?.() }} {...img} />
}
