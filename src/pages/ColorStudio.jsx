import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import KitPageSheet from '../components/export/KitPageSheet'
import { ToolLayout, ToolButton } from '../components/tool/ToolLayout'
import { useProject } from '../contexts/ProjectContext'
import { useTheme } from '../contexts/ThemeContext'
import useMediaQuery from '../hooks/useMediaQuery'
import useTabletPageSize from '../hooks/useTabletPageSize'
import { useSubscription } from '../contexts/SubscriptionContext'
import { buildTokensCss } from '../utils/designTokens'
import { documentProjectName, exportProjectName } from '../utils/projectFileName'
import { semanticPairs, stateTokens } from '../utils/semanticRoleModel'
import UIKitGuide from '../components/UIKitGuide'
import useSemanticRoles from '../components/semantic/useSemanticRoles'
import useStudioSync from '../components/semantic/useStudioSync'
import StartFromMenu from '../components/semantic/StartFromMenu'
import BaseStepControl from '../components/semantic/BaseStepControl'
import RoleRail from '../components/semantic/RoleRail'
import PreviewStage from '../components/tool-previews/PreviewStage'
import SemanticScene from '../components/tool-previews/semantic/scenes'
import { roleFlag, roleLegend } from '../components/tool-previews/semantic/frame.js'
import SemIcon from '../components/semantic/SemIcon'
import useProTry from '../components/semantic/ProTry'
import { SeeAsControl, TRY_VISION, VisionDefs, ViewsMore, seeAsFlag, seeAsTry, visionFilter } from '../components/semantic/SeeAs'
import { BothControl, bothTry } from '../components/semantic/BothThemes'
import { useEscapeLayer } from '../components/palette/escapeLayer'
import useToolSheet from '../hooks/useToolSheet'
import PairsTable from '../components/semantic/PairsTable'
import ProjectPanel from '../components/semantic/ProjectPanel'
import { INTRO, SCENES } from '../components/semantic/config'
// The `semantic-color` page stylesheet, imported here so Vite emits it as this lazy
// route's own chunk stylesheet: only a visitor who opens this page downloads it.
import '../styles/deferred/account.css'
import '../styles/deferred/colour.css'
import '../styles/deferred/tool-shell.css'
import '../styles/pages/semantic-color.css'


// The stage's logical size per scene, and the phone's actual-size column, whose height is only a
// floor: the scene's own content sets it, so a scroll ends where the content does.
const VIEWPORTS = { app: { width: 1280, height: 700 }, form: { width: 960, height: 560 }, states: { width: 960, height: 560 } }
const PHONE_VIEWPORT = { width: 360, height: 200 }
const FRAME_GAP = 48
const FRAME_MIN = 360
// A short phone has less than FRAME_MIN above the dock; this still holds the four statuses.
const PHONE_FRAME_MIN = 236
// The phone App screen shows all four statuses in its full layout only when the box holds this much:
// the stage's own bars and footer, plus the scene down to the last badge at its drawn scale (360 wide).
const FULL_CHROME = 164
const FULL_SCENE = 324

// Sizes the preview to the room under its top, so the page never scrolls: the viewport's bottom,
// less the body's own bottom padding.
function useFitFrame(ref) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const run = () => {
      const body = el.closest('.tl-body')
      // Under 768 the body's bottom padding is the dock and tab bar, so the preview stops right there.
      const below = Math.max(FRAME_GAP, body ? parseFloat(getComputedStyle(body).paddingBottom) || 0 : 0)
      // A phone on its side is shorter still; it keeps the full height and scrolls.
      const min = window.innerWidth < 768 && window.innerHeight >= 520 ? PHONE_FRAME_MIN : FRAME_MIN
      const room = window.innerHeight - Math.round(el.getBoundingClientRect().top) - below
      const height = Math.max(min, room)
      el.style.setProperty('--stc-frame-h', `${height}px`)
      // Too little for the full layout: the scene goes two by two (semantic-scenes.css).
      el.toggleAttribute('data-compact', height < FULL_CHROME + FULL_SCENE * Math.min(1, el.clientWidth / PHONE_VIEWPORT.width))
    }
    run()
    window.addEventListener('resize', run)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(run) : null
    ro?.observe(document.body)
    return () => { window.removeEventListener('resize', run); ro?.disconnect() }
  }, [ref])
}

// Semantic Colour: pick the four status roles (Success, Warning, Error, Information),
// then read how each one measures. The page holds only layout; the roles and their
// write-back live in useSemanticRoles, the palette, tints and gradient write-through
// in useStudioSync.
export default function ColorStudio({ onCopy, toast }) {
  const { design, setPalette, setStates, setTints, setGradient, canSaveProjects, projects } = useProject()
  const { theme } = useTheme()
  // Below 1200px the roles rail leaves the page for the Roles sheet and the toolbar keeps its actions in
  // the dock row, so the page never scrolls; the stage keeps its desktop tabs from 768px.
  const phone = useMediaQuery('(max-width: 1199px)')
  const narrow = useMediaQuery('(max-width: 767px)')
  const api = useSemanticRoles(design, setStates)
  useStudioSync({ design, setPalette, setTints, setGradient })

  const [exportOpen, setExportOpen] = useState(false)
  const [panel, setPanel] = useState(null) // 'save' | 'open' | null
  // The stage previews in the mode picked on its theme switch; until one is picked, the site's.
  const [pickedMode, setPickedMode] = useState(null)
  const mode = pickedMode || (theme === 'dark' ? 'dark' : 'light')
  const [sceneId, setSceneId] = useState('app')
  const [showPairs, setShowPairs] = useState(false)
  const [rolesOpen, setRolesOpen] = useState(false)
  // The role a tap on the summary opens the sheet on; null opens it with every role closed.
  const [rolesFocus, setRolesFocus] = useState(null)
  const frameRef = useRef(null)
  useFitFrame(frameRef)
  const tabletPage = useTabletPageSize(frameRef, showPairs)
  // Both modes are measured once; the rail chips read the stage's mode from the same
  // result the pairs table prints, so the two cannot disagree.
  const both = useMemo(() => ({ light: semanticPairs(api.live, 'light'), dark: semanticPairs(api.live, 'dark') }), [api.live])
  const measured = both[mode]

  // See as and Both themes are Pro: a Free viewer presses one, the stage shows it, and the Pro popup
  // opens; closing the popup puts the stage back to the view it had before the first trial.
  const [vision, setVision] = useState('typical')
  const [compare, setCompare] = useState(false)
  const snapRef = useRef(null)
  const [trialing, setTrialing] = useState(false)
  const { isPro: proUser, tryPro, popup } = useProTry()
  const entitled = proUser || trialing
  const shownVision = entitled ? vision : 'typical'
  const shownBoth = entitled && compare
  useEffect(() => {
    if (entitled) return
    setVision('typical')
    setCompare(false)
  }, [entitled])
  const rollBack = useCallback(() => {
    const snap = snapRef.current
    snapRef.current = null
    if (snap) { setVision(snap.vision); setCompare(snap.both) }
    setTrialing(false)
  }, [])
  const startTrial = () => {
    if (!snapRef.current) snapRef.current = { vision: shownVision, both: shownBoth }
    setTrialing(true)
  }
  const tryVision = (el) => {
    el?.focus?.()
    startTrial()
    setVision(TRY_VISION)
    tryPro(seeAsTry({ live: api.live, mode }), rollBack)
  }
  const tryBoth = (el) => {
    el?.focus?.()
    startTrial()
    setCompare(true)
    tryPro(bothTry({ live: api.live }), rollBack)
  }
  const pro = { isPro: proUser, vision: shownVision, onVision: setVision, tryVision, both: shownBoth, onBoth: () => setCompare((b) => !b), tryBoth }

  const scene = SCENES.find((x) => x.id === sceneId)
  const filter = visionFilter(shownVision)
  const seeAs = seeAsFlag({ live: api.live, mode, both: shownBoth, vision: shownVision })
  const flag = seeAs || roleFlag(measured, mode)
  const panes = (shownBoth ? ['light', 'dark'] : [mode]).map((m) => ({
    // Stable across theme, scene and Both themes changes (the single pane is the light one), so it keeps its scroll; SceneFrame's resetKey handles scenes.
    key: shownBoth ? m : 'light',
    label: shownBoth ? (m === 'dark' ? 'Dark' : 'Light') : undefined,
    node: <SemanticScene live={api.live} mode={m} scene={sceneId} filter={filter} phone={narrow} />,
  }))
  const legend = useMemo(
    () => roleLegend(measured, stateTokens(api.live, mode), api.baseOf),
    [measured, api.live, api.baseOf, mode],
  )
  // On a desktop See as and Both themes sit in the toolbar, so the footer keeps one row for the
  // legend, the verdict and the scale label. A phone keeps them in the dock's Views menu.
  const footerActions = phone ? <ViewsMore pro={pro} /> : null

  // The roles rail rides in a bottom sheet on a phone, so the page never scrolls.
  const rolesBtn = useRef(null)
  const rolesSheet = useRef(null)
  const rolesWas = useRef(false)
  const rolesOpener = useRef(null) // the role pill that opened the sheet; null when the Roles button did
  const closeRoles = useCallback(() => setRolesOpen(false), [])
  useEscapeLayer(rolesOpen && phone, closeRoles)
  useToolSheet(rolesOpen && phone, closeRoles, { ref: rolesSheet, escape: false })
  useEffect(() => {
    if (rolesOpen) rolesSheet.current?.querySelector('button')?.focus()
    else if (rolesWas.current) {
      const pill = rolesOpener.current
      rolesOpener.current = null
      ;(pill?.isConnected ? pill : rolesBtn.current)?.focus()
    }
    rolesWas.current = rolesOpen
  }, [rolesOpen])
  useEffect(() => { if (!phone) setRolesOpen(false) }, [phone])

  // Copy CSS puts the semantic tokens on the clipboard: the same text the export dialog's
  // CSS file holds when it is opened here (semantic scope, with the dark values), built by
  // the same function, with the free-tier credit line off a Pro account.
  const { isPro } = useSubscription() || {}
  const tokensCSS = useMemo(
    () => buildTokensCss(design, { projectName: documentProjectName(exportProjectName({ projects, design })), watermark: !isPro, scope: 'semantic', modes: true }),
    [design, projects, isPro],
  )
  const copyCss = () => { onCopy?.(tokensCSS) }
  const reset = () => { api.resetAll(); toast?.('Colours and Base step reset') }

  const items = [
    { id: 'pairs', priority: 1, render: () => <ToolButton variant="quiet" aria-pressed={showPairs} onClick={() => setShowPairs(!showPairs)}>Pairs table</ToolButton>, menu: { label: 'Pairs table', icon: 'swatches', pressed: showPairs, onSelect: () => setShowPairs(!showPairs) } },
    // On a phone Copy CSS sits in the dock beside Export, so the toolbar does not repeat it.
    ...(phone ? [] : [{ id: 'copy-css', priority: 5, render: () => <ToolButton icon="copy" onClick={copyCss}>Copy CSS</ToolButton>, menu: { label: 'Copy CSS', icon: 'copy', onSelect: copyCss } }]),
    ...(phone ? [] : [
      { id: 'see-as', priority: 3, render: () => <span className="stc-bar-pro"><SeeAsControl isPro={proUser} vision={shownVision} onPick={setVision} onTry={tryVision} /></span>, menu: { label: 'See as', icon: 'swatches', pressed: shownVision !== 'typical', onSelect: () => (proUser ? setVision(shownVision === 'typical' ? TRY_VISION : 'typical') : tryVision()) } },
      { id: 'both', priority: 4, render: () => <span className="stc-bar-pro"><BothControl isPro={proUser} both={shownBoth} onToggle={pro.onBoth} onTry={tryBoth} /></span>, menu: { label: 'Both themes', icon: 'swatches', pressed: shownBoth, onSelect: () => (proUser ? pro.onBoth() : tryBoth()) } },
    ]),
    ...(canSaveProjects ? [{ id: 'save', inline: false, menu: { label: 'Save', icon: 'bookmark-simple', onSelect: () => setPanel('save') } }] : []),
    ...(canSaveProjects || projects.length > 0 ? [{ id: 'open', inline: false, menu: { label: 'Open', icon: 'arrow-square-out', onSelect: () => setPanel('open') } }] : []),
    { id: 'reset', inline: false, menu: { label: 'Reset', icon: 'arrow-counter-clockwise', onSelect: reset } },
    { id: 'about', inline: false, menu: () => <div className="stc-about"><b>About this page</b><p>{INTRO}</p></div> },
  ]
  const exportBtn = <ToolButton variant="accent" icon="download-simple" aria-label={phone ? 'Download page, status colours' : undefined} aria-haspopup="dialog" onClick={() => setExportOpen(true)}>{phone ? <span className="stc-dl-label">Download page</span> : 'Download status colours page'}</ToolButton>
  const primary = phone ? (
    <div className="stc-dock">
      {narrow ? <ToolButton variant="square" icon="copy" aria-label="Copy CSS" title="Copy CSS" onClick={copyCss} /> : <ToolButton icon="copy" onClick={copyCss}>Copy CSS</ToolButton>}
      <button ref={rolesBtn} type="button" className="stc-rolesbtn" aria-haspopup="dialog" aria-expanded={rolesOpen} onClick={() => { rolesOpener.current = null; setRolesFocus(null); setRolesOpen(!rolesOpen) }}>Roles</button>
      {exportBtn}
    </div>
  ) : exportBtn

  return (
    // `.stc` is the root every selector in semantic-color.css is scoped under.
    <ToolLayout className="stc" title="Semantic Colour" titleId="stc-title" items={items} primary={primary}>
      {panel && <ProjectPanel mode={panel} toast={toast} onClose={() => setPanel(null)} />}
      {exportOpen && <KitPageSheet tool="semantic" design={design} projectName={exportProjectName({ projects, design })} onClose={() => setExportOpen(false)} />}
      <div className="stc-page">
        <div className="stc-controls">
          <StartFromMenu activeBundle={api.activeBundle} infoHue={api.infoHue} baseIdx={api.baseIdx} onPick={api.pickBundle} />
          <BaseStepControl value={api.baseStep} onChange={api.setBaseStep} />
        </div>
        {phone && !narrow && (
          <ul className="stc-sum" aria-label="Role summary">
            {legend.map((r) => (
              <li key={r.key}>
                <button type="button" className="stc-sum-btn" aria-haspopup="dialog" aria-label={`${r.name}${r.ratio ? `, ${r.ratio}:1` : ''}. Edit in Roles`} onClick={(e) => { rolesOpener.current = e.currentTarget; setRolesFocus(r.key); setRolesOpen(true) }}>
                  <span className="stc-sum-dot" style={{ background: r.swatch }} aria-hidden="true" />
                  <span className="stc-sum-name">{r.name}</span>
                  {r.ratio && <span className="stc-sum-ratio">{r.ratio}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="stc-main">
          <section className="stc-stage" aria-label="Scenes">
            <div ref={frameRef} className="stc-frame-box" data-scene={sceneId}>
              <VisionDefs />
              {showPairs ? (
                <div className="stc-pairs-view">
                  <button type="button" className="ps-quiet stc-back" onClick={() => setShowPairs(false)}>Back to preview</button>
                  <PairsTable light={both.light} dark={both.dark} mode={mode} baseOf={api.baseOf} phone={narrow} />
                </div>
              ) : (
                <PreviewStage
                  inline
                  layout={narrow ? 'phone' : 'tabs'}
                  scenes={SCENES}
                  sceneId={sceneId}
                  sceneName={scene.name}
                  onScene={setSceneId}
                  theme={mode}
                  onTheme={setPickedMode}
                  checkLabel="Show roles"
                  legendFold
                  legendTitle={narrow ? 'Roles' : undefined}
                  legend={shownBoth || (phone && !narrow) ? [] : legend}
                  flag={flag}
                  footerActions={footerActions}
                  panes={panes}
                  viewport={narrow ? PHONE_VIEWPORT : tabletPage || VIEWPORTS[sceneId]}
                />
              )}
              {popup}
            </div>
          </section>
          {!phone && <RoleRail api={api} measured={measured} compact={false} onCopy={onCopy} baseStep={api.baseStep} />}
        </div>
      </div>
      {phone && rolesOpen && (
        <div ref={rolesSheet} className="stc-sheet" role="dialog" aria-modal="true" aria-label="Roles" tabIndex={-1}>
          <button type="button" className="stc-sheet-x" aria-label="Close roles" onClick={closeRoles}><SemIcon name="x" size={20} /></button>
          <p className="stc-sheet-t">Roles</p>
          <div className="stc-sheet-body">
            <RoleRail key={rolesFocus || 'all'} initialOpen={rolesFocus} api={api} measured={measured} compact onCopy={onCopy} baseStep={api.baseStep} />
          </div>
        </div>
      )}
      <UIKitGuide step="semantic" />
    </ToolLayout>
  )
}
