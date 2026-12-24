import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useProject } from '../contexts/ProjectContext'
import { useAuth } from '../contexts/AuthContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { readSessionHint } from '../utils/sessionHint'
import { NEW_PROJECT_STATE, guideEntry, startGuide } from '../utils/brandKitGuide'
import { getUsageCount } from '../utils/usageTracker'
import { claimSyncChannel, getSyncState, subscribeSync } from '../utils/syncStatus'
import { mostRecentProject } from '../utils/userHome'
import { COUNT_FAILED_NEW_MESSAGE } from '../utils/projectCount'
import { useServerAiUsage } from '../hooks/useServerAiUsage'
import useProjectIcons from '../hooks/useProjectIcons'
import useTryAgain from '../hooks/useTryAgain'
import { prefersReducedMotion } from '../components/spectrum/reducedMotion'
import { aiUsageToday, byRecent, projectSlots } from '../components/userhome/workspace'
import KitSheet, { FailedSheet, LoadingSheet } from '../components/dashboard/KitSheet'
import { StatusRow, TodayLine } from '../components/dashboard/StatusRow'
import ParkedLine from '../components/dashboard/ParkedLine'
import Shelf from '../components/dashboard/Shelf'
import ToolsLauncher from '../components/dashboard/ToolsLauncher'
import BrandsBlock from '../components/dashboard/BrandsBlock'
import PlanLine from '../components/dashboard/PlanLine'
import { exampleKit, kitFromProject } from '../components/dashboard/kit'
import '../styles/pages/dashboard.css'

// ── YOUR WORKSPACE ──────────────────────────────────────────────────────────
//
// /projects: a status line (greeting or the offline note), the title with New project, one line for today
// (date, allowances), then the kit sheet. The sheet draws the newest project's four parts, each linking to
// the tool that made it, with the next step in the sheet's head. Components are in components/dashboard/.
//
// The sheet has one home for each state:
//   lead         the newest project that is not archived
//   example      UI L4B's own kit, as a sample, for a visitor who is signed out and for an account with no project
//   loading      the account's list has not answered yet (the session hint says there is an account)
//   failed       the list did not load; the offline note shows in the status line as well
//
// Managing one project (rename, duplicate, archive, delete, overwrite, its icon) lives on that project's
// own page, /projects/:id (ProjectDetail.jsx).

// A project's icon lives ON the project (`project.icon`). useProjectIcons is still called here, for its
// migration alone: it moves an icon an older version kept in this browser onto its project.

const subscribeOnline = (fn) => {
  window.addEventListener('online', fn)
  window.addEventListener('offline', fn)
  return () => { window.removeEventListener('online', fn); window.removeEventListener('offline', fn) }
}
const readOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false)

export default function Projects() {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const { plan, isPro, planKnown } = useSubscription()
  // `loading` alone settles to false while auth still has no user, so for a moment after sign-in answers the plan
  // is the free default, and a Pro account saw "See plans". `planKnown` waits for this account's own entitlement.
  const planLoading = !planKnown
  const { projects, projectsLoading, projectCountKnown, projectCountPending, canSaveProjects, projectLimit, atProjectLimit, resetDesign, loadProject, retryProjects } = useProject()
  useProjectIcons()
  const online = useSyncExternalStore(subscribeOnline, readOnline, () => true)
  const sync = useSyncExternalStore(subscribeSync, getSyncState, getSyncState)

  // Three states, not two: "we do not know yet" is its own. Treating it as signed out (which is what
  // `canSaveProjects` alone says while Firebase resolves) would show a returning user the example kit for the
  // second the auth round trip takes. `resolving` reads the same synchronous hint the router used.
  const [hintedSession] = useState(readSessionHint)
  const resolving = authLoading && hintedSession
  const signedOut = !canSaveProjects && !resolving

  // The cap is the account's, so a new project waits for the account's own count: `checking` while the
  // list is on its way, `unchecked` once it failed on a device that holds no copy of the account.
  const checking = !signedOut && !resolving && projectCountPending
  const unchecked = !signedOut && !resolving && !projectsLoading && !projectCountKnown

  const [capRefusal, setCapRefusal] = useState('')
  const capBtnRef = useRef(null)
  const capLinkRef = useRef(null)

  // The cap refusal is a popover by New project: it closes on Escape and on a press elsewhere.
  useEffect(() => {
    if (!capRefusal) return undefined
    capLinkRef.current?.focus({ preventScroll: true })
    const onKey = (e) => { if (e.key === 'Escape') { setCapRefusal(''); capBtnRef.current?.focus() } }
    const onDown = (e) => { if (!e.target.closest?.('.db-newwrap')) setCapRefusal('') }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown) }
  }, [capRefusal])

  // The "could not check" message goes once the list has loaded.
  useEffect(() => {
    if (!unchecked && capRefusal === COUNT_FAILED_NEW_MESSAGE) setCapRefusal('')
  }, [unchecked, capRefusal])

  // The refusal can open below the fold on a short window; `nearest` moves the page only as far as it takes.
  const showCap = useCallback((el) => {
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [])

  // A new blank project: the cap refusal first, then the default design and the walkthrough's first step,
  // with its orientation card open.
  const startNew = () => {
    if (checking) return
    if (unchecked) {
      setCapRefusal(COUNT_FAILED_NEW_MESSAGE)
      return
    }
    if (canSaveProjects && atProjectLimit) {
      setCapRefusal(`Your ${projects.length} ${projects.length === 1 ? 'project is' : 'projects are'} saved. Pro gives you as many as you like.`)
      return
    }
    setCapRefusal('')
    resetDesign()
    startGuide()
    navigate(guideEntry(null).path, { state: NEW_PROJECT_STATE })
  }

  const sorted = [...projects].sort(byRecent)
  const lead = mostRecentProject(sorted)
  // The account's own count from the server, once it answers; until then this browser's count.
  const serverAi = useServerAiUsage(canSaveProjects ? user?.uid : null, plan?.id)
  const ai = aiUsageToday(getUsageCount, plan, serverAi)
  const slots = projectSlots(projects.length, projectLimit)

  const hasProjects = projects.length > 0
  const loadingList = !signedOut && !resolving && projectsLoading && !hasProjects
  const syncError = sync.errors.find((e) => e.channel === 'projects')
  // Failed means the account's list has not been read and there is no copy of it here. It holds after the sync
  // error clears. Once the list was read, an empty one is empty, even when a later save is refused.
  const loadFailed = unchecked
  const offline = !online && !signedOut
  // Kept for as long as the failed line shows: a later write can clear the error that said so.
  const [sawRefused, setSawRefused] = useState(false)
  if (syncError?.refused && !sawRefused) setSawRefused(true)
  // When the read failed the block's own line says so; otherwise the notice is the only word of it, and on a
  // phone it sits above the tab bar. Before paint, so it never shows twice.
  const noticePlace = loadFailed ? 'said' : signedOut || resolving || loadingList ? null : 'foot'
  useLayoutEffect(() => (noticePlace ? claimSyncChannel('projects', noticePlace) : undefined), [noticePlace])
  const atCap = !!slots && !isPro && slots.used >= slots.limit

  const meters = !signedOut && !resolving && !planLoading && !loadFailed && !loadingList
    ? { isPro, ai, slots }
    : null

  const leadKit = lead ? kitFromProject(lead) : null
  const again = useTryAgain(retryProjects)
  let sheet
  if (resolving || loadingList || (checking && !lead)) sheet = <LoadingSheet />
  else if (loadFailed) sheet = <FailedSheet onRetry={retryProjects} />
  else if (signedOut) sheet = <KitSheet kit={exampleKit('out')} />
  else if (!lead) {
    // No project yet (or every project is archived): the example, with New project as its one next step.
    const kit = exampleKit('empty')
    sheet = <KitSheet kit={{ ...kit, pill: { text: 'New project' } }} onPill={startNew} />
  } else {
    // The latest brand's four parts and their links. The Brands block above already names every brand, so the sheet
    // stays folded and its summary does not say the name again.
    sheet = (
      <details className="dc-kitd">
        <summary>Latest brand: parts and links</summary>
        <KitSheet kit={leadKit} openHref={`/projects/${encodeURIComponent(lead.id)}`} onOpen={() => loadProject(lead.id)} />
      </details>
    )
  }

  // New brand: the control in the Brands block. Ink when signed out, outlined once there is work (and while the
  // list loads or fails to), and always shown once the list has loaded (the sheet's own pill does not replace it).
  // The refusal's dialog is drawn here whichever New project was pressed (this one or the Other projects tile),
  // so the wrap stays while a refusal is open.
  const showNew = !resolving
  const newControl = (showNew || capRefusal) && (
    <div className={`db-newwrap${signedOut ? ' out' : ''}`}>
      {showNew && (
        <button
          type="button"
          className="dc-btn2"
          ref={capBtnRef}
          onClick={() => (capRefusal ? setCapRefusal('') : startNew())}
          aria-haspopup={atCap || unchecked ? 'dialog' : undefined}
          aria-expanded={atCap || unchecked ? !!capRefusal : undefined}
          disabled={checking}
          aria-busy={checking || undefined}
        >
          New brand
        </button>
      )}
      {capRefusal && (
        <div className="db-pop cap" ref={showCap} role="dialog" aria-labelledby="db-cap-t" data-testid="project-create-refusal">
          <p id="db-cap-t">{capRefusal}</p>
          {capRefusal === COUNT_FAILED_NEW_MESSAGE
            ? <button type="button" className="db-textbtn" ref={capLinkRef} aria-disabled={again.busy || undefined} onClick={again.run}>{again.busy ? 'Trying…' : 'Try again'}</button>
            : <Link to="/plans" className="db-tl" ref={capLinkRef}>See plans</Link>}
        </div>
      )}
    </div>
  )

  // The plan's room, said once there are two or more projects on Free.
  const meter = meters && !isPro && slots && slots.used >= 2
    ? `${slots.used} of ${slots.limit} brands on Free`
    : ''
  const toolBrands = sorted.filter((p) => !p.archived)

  return (
    <div className="db">
      <div className="db-wrap">
        <div className="db-in">
          <div className="db-main">
            <ToolsLauncher projects={toolBrands} signedOut={signedOut} loading={resolving || loadingList}>
              <BrandsBlock
                projects={sorted}
                loading={resolving || loadingList}
                failed={loadFailed}
                refused={sawRefused}
                onRetry={retryProjects}
                onOpenBrand={loadProject}
                meter={meter}
                newControl={newControl}
                signedOut={signedOut}
              />
            </ToolsLauncher>
            <div className="dc-lower">
              <StatusRow resolving={resolving} signedOut={signedOut} offline={offline} />
              {/* The Brands block meter says the project count here, so the line does not repeat it. */}
              <TodayLine meters={meters} offline={offline} atCap={atCap} showProjects={false} />
              <ParkedLine />
              {sheet}
              <Shelf projects={projects} signedOut={signedOut} loading={resolving || loadingList} />
              <PlanLine loading={authLoading || loadingList || planLoading} signedOut={signedOut} isPro={isPro} />
            </div>
            <div className="db-end" />
          </div>
        </div>
      </div>
    </div>
  )
}
