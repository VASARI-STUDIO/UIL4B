import { useEffect, useState } from 'react'
import ToolPreview from '../ToolPreview.jsx'
import { reloadFont, verifyFontLoaded } from '../../../utils/googleFonts'
import { uses } from './uses.js'
import Scenes from './Scenes.jsx'

export default function Preview({ activeUseId, onUseChange, model, onCopy, css }) {
  const [face, setFace] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const { headingName, bodyName, headingW, bodyW, buttonW } = model
  const key = `${headingName}:${headingW}:${bodyName}:${bodyW}:${buttonW}:${attempt}`
  const statuses = face?.key === key ? face.statuses : null
  useEffect(() => {
    let cancelled = false
    Promise.all([
      verifyFontLoaded(headingName, headingW), verifyFontLoaded(bodyName, bodyW), verifyFontLoaded(bodyName, buttonW),
    ]).then(statuses => { if (!cancelled) setFace({ key, statuses }) })
    return () => { cancelled = true }
  }, [headingName, bodyName, headingW, bodyW, buttonW, key])
  const loaded = statuses?.every(status => status === 'ok')
  return <>
    <p role="status">{loaded ? 'Selected heading, body and button faces loaded.' : statuses ? 'A selected face did not load. A device fallback may be shown.' : 'Loading selected faces. A device fallback may be shown.'}</p>
    {statuses && !loaded && <button type="button" onClick={async () => {
      await Promise.all([...new Set([headingName, bodyName])].map(name => reloadFont(name)))
      setAttempt(n => n + 1)
    }}>Retry preview faces</button>}
    <ToolPreview toolId="font-pair" uses={uses} activeUseId={activeUseId} onUseChange={onUseChange} model={model}
      renderScene={(use, model) => <Scenes use={use} model={model} />}
      action={{ label: 'Copy pair CSS', description: 'Font import, families and weights.', ready: Boolean(css && onCopy), callback: () => onCopy(css) }}
    />
  </>
}
