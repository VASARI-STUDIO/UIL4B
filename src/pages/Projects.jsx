import { useCallback, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useProject } from '../contexts/ProjectContext'
import { useAuth } from '../contexts/AuthContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { readSessionHint } from '../utils/sessionHint'
import { NEW_PROJECT_STATE, guideEntry, startGuide } from '../utils/brandKitGuide'
import { claimSyncChannel, getSyncState, subscribeSync } from '../utils/syncStatus'
import { projectDigest } from '../utils/userHome'
import useProjectIcons from '../hooks/useProjectIcons'
import useRecentExports from '../hooks/useRecentExports'
import useNow from '../hooks/useNow'
import { useCloseOnBack } from '../hooks/useCloseOnBack'
import { byRecent } from '../components/userhome/workspace'
import ConfirmDialog from '../components/overlay/ConfirmDialog'
import ParkedLine from '../components/dashboard/ParkedLine'
import { readUse } from '../components/dashboard/tools'
import Finder from '../components/workspace/Finder'
import ProjectCard from '../components/workspace/ProjectCard'
import ProjectMenu from '../components/workspace/ProjectMenu'
import { CoverDialog, LimitDialog } from '../components/workspace/Dialogs'
import { Begin, Exports, exportCap, Failed, Grid, Loading, Picks, Samples } from '../components/workspace/Work'
import { PICKS, coverView, hasCoverChoice } from '../components/workspace/coverArt'
import { colourHref } from '../components/workspace/toolInfo'
import { openSearch } from '../utils/openSearch'
import { Icon } from '../components/workspace/icons'
import useMediaQuery from '../components/workspace/useMedia'
import useTextScale from '../components/workspace/useTextScale'
import '../styles/pages/workspace.css'

// /projects: the tools, then the saved projects as covers.
// The page holds the account's rules (the cap, what is known yet, offline); components/workspace/
// draws it. Opening, exporting and overwriting one project live on /projects/:id.

// A project's icon lives ON the project. useProjectIcons is still called here, for its migration
// alone: it moves an icon an older version kept in this browser onto its project.

const subscribeOnline = (fn) => {
  window.addEventListener('online', fn)
  window.addEventListener('offline', fn)
  return () => { window.removeEventListener('online', fn); window.removeEventListener('offline', fn) }
}
const readOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false)

const PART_NOUN = { palette: 'palette', 'type-scale': 'type scale', fonts: 'fonts', semantic: 'status colours' }

export default function Projects({ toast }) {
  const navigate = useNavigate()
  const { loading: authLoading } = useAuth()
  const { isPro, planKnown } = useSubscription()
  const {
    projects, projectsLoading, projectCountKnown, projectCountPending, canSaveProjects, projectLimit, atProjectLimit,
    resetDesign, loadProject, retryProjects, renameProject, archiveProject, deleteProject, setProjectCover, sayProjectKept,
  } = useProject()
  useProjectIcons()
  const online = useSyncExternalStore(subscribeOnline, readOnline, () => true)
  const sync = useSyncExternalStore(subscribeSync, getSyncState, getSyncState)
  const wide = useMediaQuery('(min-width: 768px)')
  const textScale = useTextScale()
  const exportsList = useRecentExports()
  const [allExports, setAllExports] = useState(false)
  const [usedTools] = useState(() => Object.keys(readUse()).length > 0)

  // Three states, not two: "we do not know yet" is its own. `resolving` reads the same synchronous
  // hint the router used, so a returning person is not shown the signed-out page on the way in.
  const [hintedSession] = useState(readSessionHint)
  const resolving = authLoading && hintedSession
  const signedOut = !canSaveProjects && !resolving

  // The cap is the account's, so a new project waits for the account's own count: `checking` while
  // the list is on its way, `unchecked` once it failed on a device that holds no copy of it.
  const checking = !signedOut && !resolving && projectCountPending
  const unchecked = !signedOut && !resolving && !projectsLoading && !projectCountKnown

  // The colour picked for the signed-out samples.
  const [colour, setColour] = useState(null)
  const [editing, setEditing] = useState(null)
  const [menu, setMenu] = useState(null)
  const [limitOpen, setLimitOpen] = useState(false)
  const [coverId, setCoverId] = useState(null)
  const [doomed, setDoomed] = useState(null)
  const [archivedOpen, setArchivedOpen] = useState(false)
  const [byName, setByName] = useState(false)
  useCloseOnBack(!!doomed && !wide, () => setDoomed(null))

  // A new blank project: the cap first, then the default design and the walkthrough's first step.
  const startNew = () => {
    if (checking || unchecked) return
    if (canSaveProjects && atProjectLimit) { setLimitOpen(true); return }
    resetDesign()
    startGuide()
    navigate(guideEntry(null).path, { state: NEW_PROJECT_STATE })
  }

  const sorted = [...projects].sort(byRecent)
  const live = sorted.filter((p) => !p.archived)
  const archived = sorted.filter((p) => p.archived)
  const used = projects.length
  const loadingList = !signedOut && !resolving && projectsLoading && !used
  const syncError = sync.errors.find((e) => e.channel === 'projects')
  // Failed holds until the account's list has been read: a read that failed leaves the count
  // unchecked even after the sync error clears, and that is not an account with no projects.
  // A refused save is not a failed read: the save notice speaks for it.
  const failed = !signedOut && !resolving && !used && !projectsLoading && (!online || (!!syncError && !syncError.refused) || unchecked)
  // Kept for as long as the failed line shows: a later write can clear the error that said so.
  const [sawRefused, setSawRefused] = useState(false)
  if (syncError?.refused && !sawRefused) setSawRefused(true)
  // With nothing to list, the page's own line says the read failed; with projects on screen the notice is
  // the only word of it, and on a phone it sits above the tab bar. Before paint, so it never shows twice.
  const noticePlace = failed ? 'said' : used ? 'foot' : null
  useLayoutEffect(() => (noticePlace ? claimSyncChannel('projects', noticePlace) : undefined), [noticePlace])
  const waiting = resolving || loadingList || (checking && !used)
  const ready = !waiting && !failed

  const free = planKnown && !isPro && Number.isFinite(projectLimit)
  const full = free && used >= projectLimit
  const files = ready && !signedOut && !used && usedTools && exportsList.length > 0

  const exportsShown = allExports ? exportsList : exportsList.slice(0, exportCap(wide))
  const showExports = () => {
    const from = exportsShown.length
    flushSync(() => setAllExports(true))
    document.querySelectorAll('.ws-files a')[from]?.focus({ preventScroll: true })
  }

  const ordered = byName ? [...live].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))) : live

  const openPalette = () => navigate(colourHref('palette', colour || PICKS[0]).to)

  const projectsNow = useNow(projects)
  const setArchived = (project, message) => {
    archiveProject(project.id)
    // Another tab may have put it back already, and then there is nothing to undo.
    const undo = () => {
      const now = projectsNow().find((p) => p.id === project.id)
      if (now && !!now.archived !== !!project.archived) archiveProject(project.id)
    }
    sayProjectKept(toast, message, 'success', { action: { label: 'Undo', onAction: undo } })
    // Focus stays where the person was working: the next archived project, or the button that opened them.
    const next = project.archived ? '.ws-arch .ws-more, .ws-arch .ws-fold' : null
    requestAnimationFrame(() => {
      const spots = next ? [...document.querySelectorAll(next)] : []
      const spot = spots.find((el) => el.matches('.ws-more')) || spots[0]
      if (spot) spot.focus()
      else document.querySelector('.ws [data-new]')?.focus({ preventScroll: true })
    })
  }

  const renamed = (project, value, how) => {
    if (how !== 'gone') setEditing(null)
    const name = (value || '').trim()
    if (value !== null && name && name !== project.name) {
      renameProject(project.id, name)
      sayProjectKept(toast, navigator.onLine ? 'Name saved' : 'Name kept on this device. It saves when you’re back online.')
    }
    if (how === 'enter' || how === 'cancel') {
      const target = how === 'enter' ? 'a' : '.ws-more'
      requestAnimationFrame(() => document.querySelector(`.ws [data-project="${CSS.escape(project.id)}"] ${target}`)?.focus())
    }
  }

  // Opening a project shows its page and leaves the work in the tools alone. Only going on to a tool loads it.
  const menuRows = (project) => {
    const go = (to) => { loadProject(project.id); navigate(to) }
    const open = { id: 'open', label: 'Open project', run: () => navigate(`/projects/${encodeURIComponent(project.id)}`) }
    if (project.archived) return [open, { id: 'restore', label: 'Restore', run: () => setArchived(project, `${project.name} restored`) }]
    const next = projectDigest(project).next
    return [
      open,
      ...(next ? [{ id: 'next', label: `Set the ${PART_NOUN[next.id]}`, run: () => go(next.tool) }] : []),
      // One colour, or none, looks the same in every cover.
      ...(hasCoverChoice(coverView(project)) ? [{ id: 'cover', label: 'Change cover', run: () => setCoverId(project.id) }] : []),
      { id: 'rename', label: 'Rename', run: () => setEditing(project.id) },
      'sep',
      { id: 'archive', label: 'Archive', run: () => setArchived(project, `${project.name} archived`) },
    ]
  }

  const onMenu = useCallback((project, anchor) => setMenu((m) => (m?.id === project.id ? null : { id: project.id, anchor })), [])
  const card = { onMenu, onRenamed: renamed }
  const menuProject = menu && projects.find((p) => p.id === menu.id)
  const coverProject = coverId && projects.find((p) => p.id === coverId)

  let count = null
  if (planKnown && isPro) count = <span className="ws-num">{live.length}</span>
  else if (free) {
    count = (
      <span className="ws-plan">
        {full ? `Your ${used} projects are saved` : `${used} of ${projectLimit} free projects used`}
        {full && <a href="/plans" onClick={(e) => { e.preventDefault(); navigate('/plans') }}>See what Pro adds</a>}
      </span>
    )
  }

  // New project stands beside the heading once there is work; the empty account has its own tile.
  // While the list loads there is nothing to press, and when it could not be read there is only Try again.
  const showNew = !resolving && !signedOut && ready && live.length > 0

  // Beside New project on a wide screen; on a phone it takes the line below, so New project stays put.
  const sort = ready && live.length > 12 && (
    <button type="button" className="ws-txt ws-sort" aria-label={`Sorted by ${byName ? 'name' : 'last edited'}. Change to ${byName ? 'last edited' : 'name'}`} onClick={() => setByName((v) => !v)}>
      {byName ? 'Sort: name' : 'Sort: last edited'}
    </button>
  )

  let head
  if (signedOut) {
    head = (
      <>
        <div className="ws-heads">
          <h2 id="ws-h2">Start with a colour</h2>
          <Picks colour={colour} onPick={setColour} />
        </div>
        <button type="button" className="ws-btn ws-solid" onClick={openPalette}>Open in Palette</button>
      </>
    )
  } else if (files) {
    head = (
      <>
        <div className="ws-heads"><h2 id="ws-h2">Recent exports</h2><span>Kept in this browser</span></div>
        {exportsShown.length < exportsList.length && <button type="button" className="ws-txt" aria-label={`Show all ${exportsList.length} exports`} onClick={showExports}>{`Show all ${exportsList.length}`}</button>}
      </>
    )
  } else {
    head = (
      <>
        <div className="ws-heads">
          <h2 id="ws-h2">Projects</h2>
          {/* The free count's line is held while it loads, so the heading stays put. */}
          {ready ? count : (failed || !(planKnown && isPro)) && <span className="ws-plan" aria-hidden="true">&nbsp;</span>}
        </div>
        {wide && sort}
      </>
    )
  }

  let work
  if (waiting) work = <Loading />
  else if (failed) work = <Failed onRetry={retryProjects} refused={sawRefused} />
  else if (signedOut) work = <Samples colour={colour} />
  else if (files) {
    work = (
      <>
        <Exports list={exportsShown} projects={projects} />
        <div className="ws-ph"><div className="ws-heads"><h2>Projects</h2>{count}</div></div>
        <Begin colour={colour} onNew={startNew} />
      </>
    )
  } else if (!live.length) work = <Begin colour={colour} onNew={startNew} />
  else work = <Grid projects={ordered} wide={wide} editing={editing} menuFor={menu?.id} {...card} />

  return (
    <div ref={textScale} className={`ws${signedOut ? ' ws-out' : ''}`}>
      <h1>{signedOut ? 'Design tools' : 'Your workspace'}</h1>
      <Finder signedOut={signedOut} toast={toast} />
      <ParkedLine />
      {head && (
        <div className="ws-ph">
          {head}
          {showNew && (
            <button
              type="button"
              className={`ws-btn ${full ? 'pnav-ring' : 'ws-solid'}`}
              data-new=""
              aria-label={full ? `New project. Your ${used} projects are saved` : 'New project'}
              aria-haspopup={full ? 'dialog' : undefined}
              onClick={startNew}
            >
              <Icon name="plus" /><span>New<span className="ws-w"> project</span></span>
            </button>
          )}
          {!wide && showNew && sort}
        </div>
      )}
      <section className="ws-work" aria-labelledby="ws-h2" aria-busy={waiting}>
        {work}
        {ready && !signedOut && archived.length > 0 && (
          <div className="ws-arch">
            <button type="button" className="ws-txt ws-fold" aria-expanded={archivedOpen} onClick={() => setArchivedOpen((v) => !v)}>{`Archived (${archived.length})`}<Icon name="down" /></button>
            {archivedOpen && (
              <ul className="ws-covers" aria-label="Archived projects">
                {archived.map((p) => <ProjectCard key={p.id} project={p} menuOpen={menu?.id === p.id} {...card} />)}
              </ul>
            )}
          </div>
        )}
      </section>
      {signedOut && <p className="ws-fine">Tools open without an account. <a href="/login" onClick={(e) => { e.preventDefault(); navigate('/login') }}>Log in</a> to save a project or export.</p>}

      {menuProject && (
        <ProjectMenu project={menuProject} anchor={menu.anchor} colours={coverView(menuProject).colours} rows={menuRows(menuProject)} onColour={openSearch} onClose={() => setMenu(null)} />
      )}
      {coverProject && <CoverDialog project={coverProject} onPick={(kind) => setProjectCover(coverProject.id, kind)} onClose={() => setCoverId(null)} />}
      {limitOpen && <LimitDialog projects={sorted} limit={projectLimit} onClose={() => setLimitOpen(false)} onDelete={(p) => { setLimitOpen(false); setDoomed(p) }} />}
      <ConfirmDialog
        open={!!doomed}
        onClose={() => setDoomed(null)}
        onConfirm={() => { deleteProject(doomed.id); setDoomed(null); sayProjectKept(toast, 'Project deleted') }}
        name={doomed?.name}
        title={`Delete ${doomed?.name}?`}
        action="Permanently delete"
        fieldLabel={`Type the project name to confirm deleting ${doomed?.name}`}
      />
    </div>
  )
}
