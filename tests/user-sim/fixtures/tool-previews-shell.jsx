/* eslint-disable react-refresh/only-export-components -- Test-only root, never hot-reloaded in the app. */
import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import ToolPreview from '../../../src/components/tool-previews/ToolPreview.jsx'
import '../../../src/styles/global.css'
import '../../../src/styles/pages/tool-layout.css'

const uses = [
  { id: 'hero', label: 'Website hero', scene: 'hero', viewport: { width: 1440, height: 900 } },
  { id: 'app', label: 'App screen', scene: 'app', viewport: { width: 390, height: 844 } },
  { id: 'proof', label: 'Square proof', scene: 'proof', viewport: (model) => ({ width: model.size, height: model.size }) },
].map((use) => ({ ...use, exportId: 'text', caption: 'Demonstrates the edited text. Copy exports the text only.' }))

function LiveScene({ use, model }) {
  const [interactions, setInteractions] = useState(0)
  useEffect(() => {
    document.body.dataset.liveScenes = String(Number(document.body.dataset.liveScenes || 0) + 1)
    return () => { document.body.dataset.liveScenes = String(Number(document.body.dataset.liveScenes) - 1) }
  }, [])
  return (
    <div data-testid="live-scene" data-scene={use.scene} style={{ padding: 24, fontSize: 24 }}>
      <p>{model.text}</p>
      <button type="button" onClick={() => setInteractions((count) => count + 1)}
        onKeyDown={(event) => { if (event.key === 'ArrowRight') setInteractions((count) => count + 1) }}>
        Rotate model
      </button>
      <output aria-label="Viewer interactions">{interactions}</output>
    </div>
  )
}

function Fixture() {
  const [activeUseId, setActiveUseId] = useState('hero')
  const [text, setText] = useState('Read the article')
  const [ready, setReady] = useState(true)
  const [externalBusy, setExternalBusy] = useState(false)
  const [calls, setCalls] = useState(0)
  const [exported, setExported] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const pending = useRef(null)
  const model = { text, size: 1000 }
  async function callback() {
    setCalls((count) => count + 1)
    const outcome = await new Promise((resolve) => { pending.current = resolve })
    if (outcome === 'cancel') return { cancelled: true }
    if (outcome === 'fail') throw new Error('Clipboard unavailable')
    await navigator.clipboard.writeText(text)
    setExported(text)
  }
  return (
    <main className="tl" style={{ padding: 16 }}>
      <h1>Shared preview fixture</h1>
      <label>Edited text <input value={text} onChange={(event) => setText(event.target.value)} /></label>
      <label><input type="checkbox" checked={ready} onChange={(event) => setReady(event.target.checked)} />Result ready</label>
      <label><input type="checkbox" checked={externalBusy} onChange={(event) => setExternalBusy(event.target.checked)} />Page busy</label>
      <button type="button" onClick={() => setLoading((value) => !value)}>Toggle loading</button>
      <button type="button" onClick={() => setError((value) => !value)}>Toggle error</button>
      <ToolPreview toolId="fixture" uses={uses.map((use) => ({ ...use, loading,
        error: error ? 'Preview unavailable. Try again.' : null }))}
        activeUseId={activeUseId} onUseChange={setActiveUseId} model={model}
        renderScene={(use, liveModel) => <LiveScene use={use} model={liveModel} />}
        action={{ label: 'Copy text', description: 'Copy the edited text only.', ready, busy: externalBusy, callback, code: text }} />
      <button type="button" onClick={() => pending.current?.('success')}>Finish export</button>
      <button type="button" onClick={() => pending.current?.('fail')}>Fail export</button>
      <button type="button" onClick={() => pending.current?.('cancel')}>Cancel export</button>
      <output aria-label="Page callback calls">{calls}</output>
      <output aria-label="Exported text">{exported}</output>
    </main>
  )
}

createRoot(document.getElementById('root')).render(<Fixture />)
