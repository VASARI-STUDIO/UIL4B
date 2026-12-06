import { useEffect, useState } from 'react'
import ToolPreview from '../ToolPreview.jsx'
import { bodyWeight, fontStack, loadFont, reloadFont, verifyFontLoaded } from '../../../utils/googleFonts'
import { trackFontCopy } from '../../../utils/analytics'
import { fontCss } from './model.js'
import { uses } from './uses.js'
import Scenes from './Scenes.jsx'

export default function Preview({ font, text, onText, size, onCopy }) {
  const [useId, setUseId] = useState('heading')
  const [chosen, setChosen] = useState(null)
  const [face, setFace] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const weight = chosen?.family === font.family && font.variants.includes(chosen.weight) ? chosen.weight : bodyWeight(font)
  const key = `${font.family}:${weight}:${attempt}`
  const status = face?.key === key ? face.status : 'checking'
  useEffect(() => {
    let cancelled = false
    loadFont(font.family, [weight])
    verifyFontLoaded(font.family, weight).then(status => {
      if (!cancelled) setFace({ key, status })
    })
    return () => { cancelled = true }
  }, [font.family, weight, key])
  const stack = fontStack(font)
  const css = fontCss(font, stack, weight)
  const use = uses.find(item => item.id === useId)
  const model = { text, stack, weight, size: size ?? (useId === 'reading' ? 22 : 64) }
  return <section className="tpg-preview" aria-label="Selected font previews">
    <div className="tpg-controls">
      <label>Scene text<input value={text} onChange={event => onText(event.target.value)} /></label>
      <label>Scene weight<select value={weight} onChange={event => setChosen({ family: font.family, weight: Number(event.target.value) })}>
        {font.variants.map(w => <option key={w} value={w}>{w}</option>)}
      </select></label>
    </div>
    <p role="status">{status === 'ok' ? `${font.family} ${weight} loaded.` : `${font.family} ${weight}: ${status}. A fallback may be shown.`}</p>
    {status !== 'ok' && <button type="button" onClick={async () => { await reloadFont(font.family); setAttempt(n => n + 1) }}>Retry preview face</button>}
    <ToolPreview toolId="font-gallery" uses={uses} activeUseId={use.id} onUseChange={setUseId} model={model}
      renderScene={(use, model) => <Scenes use={use} model={model} />}
      action={{ label: 'Copy font CSS', description: 'Selected face import and CSS declaration.', ready: Boolean(onCopy), callback: () => { trackFontCopy(font.family); return onCopy(css) } }}
    />
  </section>
}
