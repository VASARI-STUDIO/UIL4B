// The Contrast checker's preview dialog, on the shared PreviewStage frame (index layout from 768px,
// the phone layout below). The pair is painted exactly as the page has it and never corrected;
// Light and Dark paint only the scene's neutral surroundings. "Show parts" outlines, in place, one
// kind of part at a time, a failing kind first; the legend says which kind, what it needs and whether
// it passes, and choosing another kind there moves the outlines to it.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import PreviewStage from '../PreviewStage.jsx'
import useMediaQuery from '../../../hooks/useMediaQuery'
import useModalDialog from '../../../hooks/useModalDialog'
import useBackClosesDialog from '../../../hooks/useBackClosesDialog'
import { slotColours, tokens as paletteRoleTokens } from '../palette/tokens.js'
import { chromeFor } from './scenes.jsx'
import { SignupScene, PricingScene, AlertScene, TextPageScene, FormPageScene } from './scenes/DialogScenes.jsx'
import { loadSceneFonts, SCENE_FONTS } from './scenes/sceneParts.js'
import useOpeningView from './useOpeningView.js'
import ToolIcon from '../../tool/ToolIcon'
import { JOBS, TEXT_JOBS, FORM_JOBS, legendRows, sceneFlag, jobFlag } from './dialogChecks.js'
import { ratioLabel } from './checks.js'
import { contrastRatio } from '../../../utils/colors'
import '../../../styles/tool-previews/contrast-dialog.css'
import '../../../styles/tool-previews/contrast-dialog-pages.css'

const DEVICES = [
  { id: 'phone', label: 'Phone', width: 390 },
  { id: 'tablet', label: 'Tablet', width: 768 },
  { id: 'desktop', label: 'Desktop', width: 1280 },
]
// A phone a little wider than the page fills with it; past PHONE_MAX the page sits in the middle.
const PHONE_MAX = 480
const onResize = (fn) => { window.addEventListener('resize', fn); return () => window.removeEventListener('resize', fn) }
const windowWidth = () => window.innerWidth
const NOTE = 'Branding projects. Sample content.'
const KEY = 'ctd-show-parts'
const WAIT = 900 // the longest a scene is held back for its type and photo
const PRODUCT_GROUP = 'Product screens'
const PLAIN_GROUP = 'Plain pages'

const SCENES = [
  { id: 'signup', name: 'Sign-up', subtitle: 'Moonah Point', group: PRODUCT_GROUP, line2: 'Labels, errors, focus ring', Scene: SignupScene, jobs: [JOBS.body, JOBS.large, JOBS.ui] },
  { id: 'pricing', name: 'Pricing', subtitle: 'Bluedoor Rooms', group: PRODUCT_GROUP, line2: 'Small rows, figures', Scene: PricingScene, jobs: [JOBS.body, JOBS.large, JOBS.ui] },
  { id: 'alert', name: 'Alert', subtitle: 'Understorey', group: PRODUCT_GROUP, line2: 'Alert, toast, icons', Scene: AlertScene, jobs: [JOBS.body, JOBS.large, JOBS.ui] },
  { id: 'text', name: 'Text', subtitle: 'Saltbush Review', group: PLAIN_GROUP, line2: 'Sizes', Scene: TextPageScene, jobs: TEXT_JOBS },
  { id: 'form', name: 'Form', subtitle: 'Ledgerly', group: PLAIN_GROUP, line2: 'Edges and ring', Scene: FormPageScene, jobs: FORM_JOBS },
]

// The outline is drawn on the pair's own background, so its colour is picked against that: the
// verdict's green or red where one reads there, else black or white.
const outlineOn = (bg, key) => ['light', 'dark'].map((t) => chromeFor(t)[key]).find((c) => contrastRatio(c, bg) >= 3) ||
  (contrastRatio('#0F0F10', bg) >= 4.5 ? '#0F0F10' : '#FFFFFF')

const readCheck = () => { try { return sessionStorage.getItem(KEY) === '1' } catch { return false } }
const writeCheck = (on) => { try { sessionStorage.setItem(KEY, on ? '1' : '0') } catch { /* private mode */ } }

/**
 * @param {object} props
 * @param {string} props.fg the text colour, as the page has it
 * @param {string} props.bg the background colour, as the page has it
 * @param {number} props.ratio the unrounded contrast ratio of the pair
 * @param {'light'|'dark'} props.initialTheme
 * @param {string[]|null} [props.paletteColors] the project's palette when the surroundings should use it
 * @param {boolean} [props.large] the reader's text is enlarged: the header then needs the phone layout's width
 * @param {() => void} props.onClose
 */
export default function ContrastPreviewDialog({ fg, bg, ratio, initialTheme = 'light', paletteColors = null, large = false, onClose }) {
  const wide = useMediaQuery('(min-width: 1024px)')
  const mid = useMediaQuery('(min-width: 768px)')
  const roomy = useMediaQuery('(min-width: 1280px)')
  const tall = useMediaQuery('(min-height: 500px)')
  const layout = !tall || !mid || large ? 'phone' : 'index'
  const phoneLayout = layout === 'phone'
  useBackClosesDialog(true, onClose)
  const dialogRef = useModalDialog(onClose)
  // The pages' faces start loading as the dialog opens, so no scene waits on a font when it is picked.
  useEffect(() => { loadSceneFonts() }, [])

  const [sceneId, setSceneId] = useState(SCENES[0].id)
  const [theme, setTheme] = useState(initialTheme)
  const [picked, setPicked] = useState(null)
  const [check, setCheck] = useState(readCheck)
  const scene = SCENES.find((s) => s.id === sceneId) || SCENES[0]

  // Each window opens on the device it can show near its real size.
  const auto = phoneLayout || !wide ? 'phone' : roomy ? 'desktop' : 'tablet'
  const device = DEVICES.find((d) => d.id === (picked || auto)) || DEVICES[2]
  const narrow = device.width < 700
  const across = useSyncExternalStore(onResize, windowWidth)
  const pageWidth = phoneLayout && narrow && across > device.width && across <= PHONE_MAX ? across : device.width
  const chrome = useMemo(
    () => chromeFor(theme, paletteColors ? paletteRoleTokens(slotColours(paletteColors), theme === 'dark') : null),
    [theme, paletteColors],
  )

  const legend = useMemo(() => legendRows(scene.jobs, ratio).map((r, i, all) => ({
    key: r.key,
    hug: !['ui', 'edge'].includes(r.key),
    lead: !r.pass && all.findIndex((x) => !x.pass) === i,
    flag: jobFlag(scene.jobs[i], ratio),
    name: (
      <span className="ctd-lg" data-key={r.key}>
        <span className="ctd-lg-n">{r.label}</span>{' '}
        <span className="ctd-lg-v"><span className="ctd-lg-verb">{r.verb} </span>{r.text}</span>
        <span className={r.pass ? 'ctd-lg-j ctd-lg-p' : 'ctd-lg-j ctd-lg-f'}><ToolIcon name={r.pass ? 'check-circle' : 'x-circle'} size={16} />{r.pass ? 'Pass' : 'Fail'}</span>
      </span>
    ),
    swatch: 'transparent',
  })), [scene, ratio])
  const flagFull = useMemo(() => sceneFlag(scene.jobs, ratio), [scene, ratio])
  // From 768 to 1023 a mixed result is long, so it is short on screen, with the full sentence kept
  // for screen readers and the title.
  const flag = roomy && !phoneLayout ? { ...flagFull, text: flagFull.brief } : !phoneLayout && !wide && !flagFull.icon
    ? { ...flagFull, text: (<span title={flagFull.text}><span className="ctd-flag-short" aria-hidden="true">{flagFull.brief}</span><span className="ctd-flag-full">{flagFull.text}</span></span>) }
    : flagFull

  // Pinning a chip brings the first element doing that job into view (the stage scrolls, nothing
  // else moves). The chip's job is read from its own data-key; an unpin click is left alone.
  const cardRef = useRef(null)
  const held = useOpeningView(cardRef, `${layout} ${scene.id} ${device.id}`)
  // A scene shows once its type and photo are in, so it never appears half drawn and then moves.
  useLayoutEffect(() => {
    const card = cardRef.current
    const photos = [...card.querySelectorAll('.tp-viewport img')]
    if (photos.every((i) => i.complete) && SCENE_FONTS.every((f) => document.fonts?.check(f) ?? true)) return undefined
    card.dataset.waiting = ''
    const show = () => { delete card.dataset.waiting }
    const timer = window.setTimeout(show, WAIT)
    let live = true
    Promise.all([loadSceneFonts(), ...photos.map((i) => i.decode().catch(() => {}))]).then(() => { if (live) show() })
    return () => { live = false; window.clearTimeout(timer); show() }
  }, [scene.id, device.id, layout])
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
  const node = <Scene fg={fg} bg={bg} ratio={ratio} theme={theme} narrow={narrow} />
  const sceneList = SCENES.map(({ id, name, group, line2 }) => ({ id, name, group, line2 }))

  return (
    <div className="ctd" style={{ '--ctd-ground': chrome.bg, '--ctd-ink': chrome.ink, '--ctd-page': bg, '--ctd-ok': outlineOn(bg, 'ok'), '--ctd-err': outlineOn(bg, 'err') }} data-theme={theme} data-layout={phoneLayout ? 'strip' : 'index'} data-all-fail={flagFull.icon ? '' : undefined} role="dialog" aria-modal="true" aria-label="Contrast preview"
      tabIndex={-1} ref={dialogRef} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="ctd-card" ref={cardRef} onClickCapture={onPinCapture}>
        <PreviewStage
          title={scene.name}
          phoneTitle="Preview"
          themeLabel="Surround"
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
          pinHolds
          ringsEnd={held}
          check={check}
          onCheckChange={(on) => { setCheck(on); writeCheck(on) }}
          panes={[{ key: 'one', node }]}
          viewport={{ width: pageWidth, height: device.id === 'phone' ? 700 : 800 }}
          fill
          railHeading="Scenes"
          legendTitle={phoneLayout ? `Parts in this scene, ${ratioLabel(ratio)}` : 'Parts in this scene'}
          legendButton={roomy ? undefined : `${legend.length} parts checked`}
          legendLabel="Parts"
          legendCloseLabel="Close parts"
          legend={legend}
          flag={flag}
          flagShort={flagFull.text}
          footerNote={phoneLayout ? 'Tap a part to outline it. Tap it again to clear.' : undefined}
          note={NOTE}
          noteWithScenes
          moreBand
        />
      </div>
    </div>
  )
}
