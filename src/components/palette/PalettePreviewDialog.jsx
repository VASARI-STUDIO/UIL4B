// The Palette Builder's preview dialog, on the shared PreviewStage frame: three scenes (App screen,
// Web page, Social card) painted with the palette, a scene Light/Dark switch, a "Show roles" trace
// and a legend with true ratios. Layout by size: the index layout from 768px (scene list left;
// a key rail under 1024px), and a
// full-screen phone sheet below that (or under 500px tall). The dialog owns the modal contract
// (useModalDialog); the phone sheet is closed by the system Back button.
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import PreviewStage from '../tool-previews/PreviewStage.jsx'
import { PALETTE_SCENES, CARD_PHONE } from '../tool-previews/palette/scenes.jsx'
import ProSceneCover, { ProSceneFrame, ProSceneKey } from '../tool-previews/ProScene.jsx'
import SceneKey from '../tool-previews/palette/SceneKey.jsx'
import { legendFromRoles, worstText, liftNote } from '../tool-previews/palette/legendFromRoles.js'
import { slotColours, tokens, legendEntries, worstColour } from '../tool-previews/palette/tokens.js'
import useProScene from '../../hooks/useProScene'
import useMediaQuery from '../../hooks/useMediaQuery'
import useModalDialog from '../../hooks/useModalDialog'
import useBackClosesDialog from '../../hooks/useBackClosesDialog'
import { DEFAULT_SCENE, PRO_PREVIEW_SCENES, sceneById } from '../../data/palettePreviewScenes'
import { derivePaletteRoles } from '../../utils/palettePreviewRoles'
import { simCvd } from '../../utils/colors'
import '../../styles/pages/palette-preview-dialog.css'

const onResize = (fn) => { window.addEventListener('resize', fn); return () => window.removeEventListener('resize', fn) }

const DEVICES = [{ id: 'desktop', label: 'Desktop' }, { id: 'phone', label: 'Phone' }]
const NOTE = 'Sample content is UI L4B’s own. Every ratio is worked out from your colours.'
const NOTE_BRAND = ' Every ratio is worked out from your colours.'

/**
 * @param {object} props
 * @param {{mode: 'light'|'dark', scene: string, compare: object|null}} props.preview
 * @param {(patch: object) => void} props.onChange merges a patch into `preview`
 * @param {() => void} props.onClose
 * @param {string[]} props.colors the palette, in slot order
 * @param {string} props.vision a colour-vision mode id; 'normal' paints as is
 * @param {string} props.visionLabel
 * @param {() => void} props.onResetVision
 * @param {() => void} props.onUse applies the compared palette
 */
export default function PalettePreviewDialog({ preview, onChange, onClose, colors, vision, visionLabel, onResetVision, isPro = false, planKnown = false, onUse }) {
  const wide = useMediaQuery('(min-width: 1024px)')
  const mid = useMediaQuery('(min-width: 768px)')
  const tall = useMediaQuery('(min-height: 500px)')
  const layout = !tall || !mid ? 'phone' : 'index'
  useBackClosesDialog(layout === 'phone', onClose)
  const dialogRef = useModalDialog(onClose)

  const { mode, compare } = preview
  // A Pro scene is a page of its own, sent by the server (ProScene.jsx). Two of them side by side is
  // more than a phone should draw, so a comparison shows the free scenes only.
  const opened = sceneById(preview.scene)
  const pro = opened.pro && !compare ? opened : null
  const proScene = useProScene(pro)
  const scene = pro || PALETTE_SCENES.find((s) => s.id === opened.id) || PALETTE_SCENES.find((s) => s.id === DEFAULT_SCENE)
  const dark = mode === 'dark'
  const phone = layout === 'phone'
  const screenWidth = useSyncExternalStore(onResize, () => window.innerWidth)

  const paint = (list) => tokens(slotColours(vision === 'normal' ? list : list.map((c) => simCvd(c, vision))), dark)
  const t = useMemo(() => paint(colors), [colors, vision, dark]) // eslint-disable-line react-hooks/exhaustive-deps
  const compareColors = compare?.colors
  const t2 = useMemo(() => (compareColors ? paint(compareColors) : null), [compareColors, vision, dark]) // eslint-disable-line react-hooks/exhaustive-deps

  // Scenes that set `usesRoles` paint from derivePaletteRoles (the Kettlebird site); the older three
  // read `t`. The legend and the text flag follow whichever the open scene paints from.
  const fromRoles = Boolean(scene.usesRoles)
  const seen = (list) => (vision === 'normal' ? list : list.map((c) => simCvd(c, vision)))
  const roles = useMemo(() => (fromRoles ? derivePaletteRoles(seen(colors), { mode }) : null), [fromRoles, colors, vision, mode]) // eslint-disable-line react-hooks/exhaustive-deps
  const roles2 = useMemo(() => (fromRoles && compareColors ? derivePaletteRoles(seen(compareColors), { mode }) : null), [fromRoles, compareColors, vision, mode]) // eslint-disable-line react-hooks/exhaustive-deps
  const extras = useMemo(() => seen(colors).slice(5), [colors, vision]) // eslint-disable-line react-hooks/exhaustive-deps
  const extras2 = useMemo(() => (compareColors ? seen(compareColors).slice(5) : []), [compareColors, vision]) // eslint-disable-line react-hooks/exhaustive-deps

  const painted = useMemo(() => (roles && scene.painted ? scene.painted(roles, extras) : {}), [roles, scene, extras])
  // From 768px each chip says what it paints in the open scene, and the roles the scene does not use
  // come last, so the one-row legend folds those into "+N more" first.
  const legend = useMemo(() => {
    const all = roles ? legendFromRoles(roles, {}, extras, painted) : [
      ...legendEntries(t).map((r) => ({ ...r, hex: r.colour })),
      { key: 'status', name: 'Status, 3', tagName: 'Status', swatch: `conic-gradient(${t.ok} 0 33%, ${t.warn} 0 66%, ${t.err} 0)` },
    ]
    // `painted.also` names a use that falls to a different role from one palette to the next.
    const withWhere = all.map((r) => ({ ...r, where: [painted.also?.[r.key], scene.where?.[r.key]].filter(Boolean).join(', ') || undefined }))
    if (phone) return withWhere // the Colours sheet lists every role, in order, with its where-text
    const used = (r) => (r.where === 'not used here' ? 1 : 0)
    return withWhere.sort((a, b) => used(a) - used(b))
  }, [t, roles, phone, scene, extras, painted])
  const worst = roles ? worstText(roles, scene.textRoles, extras, painted) : worstColour(t)
  // When the scene lifts Primary to read as text, the flag (what is painted) still passes. The footer gets a
  // short marker; the full line, with the as-picked ratio, sits with the chips (the rail, the phone Colours
  // sheet) so the one-row footer and the 44px phone info row never grow.
  const lift = roles ? liftNote(roles, scene, painted) : null
  const flag = worst.fails ? (worst.sentence || `${worst.name} ${worst.text} as text`) : { tone: 'ok', text: lift ? 'Primary lifted for text' : 'Brand colours pass as text' }
  const note = fromRoles ? <>{scene.note || 'Branding project: Kettlebird. Sample content.'}{NOTE_BRAND}<span role="status" className="pvd-lift">{lift}</span></> : NOTE

  // Device: the web scenes have a 390 layout as well as the 1280 one. `preview.device` is 'auto'
  // (Phone below 1024), 'desktop' or 'phone'. The card has no device switch: it is a fixed 1200 by 630
  // image, and a 4:5 image (CARD_PHONE) wherever the web scenes would show Phone, so the frame keeps
  // its width on a scene switch.
  // A `desktopOnly` scene (the orders dashboard) has no Device switch either: it shows its width as text and
  // follows the card's rule, its 390 layout wherever the web scenes would show Phone.
  // A `fixed` scene (the poster and the post) is one sheet at one size: no switch, never the 390 layout, and it names its medium.
  const fixed = Boolean(scene.fixed)
  const noSwitch = scene.id === 'card' || Boolean(scene.desktopOnly) || fixed
  const hasDevices = !noSwitch && !compare
  const pref = preview.device || 'auto'
  const webPhone = pref === 'phone' || (pref === 'auto' && !wide)
  const devicePhone = hasDevices ? webPhone : (noSwitch && !compare ? (webPhone || phone) : phone)
  // A Pro scene has no height of its own: it fills the stage. On a phone it (and a `wholeScreen` scene) is as wide as the screen, so nothing
  // is left empty beside it when the phone is held sideways; choosing Phone there keeps the 390 layout.
  // On a small computer screen a `wholeScreen` scene lays itself out narrower, rather than being shrunk until its words are too small.
  const proPhone = phone && (pref === 'auto' || screenWidth < 600) ? Math.max(390, screenWidth) : 390
  const viewport = pro ? { width: devicePhone ? proPhone : pro.width, height: 1 } : fixed ? { width: scene.width, height: scene.height } : scene.id === 'card' && devicePhone ? CARD_PHONE : devicePhone ? { width: scene.wholeScreen ? proPhone : 390, height: 700 } : { width: scene.wholeScreen && screenWidth < 1200 ? 760 : scene.width, height: scene.height }
  const cardPhoneSize = `${CARD_PHONE.width} × ${CARD_PHONE.height}`
  // Every place the card shows its size (list hint, second line, subtitle) reads the phone size on a phone.
  const cardPhone = phone || (!compare && webPhone)
  const sceneList = cardPhone
    ? PALETTE_SCENES.map((s) => (s.id === 'card' ? { ...s, hint: cardPhoneSize, line2: cardPhoneSize, subtitle: `Social card, ${cardPhoneSize}` } : s))
    : PALETTE_SCENES
  const mark = !planKnown ? 'wait' : isPro ? undefined : 'locked'
  const allScenes = compare ? sceneList : [...sceneList, ...PRO_PREVIEW_SCENES.map((s) => ({ ...s, mark: s.id === pro?.id && proScene.state === 'ready' ? undefined : mark }))]
  const Scene = scene.Scene
  const theme = dark ? 'dark' : 'light'
  // Not now goes back to the free scene. The button it was on is gone, so focus goes to that scene's row, or to the scene picker on a phone.
  const dismissed = useRef(false)
  const dismissPro = useCallback(() => { dismissed.current = true; onChange({ scene: DEFAULT_SCENE }) }, [onChange])
  useEffect(() => {
    if (!dismissed.current || pro) return
    dismissed.current = false
    const box = dialogRef.current
    const next = [...(box?.querySelectorAll('.ps-list [aria-selected="true"], .ps-pick') || [])].find((el) => el.getClientRects().length)
    ;(next || box)?.focus()
  }, [pro, dialogRef])
  const panes = pro
    ? [{ key: 'pro', node: <ProSceneFrame scene={pro} html={proScene.html} colors={Object.values(slotColours(seen(colors)))} theme={theme} onEscape={onClose} /> }]
    : compare
    ? [
      { key: 'a', label: 'Current', node: <Scene t={t} roles={roles} extras={extras} theme={theme} phone={false} /> },
      { key: 'b', label: compare.label, node: <Scene t={t2} roles={roles2} extras={extras2} theme={theme} phone={false} /> },
    ]
    : [{ key: 'one', node: <Scene t={t} roles={roles} extras={extras} theme={theme} phone={devicePhone} eager={scene.id === DEFAULT_SCENE} /> }]

  return (
    <div
      className="plb-modal plb-modal--preview"
      data-layout={phone ? 'strip' : 'index'}
      role="dialog"
      aria-modal="true"
      aria-label="Palette preview"
      tabIndex={-1}
      ref={dialogRef}
      onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="plb-modal-card plb-modal-card--preview">
        {vision !== 'normal' && (
          <div className="pvd-vision" role="status">
            <span>Seeing it as: <b>{visionLabel}</b></span>
            <button type="button" className="pvd-link" onClick={onResetVision}>Normal</button>
          </div>
        )}
        <PreviewStage
          title={compare ? 'Compare palettes' : 'Preview'}
          onClose={onClose}
          layout={layout}
          scenes={allScenes}
          cover={pro && proScene.state !== 'ready' ? <ProSceneCover scene={pro} state={proScene.state} colors={Object.values(slotColours(seen(colors)))} onRetry={proScene.retry} onDismiss={dismissPro} /> : undefined}
          devices={hasDevices && (!pro || proScene.state === 'ready') ? DEVICES : undefined}
          phoneFrame={noSwitch && !compare && !fixed}
          device={devicePhone ? 'phone' : 'desktop'}
          onDevice={(d) => onChange({ device: d })}
          medium={fixed ? scene.medium : scene.id === 'card' ? (devicePhone ? cardPhoneSize : '1200 × 630') : scene.desktopOnly ? `${viewport.width} px` : undefined}
          subtitle={scene.id === 'card' && devicePhone ? `Social card, ${cardPhoneSize}` : scene.subtitle}
          renderKey={(s) => (s.pro ? <ProSceneKey art={s.art} colors={Object.values(slotColours(seen(colors)))} /> : <SceneKey id={s.id} t={t} />)}
          sceneId={scene.id}
          sceneName={scene.name}
          onScene={(id) => onChange({ scene: id })}
          theme={mode}
          onTheme={(m) => onChange({ mode: m })}
          checkLabel={pro ? '' : 'Show roles'}
          themes={!pro?.oneTheme}
          panes={panes}
          viewport={viewport}
          fill={scene.fill}
          frame={scene.frame}
          railHeading="Your palette in use"
          legendTitle="Where each colour lands"
          legend={pro ? [] : legend}
          legendKeepWhere={3}
          flagShort={lift ? 'Primary lifted' : 'Pass as text'}
          flag={pro ? null : flag}
          note={pro ? undefined : note}
          extra={compare && !phone && wide ? (
            <button type="button" className="ps-use" onClick={onUse}>Use {compare.label}</button>
          ) : null}
        />
        {compare && (phone || !wide) && (
          <div className="plb-modal-actions">
            <button type="button" className="btn btn-s btn-accent" onClick={onUse}>Use {compare.label}</button>
          </div>
        )}
      </div>
    </div>
  )
}
