// A Pro preview scene, in its two forms: the cover shown until it can be drawn, and the frame that
// draws it. The host asks hooks/useProScene.js which one it needs.
//
// The scene is one self-contained page from the server, in a sandboxed frame with an opaque origin:
// it cannot read this page, its storage or the account. It learns the palette by message, so a new
// colour repaints it without another download.
import { useEffect, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import ToolIcon from '../tool/ToolIcon'
import { isPreviewEscape } from '../../utils/previewFrame'
import '../../styles/tool-previews/pro-scene.css'

const HEX = /^#[0-9a-f]{6}$/i

/** The message a scene page receives. The page must ignore any message that did not come from its parent. */
export const paletteMessage = (colors, theme) => ({
  source: 'uil4b-scene', type: 'palette', colors: colors.filter((c) => HEX.test(c)).slice(0, 5), theme: theme === 'dark' ? 'dark' : 'light',
})

export default function ProSceneCover({ scene, state, onRetry }) {
  return (
    <div className="psc" data-state={state} aria-busy={state === 'wait' || state === 'loading'}>
      <picture>
        {scene.stillPhone && <source media="(max-width: 767.98px)" srcSet={scene.stillPhone} />}
        <img className="psc-still" src={scene.still} alt="" />
      </picture>
      {(state === 'wait' || state === 'loading') && <p className="psc-note" role="status">Loading {scene.name}</p>}
      {state === 'error' && (
        <div className="psc-card" role="alert">
          <h3>Couldn’t load this scene</h3>
          <p>Check your connection, then try again.</p>
          <button type="button" className="psc-btn" onClick={onRetry}>Try again</button>
        </div>
      )}
      {state === 'locked' && (
        <div className="psc-card">
          <span className="psc-lock"><ToolIcon name="lock-simple" size={16} />Pro scene</span>
          <h3>{scene.name}</h3>
          <p>{scene.line}</p>
          <Link className="psc-btn" to="/plans">See plans</Link>
        </div>
      )}
    </div>
  )
}

// The page scrolls inside its frame, so the frame is as tall as the stage (pro-scene.css), whatever the scale.
export function ProSceneFrame({ scene, html, colors, theme, onEscape }) {
  const ref = useRef(null)
  const key = colors.join()
  const message = useMemo(() => paletteMessage(key.split(','), theme), [key, theme])
  // An opaque origin can only be addressed as '*'. The message holds five colours and a theme.
  const send = () => ref.current?.contentWindow?.postMessage(message, '*')
  useEffect(send, [message])
  useEffect(() => {
    const onMessage = (e) => { if (isPreviewEscape(e, ref.current?.contentWindow)) onEscape() }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [onEscape])
  return (
    <iframe
      ref={ref}
      className="psc-frame"
      srcDoc={html}
      onLoad={send}
      title={`${scene.name}, in your palette`}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
    />
  )
}
