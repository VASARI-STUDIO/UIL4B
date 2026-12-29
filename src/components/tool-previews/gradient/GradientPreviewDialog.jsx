// The Gradient tool's preview dialog, on the shared PreviewStage frame: four scenes painted with
// the user's gradient (Hero, Social card, App icon, Spec card), a scene Light and Dark switch and
// the "Check text" layer, which is on by default. The check rings the hero's text block, reports
// the lowest white-text ratio behind it and offers two fixes that change this preview only.
//
// The frame carries the Check text toggle (controlled here), the headline flag, the Copy CSS
// action and the overlay that holds the ring and the two fixes.
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useEscapeLayer } from '../../palette/escapeLayer'
import PreviewStage from '../PreviewStage.jsx'
import ToolIcon from '../../tool/ToolIcon'
import { HeroScene, SocialScene, IconScene, SpecScene } from './scenes.jsx'
import { GRADIENT_SCENES } from './sceneList.js'
import { chooseScrim, textCheck, checkMessage, checkMethod, flagText, bestTextTop, scrimCss } from '../../../utils/gradientTextCheck.js'
import useMediaQuery from '../../../hooks/useMediaQuery'
import useModalDialog from '../../../hooks/useModalDialog'
import useBackClosesDialog from '../../../hooks/useBackClosesDialog'
import '../../../styles/tool-previews/gradient-preview-dialog.css'

const NAV = { desktop: 76, phone: 60, short: 44 }
const HERO_MIN = 190 // a stage shorter than this cannot hold the hero, so it draws full height and scrolls
const SIDEWAYS = 500 // a phone's stage wider than this is on its side: scenes take its whole width, and scroll
const HERO_SHORT = 560 // below this the phone hero drops its second line, so the text keeps clear of the gradient's end
const NOTE = 'Sample content is UI L4B’s own. Every number is worked out from your gradient.'

/**
 * @param {object} props
 * @param {{mode: 'light'|'dark', scene: string}} props.preview
 * @param {(patch: object) => void} props.onChange merges a patch into `preview`
 * @param {() => void} props.onClose
 * @param {{paint: string, stops: object[], type: string, angle: number, oklch: boolean, mesh: object|null, cssCode: string}} props.g
 * @param {string} props.name the saved name, else the type's plain name
 * @param {(text: string) => Promise<unknown>|unknown} props.onCopy copies CSS through the page's own export path
 */
export function GradientPreviewStage({ layout, preview, onChange, onClose, g, name, onCopy, title = 'Preview', railHeading = 'Your gradient in use', note = NOTE }) {
  const phone = layout === 'phone'

  const scene = GRADIENT_SCENES.find((s) => s.id === preview.scene) || GRADIENT_SCENES[0]
  const theme = preview.mode
  const hero = scene.id === 'hero'

  const [checkPick, setCheck] = useState(null) // null until the person uses the switch
  const [moved, setMoved] = useState(false)
  const [scrimOn, setScrimOn] = useState(false)
  const [fixing, setFixing] = useState(false)
  const [geom, setGeom] = useState(null)
  const [copied, setCopied] = useState(false)
  const copiedTimer = useRef(0)
  const host = useRef(null)

  // On a phone the hero is as tall as its stage, so the whole gradient shows at once. On its side it is as wide too.
  const [stageH, setStageH] = useState(0)
  const [side, setSide] = useState(0)
  useLayoutEffect(() => {
    const stage = phone ? host.current?.querySelector('.tp-stage') : null
    if (!stage) return undefined
    const measure = () => {
      const wide = stage.clientWidth > SIDEWAYS
      setSide(wide ? stage.clientWidth : 0)
      setStageH(wide ? stage.clientHeight : stage.clientHeight / Math.min(1, stage.clientWidth / 390))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(stage)
    return () => ro.disconnect()
  }, [phone])
  // In the scene's own pixels: a phone narrower than 390 draws it smaller.
  const heroH = side ? Math.max(100, Math.floor(stageH)) : stageH >= HERO_MIN ? Math.min(700, Math.floor(stageH)) : 700
  const short = phone && heroH < HERO_SHORT

  const onBlock = useCallback((next) => {
    setGeom((prev) => (prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
  }, [])

  const heroBox = useMemo(() => {
    if (!hero || !geom) return null
    const b = geom.block
    return { x: b.left / geom.width, y: b.top / geom.height, w: b.width / geom.width, h: b.height / geom.height }
  }, [hero, geom])
  const aspect = geom ? geom.width / geom.height : 1
  const scrim = useMemo(() => (scrimOn && heroBox ? chooseScrim(g, heroBox, aspect) : null), [scrimOn, heroBox, aspect, g])
  const result = useMemo(() => (heroBox ? textCheck(g, heroBox, aspect, scrim) : null), [heroBox, aspect, g, scrim])

  // The check opens by itself only when there is something to fix, so a gradient that passes is seen uncovered.
  // The footer line gives the result either way.
  const failing = Boolean(result && !result.ok)
  const check = checkPick ?? (failing || moved || scrimOn)

  const nav = short ? NAV.short : phone ? NAV.phone : NAV.desktop
  // Where the moved text goes: worked out from the scene's own size, so it follows a resize or a turned phone.
  // The block keeps its left edge; it is tried from just under the nav to just above the foot.
  const area = geom && { w: geom.width, h: geom.height, bw: geom.block.width, bh: geom.block.height, left: geom.block.left }
  const areaKey = JSON.stringify(area)
  const bestTop = useMemo(() => {
    const a = JSON.parse(areaKey)
    if (!hero || !a) return null
    const best = bestTextTop(g, { width: a.w, height: a.h }, { width: a.bw, height: a.bh }, a.left, nav + 8, a.h - a.bh - (phone ? 16 : 32))
    return best ? Math.max(0, Math.round(best.top - nav)) : null
  }, [areaKey, g, hero, nav, phone])
  const top = moved ? bestTop : null
  const toggleMove = () => setMoved((on) => !on && bestTop !== null)

  // The ring and the fixes sit outside the scaled scene so their text stays at 13px or more.
  const [ring, setRing] = useState(null)
  useLayoutEffect(() => {
    const panes = host.current?.querySelector('.ps-panes')
    if (!panes || !hero || !check) { setRing(null); return undefined }
    const measure = () => {
      const box = panes.querySelector('[data-check-box]')
      if (!box) { setRing(null); return }
      const p = panes.getBoundingClientRect()
      const r = box.getBoundingClientRect()
      const stage = panes.querySelector('.tp-stage')?.getBoundingClientRect()
      // `clip` is what lies under the stage (the "More below" band), which the ring must not cross.
      const clip = stage ? Math.max(0, Math.round(p.bottom - stage.bottom)) : 0
      const next = { left: r.left - p.left, top: r.top - p.top, width: r.width, height: r.height, paneH: p.height, paneW: p.width, clip }
      setRing((prev) => (prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(panes)
    const stageEl = panes.querySelector('.tp-stage')
    if (stageEl) ro.observe(stageEl)
    panes.addEventListener('scroll', measure, true)
    return () => { ro.disconnect(); panes.removeEventListener('scroll', measure, true) }
  }, [hero, check, geom, top, scrimOn, layout, theme, scene.id])

  // On a stage that scrolls, moved text can land out of sight: bring it into view.
  useLayoutEffect(() => {
    if (!phone || top === null) return
    const stage = host.current?.querySelector('.tp-stage')
    const text = stage?.querySelector('.gp-text')
    if (!text) return
    const s = stage.getBoundingClientRect()
    const t = text.getBoundingClientRect()
    if (t.top < s.top || t.bottom > s.bottom) stage.scrollTop += t.top - s.top - 16
  }, [phone, top])

  const closeFixes = useCallback(() => {
    setFixing(false)
    host.current?.querySelector('.gpv-fix')?.focus()
  }, [])

  const copy = async () => {
    const withScrim = hero && scrim ? `${g.cssCode}\n\n${scrimCss(scrim.colour, scrim.opacity)}` : g.cssCode
    const ok = await onCopy(withScrim)
    if (ok === false) return
    window.clearTimeout(copiedTimer.current)
    setCopied(true)
    copiedTimer.current = window.setTimeout(() => setCopied(false), 1400)
  }

  const Scene = { hero: HeroScene, social: SocialScene, icon: IconScene, spec: SpecScene }[scene.id]
  const sceneNode = hero
    ? <HeroScene g={g} phone={phone} short={short} wide={side > 0} top={top} scrim={scrim} onBlock={onBlock} />
    : <Scene g={g} theme={theme} phone={phone} wide={side > 0} name={name} />
  const viewport = phone && scene.id !== 'social' ? { width: side || 390, height: hero || side ? heroH : 700 } : { width: scene.width, height: scene.height }

  const showFixes = hero && check && result && (failing || moved || scrimOn)
  const below = ring ? ring.top + ring.height + 24 + 160 < ring.paneH : true

  const flag = hero && result ? { tone: result.ok ? 'ok' : 'error', text: flagText(result) } : null
  const inDock = phone && showFixes
  const copyLabel = hero && scrim ? 'Copy CSS with scrim' : 'Copy CSS'
  const copyButton = (
    <button type="button" className="gpv-copy" onClick={copy} aria-label={inDock && !copied ? copyLabel : undefined}>
      <ToolIcon name={copied ? 'check' : 'copy'} size={16} />{copied ? 'Copied' : inDock ? 'Copy CSS' : copyLabel}
    </button>
  )
  const fixes = (
    <>
      <button type="button" aria-pressed={moved} onClick={toggleMove}>Move text up</button>
      <button type="button" aria-pressed={scrimOn} onClick={() => setScrimOn((v) => !v)}>Add scrim</button>
    </>
  )
  // A phone has no room beside the hero, so the result is in the footer line and the fixes take over the
  // dock's row: the headline stays in view while it changes, and Fix text turns into Done where it stands.
  const dockActions = inDock ? (
    <>
      <button type="button" className="gpv-copy gpv-fix" aria-expanded={fixing} onClick={() => setFixing((v) => !v)}>{fixing ? 'Done' : 'Fix text'}</button>
      {fixing ? <div className="gpv-dockfixes" role="group" aria-label="Fix text">{fixes}</div> : copyButton}
    </>
  ) : copyButton
  useEscapeLayer(Boolean(inDock && fixing), closeFixes)
  const overlay = hero && check && ring ? (
    <div className="gpv-layer" style={phone ? { bottom: ring.clip, overflow: 'hidden' } : undefined}>
      <i className="gpv-ring" style={{ left: ring.left, top: ring.top, width: ring.width, height: ring.height }} />
      {phone ? (result && <p className="sr-only" role="status">{checkMessage(result, g.type)}{checkMethod(result)}</p>) : (
      <div className="gpv-tag" style={{ left: Math.max(8, Math.min(ring.left, ring.paneW - 8 - 320)), ...(below ? { top: ring.top + ring.height + 24 } : { bottom: 12 }) }}>
        {result && <p role="status">{checkMessage(result, g.type)}<span className="gpv-method">{checkMethod(result)}</span></p>}
        {showFixes && <div className="gpv-fixes">{fixes}</div>}
      </div>
      )}
    </div>
  ) : null

  return (
    <div className="gpv-host" ref={host}>
        <PreviewStage
          title={title}
          onClose={onClose}
          layout={layout}
          scenes={GRADIENT_SCENES}
          sceneId={scene.id}
          sceneName={scene.name}
          onScene={(id) => onChange({ scene: id })}
          theme={theme}
          onTheme={(m) => onChange({ mode: m })}
          panes={[{ key: 'one', node: sceneNode }]}
          viewport={viewport}
          fill={scene.fill}
          railHeading={railHeading}
          note={note}
          checkLabel={hero && !(inDock && fixing) ? 'Check text' : ''}
          check={check}
          onCheckChange={setCheck}
          flag={flag}
          footerActions={dockActions}
          overlay={overlay}
        />
    </div>
  )
}

/** The Gradient tool's modal: the stage in its own card, closed by Back on phones. */
export default function GradientPreviewDialog({ preview, onChange, onClose, g, name, onCopy }) {
  const wide = useMediaQuery('(min-width: 1024px)')
  const mid = useMediaQuery('(min-width: 768px)')
  const tall = useMediaQuery('(min-height: 500px)')
  const layout = !tall || !mid ? 'phone' : wide ? 'rail' : 'tabs'
  useBackClosesDialog(layout === 'phone', onClose)
  const dialogRef = useModalDialog(onClose)
  return (
    <div className="gpv" data-layout={layout === 'phone' ? 'strip' : layout === 'rail' ? 'rail' : 'menu'} role="dialog" aria-modal="true" aria-label="Gradient preview" tabIndex={-1} ref={dialogRef}
      onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="gpv-card">
        <GradientPreviewStage layout={layout} preview={preview} onChange={onChange} onClose={onClose} g={g} name={name} onCopy={onCopy} />
      </div>
    </div>
  )
}
