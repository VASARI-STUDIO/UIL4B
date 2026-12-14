import { useMemo, useState, Suspense } from 'react'
import { createPortal } from 'react-dom'
import { ToolLayout, ToolButton } from '../components/tool/ToolLayout'
import { useProject } from '../contexts/ProjectContext'
import { useTheme } from '../contexts/ThemeContext'
import useMediaQuery from '../hooks/useMediaQuery'
import { lazyRoute as lazy } from '../utils/lazyRoute'
import { resolvePreset } from '../config/dialogExport'
import { useSubscription } from '../contexts/SubscriptionContext'
import { buildTokensCss } from '../utils/designTokens'
import { documentProjectName, exportProjectName } from '../utils/projectFileName'
import { semanticPairs } from '../utils/semanticRoleModel'
import UIKitGuide from '../components/UIKitGuide'
import useSemanticRoles from '../components/semantic/useSemanticRoles'
import useStudioSync from '../components/semantic/useStudioSync'
import StartFromMenu from '../components/semantic/StartFromMenu'
import BaseStepControl from '../components/semantic/BaseStepControl'
import RoleRail from '../components/semantic/RoleRail'
import Stage from '../components/semantic/Stage'
import PairsTable from '../components/semantic/PairsTable'
import ProjectPanel from '../components/semantic/ProjectPanel'
import { INTRO } from '../components/semantic/config'
// The `semantic-color` page stylesheet, imported here so Vite emits it as this lazy
// route's own chunk stylesheet: only a visitor who opens this page downloads it.
import '../styles/deferred/account.css'
import '../styles/deferred/colour.css'
import '../styles/deferred/tool-shell.css'
import '../styles/pages/semantic-color.css'

// `lazy` is lazyRoute, which waits for the recovery reload if the file fails to download.
const ExportDialog = lazy(() => import('../components/export/ExportDialog'))
const EXPORT_PRESET = resolvePreset({ file: 'guidelines' })

// Semantic Colour: pick the four status roles (Success, Warning, Error, Information),
// then read how each one measures. The page holds only layout; the roles and their
// write-back live in useSemanticRoles, the palette, tints and gradient write-through
// in useStudioSync.
export default function ColorStudio({ onCopy, toast }) {
  const { design, setPalette, setStates, setTints, setGradient, canSaveProjects, projects } = useProject()
  const { theme } = useTheme()
  const phone = useMediaQuery('(max-width: 767px)')
  const api = useSemanticRoles(design, setStates)
  useStudioSync({ design, setPalette, setTints, setGradient, toast })

  const [exportOpen, setExportOpen] = useState(false)
  const [panel, setPanel] = useState(null) // 'save' | 'open' | null
  // The stage previews in the mode picked on its bar; until one is picked, the site's.
  const [pickedMode, setPickedMode] = useState(null)
  const mode = pickedMode || (theme === 'dark' ? 'dark' : 'light')
  // Both modes are measured once; the rail chips read the stage's mode from the same
  // result the pairs table prints, so the two cannot disagree.
  const both = useMemo(() => ({ light: semanticPairs(api.live, 'light'), dark: semanticPairs(api.live, 'dark') }), [api.live])
  const measured = both[mode]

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
    // On a phone Copy CSS sits in the dock beside Export, so the toolbar does not repeat it.
    ...(phone ? [] : [{ id: 'copy-css', priority: 5, render: () => <ToolButton icon="copy" onClick={copyCss}>Copy CSS</ToolButton>, menu: { label: 'Copy CSS', icon: 'copy', onSelect: copyCss } }]),
    ...(canSaveProjects ? [{ id: 'save', inline: false, menu: { label: 'Save', icon: 'bookmark-simple', onSelect: () => setPanel('save') } }] : []),
    ...(canSaveProjects || projects.length > 0 ? [{ id: 'open', inline: false, menu: { label: 'Open', icon: 'arrow-square-out', onSelect: () => setPanel('open') } }] : []),
    { id: 'reset', inline: false, menu: { label: 'Reset', icon: 'arrow-counter-clockwise', onSelect: reset } },
    ...(phone ? [{ id: 'about', inline: false, menu: () => <div className="stc-about"><b>About this page</b><p>{INTRO}</p></div> }] : []),
  ]
  const exportBtn = <ToolButton variant="accent" icon="download-simple" onClick={() => setExportOpen(true)}>Export</ToolButton>
  const primary = phone ? (
    <div className="stc-dock">
      <ToolButton variant="square" icon="copy" aria-label="Copy CSS" title="Copy CSS" onClick={copyCss} />
      {exportBtn}
    </div>
  ) : exportBtn

  return (
    // `.stc` is the root every selector in semantic-color.css is scoped under.
    <ToolLayout className="stc" title="Semantic Colour" titleId="stc-title" items={items} primary={primary} pageExport={false}>
      {panel && <ProjectPanel mode={panel} toast={toast} onClose={() => setPanel(null)} />}
      {exportOpen && createPortal(
        <Suspense fallback={null}>
          <ExportDialog onClose={() => setExportOpen(false)} preset={EXPORT_PRESET} />
        </Suspense>,
        document.querySelector('.app-shell') || document.body,
      )}
      <div className="stc-page">
        <p className="stc-lead">{INTRO}</p>
        <div className="stc-controls">
          <StartFromMenu activeBundle={api.activeBundle} infoHue={api.infoHue} baseIdx={api.baseIdx} onPick={api.pickBundle} />
          <BaseStepControl value={api.baseStep} onChange={api.setBaseStep} />
        </div>
        <div className="stc-main">
          <section className="stc-stage" aria-label="Scenes">
            <Stage live={api.live} mode={mode} onMode={setPickedMode} phone={phone} />
          </section>
          <RoleRail api={api} measured={measured} compact={phone} onCopy={onCopy} baseStep={api.baseStep} />
          <PairsTable light={both.light} dark={both.dark} mode={mode} baseOf={api.baseOf} phone={phone} />
        </div>
      </div>
      <UIKitGuide step="semantic" />
    </ToolLayout>
  )
}
