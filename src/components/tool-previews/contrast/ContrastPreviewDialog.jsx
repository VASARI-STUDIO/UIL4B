// The Contrast checker's preview dialog, on the shared PreviewStage frame (index layout from 768px,
// the phone layout below). The pair is painted exactly as the page has it and never corrected;
// Light and Dark paint only the scene's neutral surroundings. "Show parts" outlines, in place, each
// part that fails its threshold; the legend gives the pair's ratio, then pass or fail per job, and
// pinning a chip outlines every element doing that job.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import PreviewStage from '../PreviewStage.jsx'
import useMediaQuery from '../../../hooks/useMediaQuery'
import useModalDialog from '../../../hooks/useModalDialog'
import useBackClosesDialog from '../../../hooks/useBackClosesDialog'
import { slotColours, tokens as paletteRoleTokens } from '../palette/tokens.js'
import { TextScene, FormScene, chromeFor } from './scenes.jsx'
import { SignupScene, PricingScene, AlertScene } from './scenes/DialogScenes.jsx'
import { SCENE_FONTS } from './scenes/sceneParts.js'
import { JOBS, TEXT_JOBS, FORM_JOBS, legendRows, sceneFlag } from './dialogChecks.js'
import '../../../styles/tool-previews/contrast-dialog.css'
import '../../../styles/tool-previews/contrast-dialog-pages.css'

const DEVICES = [
  { id: 'phone', label: 'Phone', width: 390 },
  { id: 'tablet', label: 'Tablet', width: 768 },
  { id: 'desktop', label: 'Desktop', width: 1280 },
]
const NOTE = 'Sample content. Every brand here is made up.'
const KEY = 'ctd-show-parts'
const PRODUCT_GROUP = 'Real screens'
const PLAIN_GROUP = 'Plain pages'

const SCENES = [
  { id: 'signup', name: 'Sign-up', subtitle: 'Moonah Point', group: PRODUCT_GROUP, line2: 'Labels, errors, focus ring', Scene: SignupScene, jobs: [JOBS.body, JOBS.large, JOBS.ui] },
  { id: 'pricing', name: 'Pricing', subtitle: 'Bluedoor Rooms', group: PRODUCT_GROUP, line2: 'Small rows, figures', Scene: PricingScene, jobs: [JOBS.body, JOBS.large, JOBS.ui] },
  { id: 'alert', name: 'Alert', subtitle: 'Understorey', group: PRODUCT_GROUP, line2: 'Alert, toast, icons', Scene: AlertScene, jobs: [JOBS.body, JOBS.large, JOBS.ui] },
  { id: 'text', name: 'Text', subtitle: 'Article', group: PLAIN_GROUP, line2: 'Sizes', Scene: TextScene, jobs: TEXT_JOBS, reused: true, brand: { name: 'Saltbush Review', crumb: 'Essays' } },
  { id: 'form', name: 'Form', subtitle: 'Settings form', group: PLAIN_GROUP, line2: 'Edges and ring', Scene: FormScene, jobs: FORM_JOBS, reused: true, brand: { name: 'Kestrel Print', crumb: 'Settings', side: ['Overview', 'Orders', 'Artwork', 'Customers', 'Settings'], current: 'Settings' } },
]

const readCheck = () => { try { return sessionStorage.getItem(KEY) === '1' } catch { return false } }
const writeCheck = (on) => { try { sessionStorage.setItem(KEY, on ? '1' : '0') } catch { /* private mode */ } }

/** Tags the reused scenes' pair surfaces so the "Pair" chip has something to outline. */
function PairSurface({ children }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    ref.current?.querySelectorAll('.cs-cell').forEach((n) => { if (!n.dataset.role) n.dataset.role = 'pair' })
  })
  return <div ref={ref} className="ctd-pair-host">{children}</div>
}

/**
 * @param {object} props
 * @param {string} props.fg the text colour, as the page has it
 * @param {string} props.bg the background colour, as the page has it
 * @param {number} props.ratio the unrounded contrast ratio of the pair
 * @param {'light'|'dark'} props.initialTheme
 * @param {string[]|null} [props.paletteColors] the project's palette when the surroundings should use it
 * @param {() => void} props.onClose
 */
export default function ContrastPreviewDialog({ fg, bg, ratio, initialTheme = 'light', paletteColors = null, onClose }) {
  const wide = useMediaQuery('(min-width: 1024px)')
  const mid = useMediaQuery('(min-width: 768px)')
  const tall = useMediaQuery('(min-height: 500px)')
  const layout = !tall || !mid ? 'phone' : 'index'
  const phoneLayout = layout === 'phone'
  useBackClosesDialog(phoneLayout, onClose)
  const dialogRef = useModalDialog(onClose)
  // The pages' faces start loading as the dialog opens, so no scene waits on a font when it is picked.
  useEffect(() => { SCENE_FONTS.forEach((f) => document.fonts?.load(f).catch(() => {})) }, [])

  const [sceneId, setSceneId] = useState(SCENES[0].id)
  const [theme, setTheme] = useState(initialTheme)
  const [picked, setPicked] = useState(null)
  const [check, setCheck] = useState(readCheck)
  const scene = SCENES.find((s) => s.id === sceneId) || SCENES[0]

  const auto = phoneLayout || !wide ? 'phone' : 'desktop'
  const device = DEVICES.find((d) => d.id === (picked || auto)) || DEVICES[2]
  const narrow = device.width < 700
  const chrome = useMemo(
    () => chromeFor(theme, paletteColors ? paletteRoleTokens(slotColours(paletteColors), theme === 'dark') : null),
    [theme, paletteColors],
  )

  const legend = useMemo(() => legendRows(scene.jobs, ratio).map((r) => ({
    key: r.key,
    name: (
      <span className="ctd-lg" data-key={r.key}>
        <span className="ctd-lg-n">{r.label}</span>{' '}
        <span className="ctd-lg-v">{r.text}</span>
        {r.pass !== null && <span className="ctd-lg-j"> · <span className={r.pass ? 'ctd-lg-p' : 'ctd-lg-f'}>{r.pass ? 'Passes' : 'Fails'}</span></span>}
      </span>
    ),
    swatch: 'transparent',
  })), [scene, ratio])
  const flagFull = useMemo(() => sceneFlag(scene.jobs, ratio), [scene, ratio])
  // From 768 to 1023 the footer is one row: a short flag on screen, the full sentence kept for
  // screen readers and the title.
  const flag = !phoneLayout && !wide && flagFull.short
    ? { ...flagFull, text: (<span title={flagFull.text}><span className="ctd-flag-short" aria-hidden="true">{flagFull.short}</span><span className="ctd-flag-full">{flagFull.text}</span></span>) }
    : flagFull

  // Pinning a chip brings the first element doing that job into view (the stage scrolls, nothing
  // else moves). The chip's job is read from its own data-key; an unpin click is left alone.
  const cardRef = useRef(null)
  const onPinCapture = (e) => {
    const chip = e.target.closest?.('.ps-lg')
    const key = chip?.querySelector('[data-key]')?.dataset.key
    if (!key) return
    window.setTimeout(() => {
      if (chip.isConnected && !chip.classList.contains('is-on')) return
      const el = [...cardRef.current.querySelectorAll('.tp-viewport [data-role]')].find((n) => n.dataset.role.split(' ').includes(key) && n.getClientRects().length)
      const stage = el?.closest('.tp-stage')
      if (!stage) return
      const a = el.getBoundingClientRect()
      const b = stage.getBoundingClientRect()
      if (a.top >= b.top + 8 && a.bottom <= b.bottom - 72) return
      const html = document.documentElement
      const reduced = html.dataset.reducedMotion === 'true' ||
        (html.dataset.reducedMotion !== 'false' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      stage.scrollTo({ top: Math.max(0, stage.scrollTop + a.top - b.top - b.height * 0.25), behavior: reduced ? 'auto' : 'smooth' })
    }, 60)
  }

  const Scene = scene.Scene
  const node = scene.reused
    ? <PairSurface><Scene fg={fg} bg={bg} ratio={ratio} theme={theme} check={check} phone={narrow} chrome={chrome} brand={scene.brand} /></PairSurface>
    : <Scene fg={fg} bg={bg} ratio={ratio} theme={theme} check={check} narrow={narrow} chrome={chrome} />
  const sceneList = SCENES.map(({ id, name, group, line2 }) => ({ id, name, group, line2 }))

  return (
    <div className="ctd" style={{ '--ctd-ground': chrome.bg, '--ctd-ink': chrome.ink }} data-theme={theme} data-layout={phoneLayout ? 'strip' : 'index'} role="dialog" aria-modal="true" aria-label="Contrast preview"
      tabIndex={-1} ref={dialogRef} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="ctd-card" ref={cardRef} onClickCapture={onPinCapture}>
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
          onScene={setSceneId}
          theme={theme}
          onTheme={setTheme}
          checkLabel="Show parts"
          traceOnCheck={false}
          check={check}
          onCheckChange={(on) => { setCheck(on); writeCheck(on) }}
          panes={[{ key: 'one', node }]}
          viewport={{ width: device.width, height: device.id === 'phone' ? 700 : 800 }}
          fill
          railHeading="Scenes"
          legendTitle="Parts in this scene"
          legendLabel="Pair"
          legend={legend}
          flag={flag}
          note={NOTE}
        />
      </div>
    </div>
  )
}
