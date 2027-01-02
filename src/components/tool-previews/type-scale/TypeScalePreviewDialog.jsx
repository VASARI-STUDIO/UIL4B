// The Type Scale's preview dialog, on the shared PreviewStage frame (index layout from 768px, the
// phone layout below). Scenes are set on the user's live scale at the chosen device's width and
// painted with the sample colours, or a Pro member's own palette (usePreviewColours). "Check sizes" draws size marks in the scene margin; the legend
// lists the steps the open scene uses and pinning one outlines every line set in it.
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import PreviewStage from '../PreviewStage.jsx'
import useMediaQuery from '../../../hooks/useMediaQuery'
import useModalDialog from '../../../hooks/useModalDialog'
import useBackClosesDialog from '../../../hooks/useBackClosesDialog'
import { derivePaletteRoles, pvVars, inkOnField } from '../../../utils/palettePreviewRoles.js'
import { fitTypePreviewSize, TYPE_PREVIEW_MAX_PX, TYPE_PREVIEW_MIN_PX } from '../../../utils/typeScalePreview.js'
import { DIALOG_SCENES } from './scenes/index.js'
import { resolveJobs, sceneVars, trim } from './scenes/common.jsx'
import { MIN_TEXT_PX } from './flags.js'
import usePreviewColours from './usePreviewColours.jsx'
import { sceneGround } from '../palette/sceneVars.js'
import '../../../styles/tool-previews/type-scale-dialog.css'

const DEVICES = [
  { id: 'phone', label: 'Phone', width: 390 },
  { id: 'tablet', label: 'Tablet', width: 768 },
  { id: 'desktop', label: 'Desktop', width: 1280 },
]
const NOTE = 'Branding projects. Sample content.'
const KEY = 'tsd-check-sizes'

const readCheck = () => { try { return sessionStorage.getItem(KEY) === '1' } catch { return false } }
const writeCheck = (on) => { try { sessionStorage.setItem(KEY, on ? '1' : '0') } catch { /* private mode */ }}

/**
 * @param {object} props
 * @param {(vw: number) => object[]} props.stepsAt the user's steps as they resolve at a viewport width
 * @param {string[]} [props.colors] the project's palette (design.palette.colors)
 * @param {'light'|'dark'} props.initialTheme
 * @param {{stack: string, weight: number}} props.heading
 * @param {{stack: string, weight: number}} props.body
 * @param {() => void} props.onClose
 * @param {Function} [props.toast]
 */
export default function TypeScalePreviewDialog({ stepsAt, colors, initialTheme = 'light', heading, body, onClose, toast }) {
  const wide = useMediaQuery('(min-width: 1024px)')
  const mid = useMediaQuery('(min-width: 768px)')
  const tall = useMediaQuery('(min-height: 500px)')
  const layout = !tall || !mid ? 'phone' : 'index'
  const phoneLayout = layout === 'phone'
  useBackClosesDialog(phoneLayout, onClose)
  const dialogRef = useModalDialog(onClose)

  const [sceneId, setSceneId] = useState(DIALOG_SCENES[0].id)
  const [theme, setTheme] = useState(initialTheme)
  const [picked, setPicked] = useState(null)
  const [check, setCheck] = useState(readCheck)
  const scene = DIALOG_SCENES.find((s) => s.id === sceneId) || DIALOG_SCENES[0]

  // A phone held sideways is wider than the phone layout, so it opens on the tablet one.
  const auto = phoneLayout && mid ? 'tablet' : scene.openOn || (phoneLayout || !wide ? 'phone' : 'desktop')
  const device = DEVICES.find((d) => d.id === (picked || auto)) || DEVICES[2]
  const steps = useMemo(() => stepsAt(device.width), [stepsAt, device.width])

  const { colours, list: colourList, dock: colourDock } = usePreviewColours(colors, { heading, theme, toast })
  const roles = useMemo(() => derivePaletteRoles(colours, { mode: theme }), [colours, theme])
  const extras = useMemo(() => colours.slice(5), [colours])
  const field = inkOnField(roles.primary, { on: roles.onPrimary, text: roles.text, canvas: roles.canvas }).hex
  const vars = useMemo(() => ({
    ...pvVars(roles), '--tsd-on-field': field,
    ...sceneVars(steps, { heading: { stack: heading.stack, weight: heading.weight }, body: { stack: body.stack, weight: body.weight } }),
  }), [roles, field, steps, heading.stack, heading.weight, body.stack, body.weight])

  const { rows, unused } = useMemo(() => resolveJobs(steps, scene.jobs), [steps, scene])
  const legend = useMemo(() => {
    const out = rows.map(({ step, label }) => ({
      key: step.name,
      name: <><b className="tsd-lg-v">{step.name} {trim(step.previewPx)}</b><span className="tsd-lg-j"> {label}</span></>,
      swatch: 'transparent',
    }))
    return out
  }, [rows])
  // "Not used here" is plain text, never a chip: it rides in the footer note (a phone shows it in the Sizes sheet).
  const footerNote = unused.length
    ? <span className="tsd-note-un">Not used here: <b>{unused.join(', ')}</b></span>
    : null

  // Lines the scene's headline (data-headline) takes at this device width, counted from the text's
  // own client rects so a size mark above it never counts.
  const cardRef = useRef(null)
  const [headLines, setHeadLines] = useState(0)
  useLayoutEffect(() => {
    const el = cardRef.current?.querySelector('.tsd-scene [data-headline]')
    if (!el) { setHeadLines(0); return undefined }
    const count = () => {
      const tops = []
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      let h = Infinity
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (n.parentElement?.closest('.tsd-mk')) continue
        const r = document.createRange()
        r.selectNodeContents(n)
        for (const q of r.getClientRects()) { if (q.height > 0) { tops.push(q.top); h = Math.min(h, q.height) } }
      }
      tops.sort((a, b) => a - b)
      let lines = 0
      let last = -Infinity
      for (const t of tops) { if (t - last > h * 0.5) { lines += 1; last = t } }
      setHeadLines(lines)
    }
    count()
    const ro = new ResizeObserver(count)
    ro.observe(el)
    document.fonts?.ready?.then(count)
    return () => ro.disconnect()
  }, [sceneId, device.width, steps, theme, check, heading.stack, body.stack])

  const small = steps.filter((s) => s.previewPx < MIN_TEXT_PX)
  const fitted = steps.some((s) => fitTypePreviewSize(s.previewPx) !== s.previewPx)
  const flag = small.length
    ? { tone: 'error', text: `${small[0].name} is ${trim(small[0].previewPx)} px, under ${MIN_TEXT_PX} px${small.length > 1 ? ` (${small.length - 1} more)` : ''}` }
    : headLines > 2 ? { tone: 'error', text: `The headline takes ${headLines} lines at ${device.width} px` }
      : fitted ? { tone: 'error', text: `Previews fit ${TYPE_PREVIEW_MIN_PX} to ${TYPE_PREVIEW_MAX_PX} px; exports keep the exact scale.` }
        : { tone: 'ok', text: 'Every step is 12 px or more' }

  // Pinning a chip brings the first line set in that step into view (the stage scrolls, nothing
  // else moves). The chip's step is read from its own text; an unpin click is left alone.
  const onPinCapture = (e) => {
    const chip = e.target.closest?.('.ps-lg')
    const name = chip?.querySelector('.tsd-lg-v')?.textContent.split(' ')[0]
    if (!name) return
    window.setTimeout(() => {
      if (chip.isConnected && !chip.classList.contains('is-on')) return
      const line = [...cardRef.current.querySelectorAll('.tsd-scene [data-role]')].find((n) => n.dataset.role === name && n.getClientRects().length)
      const stage = line?.closest('.tp-stage')
      if (!stage) return
      const a = line.getBoundingClientRect()
      const b = stage.getBoundingClientRect()
      if (a.top >= b.top + 8 && a.bottom <= b.bottom - 72) return
      const html = document.documentElement
      const reduced = html.dataset.reducedMotion === 'true' ||
        (html.dataset.reducedMotion !== 'false' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      stage.scrollTo({ top: Math.max(0, stage.scrollTop + a.top - b.top - b.height * 0.25), behavior: reduced ? 'auto' : 'smooth' })
    }, 60)
  }

  const Scene = scene.Scene
  const sceneLayout = device.width >= 1000 ? 'wide' : device.width >= 700 ? 'mid' : 'narrow'
  const node = <Scene steps={steps} vars={vars} theme={theme} marks={check} layout={sceneLayout} roles={roles} extras={extras} />
  const sceneList = DIALOG_SCENES.map(({ id, name, group, line2 }) => ({ id, name, group, line2 }))

  return (
    <div className="tsd" style={{ '--tsd-ground': scene.id === 'kettlebird' ? sceneGround(roles) : roles.canvas }} data-layout={phoneLayout ? 'strip' : 'index'} role="dialog" aria-modal="true" aria-label="Type scale preview"
      tabIndex={-1} ref={dialogRef} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="tsd-card" ref={cardRef} onClickCapture={onPinCapture}>
        <PreviewStage
          title={scene.name}
          onClose={onClose}
          layout={layout}
          scenes={sceneList}
          devices={DEVICES}
          device={device.id}
          onDevice={setPicked}
          subtitle={scene.subtitle}
          renderKey={() => null}
          sceneId={scene.id}
          sceneName={scene.name}
          onScene={(id) => { setSceneId(id); setPicked(null) }}
          theme={theme}
          onTheme={setTheme}
          checkLabel="Check sizes"
          traceOnCheck={false}
          pinSetsCheck={false}
          flagShort="Steps 12 px+"
          check={check}
          onCheckChange={(on) => { setCheck(on); writeCheck(on) }}
          panes={[{ key: 'one', node }]}
          viewport={{ width: device.width, height: device.id === 'phone' ? 700 : 800 }}
          fill
          railHeading="Scenes"
          legendTitle="Steps in this scene"
          legendLabel="Sizes"
          legend={legend}
          flag={flag}
          footerNote={footerNote}
          note={NOTE}
          extra={colourList}
          dockAction={colourDock}
        />
      </div>
    </div>
  )
}
