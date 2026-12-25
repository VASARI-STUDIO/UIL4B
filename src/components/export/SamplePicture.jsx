import { useState } from 'react'

/** A sample page's picture. One that can't be fetched leaves its box plain, never a broken picture, and is tried again when the connection is back. */
export default function SamplePicture({ offline, onMiss, box, ...img }) {
  const [missing, setMissing] = useState(false)
  const [was, setWas] = useState(offline)
  if (was !== offline) { setWas(offline); if (!offline) setMissing(false) }
  if (missing) return box ? <span className="xk-blank" /> : null
  return <img alt="" decoding="async" onError={() => { setMissing(true); onMiss?.() }} {...img} />
}
