import { Suspense, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useProject } from '../contexts/ProjectContext'
import { useAuth } from '../contexts/AuthContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { useClipboard } from '../hooks/useClipboard'
import { buildCSSVars } from '../utils/exportBuilder'
import { tintScaleOf } from '../utils/projectTints'
import { semanticShades } from '../data/semanticPresets'
import { savedColoursOf } from '../utils/savedColours'
import { useSaveOver } from '../contexts/SaveOverContext'
import { Icon } from '../components/workspace/icons'
import ProjectActions from '../components/userhome/ProjectActions'
import IconPicker from '../components/userhome/IconPicker'
import ConfirmDialog from '../components/overlay/ConfirmDialog'
import ProjectLinkGone from '../components/userhome/ProjectLinkGone'
import { useWasSignedIn } from '../hooks/useWasSignedIn'
import { FREE_SAVE_LIMITS } from '../config/plans'
import { UPGRADE_LINE, byRecent, projectSlots4, projectStatus } from '../components/userhome/workspace'
import ProjectBoard from '../components/project/ProjectBoard'
import Cover from '../components/workspace/Cover'
import { CoverDialog } from '../components/workspace/Dialogs'
import { coverPlan, coverView, hasCoverChoice } from '../components/workspace/coverArt'
import useMediaQuery from '../components/workspace/useMedia'
import useTextScale from '../components/workspace/useTextScale'
import '../styles/pages/workspace.css'
import '../styles/pages/project-board.css'
// `lazy` in this file is lazyRoute, not React's: if the file for the export dialog
// failed to download, it waits for the recovery reload instead of crashing.
import { lazyRoute as lazy } from '../utils/lazyRoute'
import ProPrice, { ProPriceRoom } from '../components/ProPrice'

const ExportDialog = lazy(() => import('../components/export/ExportDialog'))

// /projects/:id: one project on one board. Its name and actions, then its four parts drawn in its own
// colours and fonts (components/project/ProjectBoard), the saved colours and the other projects.
//
// Every action works on THIS project: opening a part, the next action and the empty parts' buttons
// load it into the tools first, then open the tool that builds that part. Opening a tool without
// loading would quietly edit whatever design was open before.
//
// Rename, change cover, duplicate, archive or restore and delete sit behind the menu beside Save.

// The longest a project link waits for the account's projects before it gives up
// and sends the visitor to the workspace.
const LOOKUP_WAIT_MS = 10000

// One row of other projects; the workspace has them all.
const OTHERS = 4

// A different project is a different page: keyed on the id, so nothing — a
// half-typed rename, an armed delete, "Saved" — carries from one to the next.
export default function ProjectDetailRoute(props) {
  const { id } = useParams()
  return <ProjectDetail key={id} id={id} {...props} />
}

function ProjectDetail({ id, toast }) {
  const navigate = useNavigate()
  const { loading: authLoading } = useAuth()
  const { isPro, planKnown } = useSubscription()
  const {
    projects, canSaveProjects, projectsLoading, projectLimit,
    loadProject, setProjectCover, renameProject, duplicateProject, archiveProject, deleteProject, sayProjectKept,
  } = useProject()
  const copy = useClipboard()

  // What the Save button says after a press, until the page is left or the save undone.
  const [saveNote, setSaveNote] = useState('')
  const saveOver = useSaveOver()
  const [copied, setCopied] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState('')
  const [renameError, setRenameError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [exporting, setExporting] = useState(false)
  // The pick the export dialog opens on, fixed when it opens.
  const [exportPreset, setExportPreset] = useState(null)
  const [covering, setCovering] = useState(false)
  const wide = useMediaQuery('(min-width: 768px)')
  const textScale = useTextScale()
  const copyTimer = useRef(null)
  const nameRef = useRef(null)
  const headRef = useRef(null)

  const project = projects.find((p) => p.id === id)
  const wasSignedIn = useWasSignedIn(canSaveProjects)
  const [leaving, setLeaving] = useState(false)

  // A project missing from the list is "not found" only once the list is known.
  // On a fresh load the account has not answered yet (sign-in is still settling,
  // or this device has not read the account's projects), so the list is
  // unknown, not empty. Waiting is capped: a read that never lands ends in the
  // redirect below rather than a loader that never leaves.
  const unknown = !project && (authLoading || (canSaveProjects && projectsLoading))
  const [gaveUp, setGaveUp] = useState(false)
  useEffect(() => {
    if (!unknown) return undefined
    const timer = setTimeout(() => setGaveUp(true), LOOKUP_WAIT_MS)
    return () => clearTimeout(timer)
  }, [unknown])

  useEffect(() => () => clearTimeout(copyTimer.current), [])

  // Restore gives way to the project's next action, which takes the focus it had.
  const archived = project?.archived
  const wasArchived = useRef(archived)
  useEffect(() => {
    if (wasArchived.current && archived === false && document.activeElement === document.body) headRef.current?.querySelector('.pjv-go')?.focus()
    wasArchived.current = archived
  }, [archived])

  if (unknown && !gaveUp) {
    return (
      <div className="ws pj">
        <div className="pjv-load" role="status"><p>Opening your project…</p></div>
      </div>
    )
  }
  // No account, or no such project on it (deleted here or on another device).
  if (!canSaveProjects || !project) return <ProjectLinkGone quiet={leaving || (wasSignedIn && !canSaveProjects)} />

  const status = projectStatus(project)
  const { digest } = status
  const design = project.design || {}
  const slotById = Object.fromEntries(projectSlots4(project).map((s) => [s.id, s]))
  const savedColours = savedColoursOf(project)
  const complete = digest.done === digest.total
  const others = projects.filter((p) => p.id !== id).sort(byRecent)
  // The limit is the free plan's until the account's own plan arrives.
  const freeSlots = planKnown && Number.isFinite(projectLimit) ? projectLimit : null
  const usedLine = (limit) => `${projects.length} of ${limit} free projects used`
  const nextSlot = digest.next ? slotById[digest.next.id] : null

  const view = coverView(project)
  const plan = coverPlan(view)
  // The icon sits on the project's own ink, in its own light colour.
  const paint = plan.field ? { background: plan.ink, color: plan.field } : undefined

  const openIn = (route) => { loadProject(project.id); navigate(route) }
  const startExport = () => {
    loadProject(project.id)
    // No file asked for: the dialog opens on the brand menu.
    setExportPreset(null)
    setExporting(true)
  }

  const progress = `${digest.done} of ${digest.total} parts set.`
  const statusLine = [
    project.archived ? `Archived. ${progress}` : complete ? 'Ready to export.' : progress,
    status.edited && `Edited ${status.edited}.`,
  ].filter(Boolean).join(' ')

  // This page doesn't show the current design, so nothing it lacks is ever stored from here.
  const onSave = () => saveOver(project, {
    keepMissing: true,
    onDone: (result) => setSaveNote({ empty: 'Nothing to save', same: 'Saved', saved: 'Saved' }[result] || ''),
  })

  const onCopy = (bandId) => {
    const text = bandId === 'palette'
      ? buildCSSVars({ palette: design.palette })
      : bandId === 'fonts'
        ? buildCSSVars({ fonts: design.fonts })
        : bandId === 'type-scale'
          ? buildCSSVars({ typeScale: design.typeScale })
          : buildCSSVars({ stateShades: semanticShades(design.states) })
    copy(text).then((ok) => {
      if (!ok) return
      setCopied(bandId)
      clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(''), 1100)
    })
  }

  const onDuplicate = () => {
    try {
      duplicateProject(project.id)
      sayProjectKept(toast, `Duplicated "${project.name}"`)
    } catch (e) {
      // The cap, in ProjectContext's words, as an ERROR toast: there is no form
      // to hold it, and the success tick must not be drawn over a refusal.
      toast(e.message || 'Could not duplicate that project', 'error')
    }
  }

  const onArchive = () => {
    archiveProject(project.id)
    toast(project.archived ? `"${project.name}" restored` : `"${project.name}" archived`)
  }

  const onDelete = () => {
    setLeaving(true)
    deleteProject(project.id)
    toast('Project deleted')
    navigate('/projects', { replace: true })
  }

  const closeRename = () => {
    setRenaming(false)
    setRenameError('')
    requestAnimationFrame(() => nameRef.current?.focus())
  }
  const saveRename = (e) => {
    e.preventDefault()
    if (!name.trim()) {
      setRenameError('Give the project a name.')
      return
    }
    renameProject(project.id, name.trim())
    sayProjectKept(toast, 'Renamed')
    closeRename()
  }

  // The primary action: finish what is missing, or export what is finished. An
  // archived project's is to bring it back.
  let primary
  if (project.archived) {
    primary = { label: 'Restore', run: () => { archiveProject(project.id); toast(`"${project.name}" restored`) } }
  } else if (complete) {
    primary = { label: 'Export project', run: startExport }
  } else if (digest.next) {
    primary = {
      // A phone has no room for both halves, so there it names only the step.
      label: <><span className="pj-long">Continue: {(nextSlot?.emptyCta || 'build the next part').toLowerCase()}</span><span className="pj-short">{nextSlot?.emptyCta || 'Continue'}</span></>,
      to: digest.next.tool,
    }
  }
  // On the smallest phones a long label takes a row of its own.
  const wordy = !project.archived && !complete && (nextSlot?.emptyCta || '').length > 14 ? ' is-wordy' : ''
  const actions = [
    primary && (primary.to
      ? <Link key="go" className={`ws-btn ws-solid pjv-go${wordy}`} to={primary.to} onClick={() => loadProject(project.id)}>{primary.label}</Link>
      : <button key="go" type="button" className={`ws-btn ws-solid pjv-go${wordy}`} onClick={primary.run}>{primary.label}</button>),
    <button key="save" type="button" className="ws-btn pnav-ring pj-save" onClick={onSave}>{saveNote || 'Save current'}</button>,
    <ProjectActions
      key="more"
      project={project}
      digest={digest}
      onOpenIn={(pid, route) => openIn(route)}
      onDuplicate={onDuplicate}
      onRename={() => { setName(project.name); setRenameError(''); setRenaming(true) }}
      onExportCss={() => copy(buildCSSVars({ palette: design.palette, tints: { scale: tintScaleOf(design) }, keptTints: design.keptTints, stateShades: semanticShades(design.states), fonts: design.fonts, typeScale: design.typeScale })).then((ok) => ok && toast('Copied'))}
      onCover={!project.archived && hasCoverChoice(view) ? () => setCovering(true) : undefined}
      onOverwrite={onSave}
      onArchive={onArchive}
      onDelete={() => setConfirmDelete(true)}
    />,
  ]

  return (
    <div className="ws pj" ref={textScale}>
      <Link to="/projects" className="pjv-back"><Icon name="back" /><span>All projects</span></Link>

      <header className={`pj-head${project.name.length > 40 ? ' is-long' : ''}${renaming ? ' is-renaming' : ''}`} ref={headRef}>
        <IconPicker project={project} paint={paint} />
        <div className="pj-title">
          {renaming ? (
            <form className="pjv-rename" onSubmit={saveRename} noValidate>
              <input
                className="pjv-rn"
                value={name}
                onChange={(e) => { setName(e.target.value); setRenameError('') }}
                onKeyDown={(e) => { if (e.key === 'Escape') closeRename() }}
                aria-label="Project name"
                aria-invalid={renameError ? 'true' : undefined}
                aria-describedby={renameError ? 'pjv-rn-err' : undefined}
                autoFocus
              />
              {renameError && <p className="pjv-rnerr" id="pjv-rn-err" role="alert">{renameError}</p>}
              <button type="submit" className="ws-btn pnav-ring">Save</button>
              <button type="button" className="ws-txt" onClick={closeRename}>Cancel</button>
            </form>
          ) : (
            <h1 className="pjv-name" tabIndex={-1} ref={nameRef}>{project.name}</h1>
          )}
          {!renaming && <p className="pjv-status">{statusLine}</p>}
        </div>
        {/* A phone leads with the main action; a computer ends with it. The order read is the order seen. */}
        <div className="pj-acts">{wide ? [...actions].reverse() : actions}</div>
      </header>

      <ProjectBoard project={project} slots={slotById} digest={digest} plan={plan} copied={copied} onCopy={onCopy} onOpen={() => loadProject(project.id)} />

      {savedColours.length > 0 && (
        <section className="pjv-sv" aria-labelledby="pjv-sv-h">
          <div className="pj-sec"><h2 id="pjv-sv-h">Saved colours</h2><span>Press one to copy it</span></div>
          <ul>
            {savedColours.map((c) => (
              <li key={c.hex}>
                <button
                  type="button"
                  className="pjv-chip"
                  onClick={() => copy(c.hex).then((ok) => ok && toast(`Copied ${c.hex}`))}
                  aria-label={`Copy ${c.hex}${c.name ? `, ${c.name}` : ''}`}
                  title={c.name || 'Copy hex'}
                >
                  <i style={{ background: c.hex }} aria-hidden="true" />
                  <span className="pjv-mono">{c.hex.toUpperCase()}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section aria-labelledby="pjv-oh">
          <div className="pj-sec">
            <h2 id="pjv-oh">Other projects</h2>
            {/* While it is empty the count's words hold its room, unseen, so it can wrap without moving what is below. */}
            <span className="pjv-used" data-line={usedLine(FREE_SAVE_LIMITS.projects)}>{freeSlots !== null && usedLine(freeSlots)}</span>
            {others.length > OTHERS && <Link className="ws-txt" to="/projects">See all</Link>}
          </div>
          <ul className="ws-covers">
            {others.slice(0, OTHERS).map((o) => {
              const st = projectStatus(o)
              const about = `${st.has}${st.edited ? `, edited ${st.edited}` : ''}`
              return (
                <li key={o.id} className="ws-cover">
                  <Link to={`/projects/${encodeURIComponent(o.id)}`} aria-label={`${o.name}, ${about}`}>
                    <Cover view={coverView(o)} />
                    <span className="ws-cap"><small>{about}</small></span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {/* The unseen copy holds the line's own room on every plan, at any text size, so the page's foot stays put when the plan arrives. */}
      <div className="pjv-planroom">
        <p className="pjv-planghost" aria-hidden="true" data-line={`${UPGRADE_LINE} `} data-link="See what Pro adds" />
        {planKnown && !isPro && (
          <p className="pjv-plan">
            <span>{UPGRADE_LINE}</span> <Link to="/plans">See what Pro adds</Link>
          </p>
        )}
        <p className="pjv-price"><ProPrice /></p>
        <p className="pjv-price pjv-priceghost" aria-hidden="true"><ProPriceRoom /></p>
      </div>

      {covering && <CoverDialog project={project} onPick={(kind) => setProjectCover(project.id, kind)} onClose={() => setCovering(false)} />}
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={onDelete}
        name={project.name}
        title={`Delete ${project.name}?`}
        action="Permanently delete"
        fieldLabel={`Type the project name to confirm deleting ${project.name}`}
        strip={savedColours.slice(0, 4).map((c) => c.hex)}
      />

      {exporting && createPortal(
        <Suspense fallback={null}>
          <ExportDialog onClose={() => setExporting(false)} preset={exportPreset} projectId={project.id} />
        </Suspense>,
        document.querySelector('.app-shell'),
      )}
    </div>
  )
}
