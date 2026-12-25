// A Pro preview scene, in its two forms: the cover shown until it can be drawn, and the frame that
// draws it. The host asks hooks/useProScene.js which one it needs.
//
// The scene is one self-contained page from the server, in a sandboxed frame with an opaque origin:
// it cannot read this page, its storage or the account. It learns the palette by message, so a new
// colour repaints it without another download.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePrices, useProPrice } from '../../hooks/usePrices'
import { resolveOffers } from '../../config/planFacts'
import { useReducedMotion } from '../home/useReducedMotion.js'
import { useEscapeLayer } from '../palette/escapeLayer'
import { isPreviewEscape } from '../../utils/previewFrame'
import { contrastRatio } from '../../utils/colors'
import '../../styles/tool-previews/pro-scene.css'

const HEX = /^#[0-9a-f]{6}$/i

/** The message a scene page receives. The page must ignore any message that did not come from its parent. */
export const paletteMessage = (colors, theme, source = 'uil4b-scene', calm = false) => ({
  source, type: 'palette', calm, colors: colors.filter((c) => HEX.test(c)).slice(0, 5), theme: theme === 'dark' ? 'dark' : 'light',
})

// One piece of the scene in the visitor's own palette, beside the offer. Its page holds that piece and
// nothing else, so it is a public file. It draws in the same sandbox and by the same message as a
// scene, and says when it has painted, with the two small stills (wide, upright) in the same colours
// for the blurred background. `onFail` runs when it cannot be fetched or drawn.
// The words and buttons work while the picture is on its way, so a slow phone gets time to draw it.
const PIECE_WAIT = 15000
const SMALL_PICTURE = /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]{1,40000}$/
function ProPiece({ src, colors, onStills, onFail }) {
  const ref = useRef(null)
  const [html, setHtml] = useState('')
  const [drawn, setDrawn] = useState(false)
  const key = colors.join()
  const send = () => ref.current?.contentWindow?.postMessage(paletteMessage(key.split(','), 'light', 'uil4b-piece'), '*')
  useEffect(send, [key])
  useEffect(() => {
    let live = true
    fetch(src).then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.status))))
      .then((text) => { if (live) setHtml(text) }, () => { if (live) onFail() })
    return () => { live = false }
  }, [src, onFail])
  useEffect(() => {
    const onMessage = (e) => {
      if (!ref.current || e.source !== ref.current.contentWindow || e.data?.source !== 'uil4b-piece') return
      if (e.data.type === 'failed') onFail() // a browser with no graphics support: don't wait for a picture
      if (e.data.type === 'painted') {
        setDrawn(true)
        const { stills } = e.data
        if (Array.isArray(stills) && stills.length === 2 && stills.every((s) => typeof s === 'string' && SMALL_PICTURE.test(s))) onStills(stills)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [onStills, onFail])
  useEffect(() => {
    if (drawn) return undefined
    const late = setTimeout(onFail, PIECE_WAIT)
    return () => clearTimeout(late)
  }, [drawn, onFail])
  return (
    <div className="psc-piece" data-drawn={drawn} aria-hidden="true" style={{ background: colors[0] }}>
      {html && <iframe ref={ref} srcDoc={html} onLoad={send} title="One piece in your palette" tabIndex={-1} sandbox="allow-scripts" referrerPolicy="no-referrer" />}
    </div>
  )
}

/** The button and the price line, from the live price: a trial is offered only with the price that follows it. */
export function proOffer({ prices, currency, loaded }) {
  const { offers } = resolveOffers({ prices, currency, loaded })
  const best = offers.filter((o) => o.trialDays && o.total > 0).sort((a, b) => a.total / a.months - b.total / b.months)[0]
  if (!best) return { cta: 'See plans', terms: '' }
  const term = best.months === 12 ? 'a year' : best.months === 1 ? 'a month' : `every ${best.months} months`
  return {
    cta: `Start ${best.trialDays}-day free trial`,
    terms: `Then ${best.totalLabel} ${term}${best.months > 1 ? ` (${best.amountLabel} a month)` : ''}. Cancel any time.`,
  }
}

function LockedCard({ scene, colors, noPiece, onStills, onNoPiece, onDismiss }) {
  useEscapeLayer(true, onDismiss) // Escape is Not now; the next one closes the preview.
  const { currency, loaded } = useProPrice()
  const { prices } = usePrices()
  const { cta, terms } = proOffer({ prices, currency, loaded })
  const piece = Boolean(scene.piece)
  return (
    <section className="psc-offer" data-piece={piece} aria-labelledby="psc-offer-title">
      {piece && !noPiece && <ProPiece src={scene.piece} colors={colors} onStills={onStills} onFail={onNoPiece} />}
      {/* It never came: the palette keeps its place, so no button moves under a finger. */}
      {piece && noPiece && <div className="psc-piece psc-piece-palette" aria-hidden="true">{colors.map((c, i) => <i key={i} style={{ background: c }} />)}</div>}
      <div className="psc-words">
        <div className="psc-say">
          {piece && <div className="psc-chips" aria-hidden="true">{colors.map((c, i) => <i key={i} style={{ background: c }} />)}</div>}
          <h3 id="psc-offer-title">{scene.title || scene.name}</h3>
          <p>{scene.line}</p>
        </div>
        <Link className="psc-btn" to="/plans">{cta}</Link>
        <p className="psc-terms">{terms.split(/(?<=\.) (?=Cancel)/).map((s, i) => <span key={s}>{i ? ' ' : ''}<span>{s}</span></span>)}</p>
        <button type="button" className="ui-pill-out psc-no" onClick={onDismiss}>Not now</button>
      </div>
    </section>
  )
}

// A picture on a wall, for a row that brings no drawing of its own.
const PLAIN_ART = ['M9 6h22v18H9z', 'M9 24v-4l6-6 5 5 4-4 7 7v2z']

// Below this the shape sinks into its ground, as Primary does on Deep in a palette of near blacks.
const KEY_MIN = 1.6

/** The scene list's small picture, flat like its neighbours: two shapes in the visitor's own colours. */
export function ProSceneKey({ colors, art = PLAIN_ART }) {
  const [primary, , , light, deep] = colors
  const clear = (a, b) => contrastRatio(a, b) >= KEY_MIN
  const against = (hex) => (contrastRatio(hex, '#FFFFFF') >= contrastRatio(hex, '#111111') ? '#FFFFFF' : '#111111')
  const ground = [deep, light].find((c) => clear(c, primary)) || against(primary)
  const mark = [light, deep].find((c) => clear(c, primary)) || against(primary)
  return (
    <svg className="ps-key-art ps-key-pro" viewBox="0 0 40 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path fill={ground} d="M0 0h40v30H0z" />
      <path fill={primary} d={art[0]} />
      <path fill={mark} d={art[1]} />
    </svg>
  )
}

export default function ProSceneCover({ scene, state, colors, onRetry, onDismiss }) {
  const [stills, setStills] = useState(null)
  const [noPiece, setNoPiece] = useState(false)
  const onNoPiece = useCallback(() => setNoPiece(true), [])
  // Until the stills in the visitor's own colours arrive, the ground is their primary, never another palette's still.
  const coming = state === 'locked' && scene.piece && !stills && !noPiece
  const [wide, upright] = (state === 'locked' && stills) || [scene.still, scene.stillPhone]
  return (
    <div className="psc" data-state={state} style={coming || stills ? { background: colors[0] } : undefined} aria-busy={state === 'wait' || state === 'loading'}>
      {!coming && (
        <picture>
          {upright && <source media="(max-width: 767.98px)" srcSet={upright} />}
          <img className="psc-still" src={wide} alt="" />
        </picture>
      )}
      {(state === 'wait' || state === 'loading') && <p className="psc-note" role="status">Loading {scene.name}</p>}
      {state === 'error' && (
        <div className="psc-card" role="alert">
          <h3>Couldn’t load this scene</h3>
          <p>Check your connection, then try again.</p>
          <button type="button" className="psc-btn" onClick={onRetry}>Try again</button>
        </div>
      )}
      {state === 'locked' && (
        <LockedCard scene={scene} colors={colors} noPiece={noPiece} onStills={setStills} onNoPiece={onNoPiece} onDismiss={onDismiss} />
      )}
    </div>
  )
}

// The page scrolls inside its frame, so the frame is as tall as the stage (pro-scene.css), whatever the scale.
export function ProSceneFrame({ scene, html, colors, theme, onEscape }) {
  const ref = useRef(null)
  const key = colors.join()
  // The frame cannot see the app's own Reduce motion setting, so the message carries it.
  const calm = useReducedMotion()
  const message = useMemo(() => paletteMessage(key.split(','), theme, 'uil4b-scene', calm), [key, theme, calm])
  // An opaque origin can only be addressed as '*'. The message holds five colours, a theme and whether to keep still.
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
