import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProject } from '../contexts/ProjectContext'
import { useAuth } from '../contexts/AuthContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { readSessionHint } from '../utils/sessionHint'
import { NEW_PROJECT_STATE, guideEntry, startGuide } from '../utils/brandKitGuide'
import { getSyncState, subscribeSync } from '../utils/syncStatus'
import { projectDigest } from '../utils/userHome'
import { COUNT_FAILED_NEW_MESSAGE } from '../utils/projectCount'
import useProjectIcons from '../hooks/useProjectIcons'
import useRecentExports from '../hooks/useRecentExports'
import { useCloseOnBack } from '../hooks/useCloseOnBack'
import { byRecent } from '../components/userhome/workspace'
import ConfirmDialog from '../components/overlay/ConfirmDialog'
import ParkedLine from '../components/dashboard/ParkedLine'
import { readUse } from '../components/dashboard/tools'
import Finder from '../components/workspace/Finder'
import ProjectCard from '../components/workspace/ProjectCard'
import ProjectMenu from '../components/workspace/ProjectMenu'
import { CoverDialog, LimitDialog } from '../components/workspace/Dialogs'
import { Begin, Exports, Failed, Grid, Loading, Picks, Samples } from '../components/workspace/Work'
import { PICKS, coverView } from '../components/workspace/coverArt'
import { colourHref, matchProjects, readColour } from '../components/workspace/toolInfo'
import { Icon } from '../components/workspace/icons'
import useMediaQuery from '../components/workspace/useMedia'
import '../styles/pages/workspace.css'

// /projects: find a tool or paste a colour, the tools, then the saved projects as covers.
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
    resetDesign, loadProject, renameProject, archiveProject, deleteProject, setProjectCover,
  } = useProject()
  useProjectIcons()
  const online = useSyncExternalStore(subscribeOnline, readOnline, () => true)
  const sync = useSyncExternalStore(subscribeSync, getSyncState, getSyncState)
  const wide = useMediaQuery('(min-width: 768px)')
  const exportsList = useRecentExports()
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

  const [query, setQuery] = useState('')
  const [sheet, setSheet] = useState(false)
  const [hits, setHits] = useState('')
  const [editing, setEditing] = useState(null)
  const [menu, setMenu] = useState(null)
  const [limitOpen, setLimitOpen] = useState(false)
  const [coverId, setCoverId] = useState(null)
  const [doomed, setDoomed] = useState(null)
  const [archivedOpen, setArchivedOpen] = useState(false)
  const [byName, setByName] = useState(false)
  const [refusal, setRefusal] = useState(false)
  const newButton = useRef(null)
  useCloseOnBack(!!doomed && !wide, () => setDoomed(null))

  const colour = query.trim() ? readColour(query, projects) : null

  // The "could not check" message goes once the list has loaded.
  if (refusal && !unchecked) setRefusal(false)
  useEffect(() => {
    if (!refusal) return undefined
    const onKey = (e) => { if (e.key === 'Escape') { setRefusal(false); newButton.current?.focus() } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [refusal])

  // A new blank project: the cap first, then the default design and the walkthrough's first step.
  const startNew = () => {
    if (checking) return
    if (unchecked) { setRefusal((v) => !v); return }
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
  const failed = !signedOut && !resolving && !used && !projectsLoading && (!online || !!syncError || unchecked)
  const retryList = () => (syncError?.retry ? syncError.retry() : window.location.reload())
  const waiting = resolving || loadingList || (checking && !used)
  const ready = !waiting && !failed

  const free = planKnown && !isPro && Number.isFinite(projectLimit)
  const full = free && used >= projectLimit
  const room = free && live.length > 0 && used < projectLimit
  const files = ready && !signedOut && !used && usedTools && exportsList.length > 0
  const offline = !online && !signedOut

  // While a search is up on a wide screen, projects that match come first, so a match is never off screen.
  let ordered = byName ? [...live].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))) : live
  if (hits && !editing) ordered = [...new Set([...matchProjects(ordered, hits), ...ordered])]

  const useHeld = (hex) => {
    setQuery(hex)
    if (wide) window.scrollTo(0, 0)
    else setSheet(true)
    requestAnimationFrame(() => document.querySelector(wide ? '.ws-tools li:not(.ws-dim) a' : '.ws-shelf .ws-list a')?.focus({ preventScroll: true }))
  }
  const openPalette = () => navigate(colourHref('palette', colour || PICKS[0]).to)

  const setArchived = (project, message) => {
    archiveProject(project.id)
    toast?.(message, 'success', { action: { label: 'Undo', onAction: () => archiveProject(project.id) } })
    requestAnimationFrame(() => document.querySelector('.ws [data-new]')?.focus({ preventScroll: true }))
  }

  const renamed = (project, value, how) => {
    if (how !== 'gone') setEditing(null)
    const name = (value || '').trim()
    if (value !== null && name && name !== project.name) {
      renameProject(project.id, name)
      toast?.(navigator.onLine ? 'Name saved' : 'Name kept on this device. It saves when you’re back online.')
    }
    if (how === 'enter' || how === 'cancel') {
      const target = how === 'enter' ? 'a' : '.ws-more'
      requestAnimationFrame(() => document.querySelector(`.ws [data-project="${CSS.escape(project.id)}"] ${target}`)?.focus())
    }
  }

  const menuRows = (project) => {
    const go = (to) => { loadProject(project.id); navigate(to) }
    const open = { id: 'open', label: 'Open project', run: () => go(`/projects/${encodeURIComponent(project.id)}`) }
    if (project.archived) return [open, { id: 'restore', label: 'Restore', run: () => setArchived(project, `${project.name} restored`) }]
    const next = projectDigest(project).nextPart
    return [
      open,
      ...(next ? [{ id: 'next', label: `Set the ${PART_NOUN[next.id]}`, run: () => go(next.tool) }] : []),
      { id: 'cover', label: 'Change cover', run: () => setCoverId(project.id) },
      { id: 'rename', label: 'Rename', run: () => setEditing(project.id) },
      'sep',
      { id: 'archive', label: 'Archive', run: () => setArchived(project, `${project.name} archived`) },
    ]
  }

  const onMenu = useCallback((project, anchor) => setMenu((m) => (m?.id === project.id ? null : { id: project.id, anchor })), [])
  const card = { onMenu, onOpen: loadProject, onRenamed: renamed }
  const menuProject = menu && projects.find((p) => p.id === menu.id)
  const coverProject = coverId && projects.find((p) => p.id === coverId)

  let count = null
  if (planKnown && isPro) count = <span>{`${used} on Pro`}</span>
  else if (free) {
    count = (
      <>
        <span>{full ? <>{`All ${projectLimit} free`}<span className="ws-pw"> projects</span> used</> : `${used} of ${projectLimit} free projects used`}</span>
        {full && <a href="/plans" onClick={(e) => { e.preventDefault(); navigate('/plans') }}>See plans</a>}
      </>
    )
  }
  const note = offline && <span className="ws-off">Offline. Changes are kept on this device.</span>

  // New project stands beside the heading once there is work and no empty tile to say it, and while
  // the count is being checked or could not be, so that press can still explain itself. With no list
  // at all, Try again is the only thing to do.
  const showNew = !resolving && !signedOut && !failed && (checking || unchecked || (ready && live.length > 0 && !room))

  let head
  if (signedOut) {
    head = (
      <>
        <h2 id="ws-h2">Start with a colour</h2>
        <button type="button" className="ws-btn ws-solid" onClick={openPalette}>Open in Palette</button>
        <Picks colour={colour} onPick={setQuery} />
      </>
    )
  } else if (files) {
    head = <><h2 id="ws-h2">Recent exports</h2><span>Kept in this browser</span></>
  } else {
    head = (
      <>
        <h2 id="ws-h2">Projects</h2>
        {ready && count}
        {ready && note}
        {ready && live.length > 11 && (
          <button type="button" className="ws-txt ws-sort" aria-label={`Sorted by ${byName ? 'name' : 'last edited'}. Change to ${byName ? 'last edited' : 'name'}`} onClick={() => setByName((v) => !v)}>
            {byName ? 'Sort: name' : 'Sort: last edited'}
          </button>
        )}
      </>
    )
  }

  let work
  if (waiting) work = <Loading />
  else if (failed) work = <Failed onRetry={retryList} />
  else if (signedOut) work = <Samples colour={colour} />
  else if (files) {
    work = (
      <>
        <Exports list={exportsList} projects={projects} />
        <div className="ws-ph"><h2>Projects</h2>{count}{note}</div>
        <Begin colour={colour} onNew={startNew} />
      </>
    )
  } else if (!live.length) work = <Begin colour={colour} onNew={startNew} />
  else work = <Grid projects={ordered} wide={wide} room={room} editing={editing} menuFor={menu?.id} query={wide ? query : ''} onNew={startNew} {...card} />

  return (
    <div className={`ws${signedOut ? ' ws-out' : ''}`}>
      <h1>{signedOut ? 'Design tools' : 'Your workspace'}</h1>
      <Finder query={query} colour={colour} onQuery={setQuery} sheet={sheet} onSheet={setSheet} projects={live} signedOut={signedOut} toast={toast} onHits={setHits} />
      {!signedOut && <ParkedLine />}
      <div className="ws-ph">{head}</div>
      {showNew && (
        <div className="ws-newwrap">
          <button
            ref={newButton}
            type="button"
            className={`ws-btn${full || !ready ? '' : ' ws-solid'}`}
            data-new=""
            disabled={checking}
            aria-busy={checking || undefined}
            aria-label={full ? `New project. All ${projectLimit} free projects are used` : 'New project'}
            aria-haspopup={full || unchecked ? 'dialog' : undefined}
            onClick={startNew}
          >
            <Icon name="plus" /><span>New<span className="ws-w"> project</span></span>
          </button>
          {refusal && (
            <div className="ws-refusal" role="dialog" aria-labelledby="ws-refusal-t" data-testid="project-create-refusal">
              <p id="ws-refusal-t">{COUNT_FAILED_NEW_MESSAGE}</p>
              <button type="button" className="ws-txt" onClick={retryList}>Try again</button>
            </div>
          )}
        </div>
      )}
      <section className="ws-work" aria-labelledby="ws-h2" aria-busy={waiting}>
        {work}
        {ready && !signedOut && archived.length > 0 && (
          <div className="ws-arch">
            <button type="button" className="ws-txt" aria-expanded={archivedOpen} onClick={() => setArchivedOpen((v) => !v)}>{`Archived (${archived.length})`}</button>
            {archivedOpen && (
              <ul className="ws-covers" aria-label="Archived projects">
                {archived.map((p) => <ProjectCard key={p.id} project={p} menuOpen={menu?.id === p.id} {...card} />)}
              </ul>
            )}
          </div>
        )}
      </section>
      {signedOut && <p className="ws-fine">Tools open without an account. <a href="/login" onClick={(e) => { e.preventDefault(); navigate('/login') }}>Log in</a> to save a name, colours and fonts as a project, or to export.</p>}

      {menuProject && (
        <ProjectMenu project={menuProject} anchor={menu.anchor} colours={coverView(menuProject).colours} rows={menuRows(menuProject)} onColour={useHeld} onClose={() => setMenu(null)} />
      )}
      {coverProject && <CoverDialog project={coverProject} onPick={(kind) => setProjectCover(coverProject.id, kind)} onClose={() => setCoverId(null)} />}
      {limitOpen && <LimitDialog projects={sorted} limit={projectLimit} onClose={() => setLimitOpen(false)} onDelete={(p) => { setLimitOpen(false); setDoomed(p) }} />}
      <ConfirmDialog
        open={!!doomed}
        onClose={() => setDoomed(null)}
        onConfirm={() => { deleteProject(doomed.id); setDoomed(null); toast?.('Project deleted') }}
        name={doomed?.name}
        title={`Delete ${doomed?.name}?`}
        action="Permanently delete"
        fieldLabel={`Type the project name to confirm deleting ${doomed?.name}`}
        strip={doomed ? coverView(doomed).colours.slice(0, 4) : []}
      />
    </div>
  )
}
