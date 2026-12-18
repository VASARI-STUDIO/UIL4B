// The Type Scale's preview dialog, on the shared PreviewStage frame (index layout from 768px, the
// phone layout below). Scenes are set on the user's live scale at the chosen device's width and
// painted with the palette's roles. "Check sizes" draws size marks in the scene margin; the legend
// lists the steps the open scene uses and pinning one outlines every line set in it.
import { useMemo, useState } from 'react'
import PreviewStage from '../PreviewStage.jsx'
import useMediaQuery from '../../../hooks/useMediaQuery'
import useModalDialog from '../../../hooks/useModalDialog'
import useBackClosesDialog from '../../../hooks/useBackClosesDialog'
import { derivePaletteRoles, pvVars, inkOnField } from '../../../utils/palettePreviewRoles.js'
import { defaultPaletteBoard } from '../../../utils/paletteDefaults.js'
import { fitTypePreviewSize, TYPE_PREVIEW_MAX_PX, TYPE_PREVIEW_MIN_PX } from '../../../utils/typeScalePreview.js'
import { DIALOG_SCENES } from './scenes/index.js'
import { resolveJobs, sceneVars, trim } from './scenes/common.jsx'
import { MIN_TEXT_PX } from './flags.js'
import '../../../styles/tool-previews/type-scale-dialog.css'

const DEVICES = [
  { id: 'phone', label: 'Phone', width: 390 },
  { id: 'tablet', label: 'Tablet', width: 768 },
  { id: 'desktop', label: 'Desktop', width: 1280 },
]
const NOTE = 'Sample content. Every brand here is made up.'
const KEY = 'tsd-check-sizes'
// The palette Palette Builder falls back to when nothing is saved.
const FALLBACK = defaultPaletteBoard(() => []).colors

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
 */
export default function TypeScalePreviewDialog({ stepsAt, colors, initialTheme = 'light', heading, body, onClose }) {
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

  const auto = scene.openOn || (phoneLayout || !wide ? 'phone' : 'desktop')
  const device = DEVICES.find((d) => d.id === (picked || auto)) || DEVICES[2]
  const steps = useMemo(() => stepsAt(device.width), [stepsAt, device.width])

  const palette = (colors || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c))
  const paletteKey = palette.join(',')
  const roles = useMemo(() => derivePaletteRoles(paletteKey.split(',').length >= 2 ? paletteKey.split(',') : FALLBACK, { mode: theme }), [paletteKey, theme])
  const field = inkOnField(roles.primary, { on: roles.onPrimary, text: roles.text, canvas: roles.canvas }).hex
  const vars = useMemo(() => ({
    ...pvVars(roles), '--tsd-on-field': field,
    ...sceneVars(steps, { heading: { stack: heading.stack, weight: heading.weight }, body: { stack: body.stack, weight: body.weight } }),
  }), [roles, field, steps, heading.stack, heading.weight, body.stack, body.weight])

  const { rows, unused } = useMemo(() => resolveJobs(steps, scene.jobs), [steps, scene])
  const legend = useMemo(() => {
    const out = rows.map(({ step, label }) => ({
      key: step.name,
      name: <><b className="tsd-lg-v">{step.name} {trim(step.previewPx)}</b> {label}</>,
      swatch: 'transparent',
    }))
    if (unused.length) out.push({ key: 'unused', name: <>Not used here: <b className="tsd-lg-v tsd-un">{unused.join(', ')}</b></>, swatch: 'transparent' })
    return out
  }, [rows, unused])

  const small = steps.filter((s) => s.previewPx < MIN_TEXT_PX)
  const fitted = steps.some((s) => fitTypePreviewSize(s.previewPx) !== s.previewPx)
  const flag = small.length
    ? { tone: 'error', text: `${small[0].name} is ${trim(small[0].previewPx)} px, under ${MIN_TEXT_PX} px${small.length > 1 ? ` (${small.length - 1} more)` : ''}` }
    : fitted ? { tone: 'error', text: `Previews fit ${TYPE_PREVIEW_MIN_PX} to ${TYPE_PREVIEW_MAX_PX} px; exports keep the exact scale.` }
      : { tone: 'ok', text: 'Every step is 12 px or more' }

  const Scene = scene.Scene
  const sceneLayout = device.width >= 1000 ? 'wide' : device.width >= 700 ? 'mid' : 'narrow'
  const node = <Scene steps={steps} vars={vars} theme={theme} marks={check} layout={sceneLayout} />
  const sceneList = DIALOG_SCENES.map(({ id, name, group, line2 }) => ({ id, name, group, line2 }))

  return (
    <div className="tsd" data-layout={phoneLayout ? 'strip' : 'index'} role="dialog" aria-modal="true" aria-label="Type scale preview"
      tabIndex={-1} ref={dialogRef} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="tsd-card">
        <PreviewStage
          title="Preview"
          onClose={onClose}
          layout={layout}
          scenes={sceneList}
          devices={DEVICES}
          device={device.id}
          onDevice={setPicked}
          subtitle={scene.subtitle}
          renderKey={() => <span className="ps-key-art tsd-key" aria-hidden="true" style={{ background: roles.canvas }}><i style={{ background: roles.text }} /><i style={{ background: roles.primary }} /></span>}
          sceneId={scene.id}
          sceneName={scene.name}
          onScene={(id) => { setSceneId(id); setPicked(null) }}
          theme={theme}
          onTheme={setTheme}
          checkLabel="Check sizes"
          traceOnCheck={false}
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
          note={NOTE}
        />
      </div>
    </div>
  )
}
