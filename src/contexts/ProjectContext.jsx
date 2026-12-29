import { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { trackActivation } from '../utils/analytics'
// URGENT access: both sync effects are behind a truthy `uid`, so auth has
// already resolved to a signed-in person whose projects are being synced.
// See src/utils/firebaseAccess.js for patient vs urgent.
import { loadFirestore } from '../utils/firebaseAccess'
import {
  mergeProjects, projectListsEqual, pruneTombstones, stampParts, nextStamp, deleteStamp, designTime,
  pullRemoteProjects, writeRemoteProjects, syncFailureMessage, classifyError, sayKept,
} from '../utils/projectSync'
import { clearSyncEntry, reportSyncFailure, reportSyncNotice, reportSyncOk } from '../utils/syncStatus'
import { useAuth } from './AuthContext'
import { useSubscription } from './SubscriptionContext'
import { DEFAULT_DESIGN } from '../data/designDefaults'
import { onAccountApplied } from '../utils/accountEvents'
import { registerAccountFlush, registerUnsentCheck, registerUnstoredCheck } from '../hooks/useFirestoreSync'
import { createUnsentTracker } from '../utils/unsentTracker'
import { signOutMark } from '../utils/signOutClear'
import { projectSnapshot } from '../utils/designPatch'
import { planOverwrite } from '../utils/projectOverwrite'
import { droppedRamp } from '../utils/projectTints'
import { PARKED_KEY, PARKED_SHELF_KEY, designsMatch, dropParked, parkIfAtRisk, putBack, readParked, readShelf, takeParked } from '../utils/parkedDesign'
import { SESSION_AUTH, SESSION_DONE, SESSION_ON, markSession, readSession, stampEdited } from '../utils/kitSession'
import { editKey } from '../utils/brandKitChooser'
import { addSavedColour } from '../utils/savedColours'
import { countUnknownError } from '../utils/projectCount'
import { coverChoice } from '../components/workspace/coverKinds'
import { sharedStore, deleteWithTombstone, changeExisting, changedElsewhereError, notSavedError } from '../utils/sharedStore'

const ProjectContext = createContext()

// What the toast says when unsaved work has been moved out of the way.
const PUT_ASIDE = 'Started a new brand kit. Your last one is in Your workspace.'
const PUT_ASIDE_OPENED = 'Your unsaved brand kit is in Your workspace.'
// A save that reached neither this browser's storage nor the account, and one with no project left to update.
const UNDO_LATE = 'That project has changed since, so it was left as it is now.'
// A design opened from this project, which has not been saved since.
const savesWhole = (design, project, opts) => {
  const { projectId, at } = design.source || {}
  return !opts.keepMissing && projectId === project.id && !!at && at === designTime(project)
}
const NOTHING_TO_SAVE = 'You haven’t made any changes yet, so nothing was saved.'
const UPDATE_GONE = 'That project was deleted, so it wasn’t updated. Your work is kept here. Save it as a new project.'

// Offline, a change storage refuses would live only until the tab closes, so a
// save says it failed. Online it is held in the tab and sent to the account.
const holdRefused = () => ({ keepRefused: globalThis.navigator?.onLine !== false })

const CURRENT_KEY = 'vs-current-design'
const PROJECTS_KEY = 'vs-projects'
// Deletes, recorded so they can PROPAGATE. Kept in a key of their own rather
// than as `deleted: true` inside vs-projects, because every reader of that key
// — the save cap, the User Home's figures, 58-flows-project-lifecycle's store
// assertions — counts its length, and a soft-deleted record living in it would
// have made the cap refuse a save for a project the user had thrown away.
const TOMBSTONES_KEY = 'vs-project-tombstones'

// DEFAULT_DESIGN moved to src/data/designDefaults.js and is re-exported here, so
// every existing `import { DEFAULT_DESIGN } from '../contexts/ProjectContext'`
// keeps working unchanged.
//
// It moved because the User Home now COMPARES a saved project against it to
// answer “which parts of this system has anyone actually built?”, and that read
// has to be DOM-free to be testable — importing this file pulls in React, the
// auth context and the Firestore SDK. The alternative was hard-coding ‘Inter’,
// 16 and 1.25 into the progress logic, where a change to the defaults would
// silently make the progress display lie.
export { DEFAULT_DESIGN }

function loadCurrent() {
  try {
    const raw = localStorage.getItem(CURRENT_KEY)
    if (!raw) return DEFAULT_DESIGN
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_DESIGN, ...parsed }
  } catch {
    return DEFAULT_DESIGN
  }
}

function saveCurrent(design) {
  try {
    localStorage.setItem(CURRENT_KEY, JSON.stringify(design))
  } catch { /* quota */ }
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

// Cross-device sync. THE MERGE RULES, THE DOCUMENT SHAPE AND THE MIGRATION NOW
// LIVE IN src/utils/projectSync.js — they were here, which meant they could not
// be tested without React, a router and the Firebase SDK, and so were not. All
// four defects the 2026-09-06 review found in them were unit-testable in a line
// once they were somewhere a unit test could reach.
//
// What stayed here is the WIRING: when to pull, when to push, what to write to
// localStorage, and what to put on screen when either one fails.
const PUSH_DEBOUNCE_MS = 1500

// A network step of the account's pull (a read, or the migration) that has not answered by now takes the
// failure path. The pull can take several steps, so the limit is per step. Until the pull answers, New
// project waits on a device with no copy and saves wait on the count.
const PULL_TIMEOUT_MS = 15000
// How long to wait before reading again.
const SIGNED_OUT_WAIT_MS = 3000

// After a save that found no connection, how long until it is tried once more by itself.
const OFFLINE_RETRY_MS = 30000

function withTimeout(promise, ms) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Reading the account’s projects timed out')), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

// The channel this provider reports into. See src/utils/syncStatus.js.
const SYNC_CHANNEL = 'projects'

// The conflict sentence. Written here because it is the answer to "what does
// the user see when two devices disagree", and that answer is: the newer copy,
// plus a line saying so. Never a silent swap, and never a discarded edit — the
// merge keeps the newer side of every project and reports which ones moved.
function conflictMessage(replaced, removed) {
  const parts = []
  if (replaced.length) {
    const names = replaced.slice(0, 2).map((p) => `“${p.name}”`).join(' and ')
    parts.push(replaced.length === 1
      ? `${names} was edited on another device. You’re now looking at that newer version.`
      : `${replaced.length} projects (${names}…) were edited on another device. You’re now looking at the newer version of each.`)
  }
  if (removed.length) {
    const names = removed.slice(0, 2).map((p) => `“${p.name}”`).join(' and ')
    parts.push(removed.length === 1
      ? `${names} was deleted on another device, so it’s gone from here too.`
      : `${removed.length} projects deleted on another device (${names}…) are gone from here too.`)
  }
  return parts.join(' ')
}

export function ProjectProvider({ children }) {
  const { user, loading: authLoading } = useAuth()
  const { plan } = useSubscription()
  const userKey = user?.email?.toLowerCase() || null

  const uid = user?.uid || null

  // Free-tier save cap. Read live from the active plan so it stays in one place
  // (SubscriptionContext) — Pro resolves to Infinity, so this is a no-op for Pro.
  const projectLimit = plan?.limits?.projects ?? Infinity

  const [design, setDesign] = useState(loadCurrent)
  // Shared with every other open tab, so each change is made on the stored copy (utils/sharedStore).
  const [tombstoneStore] = useState(() => sharedStore(TOMBSTONES_KEY))
  const [projectStore] = useState(() => sharedStore(PROJECTS_KEY, undefined, {
    tombstones: (account) => tombstoneStore.read()[account],
  }))
  const [allProjects, setAllProjects] = useState(projectStore.read)
  const [allTombstones, setAllTombstones] = useState(tombstoneStore.read)
  const reloadProjects = useCallback(() => {
    setAllProjects(projectStore.read())
    setAllTombstones(tombstoneStore.read())
  }, [projectStore, tombstoneStore])

  // Who is signed in now, for work that finishes after an await.
  const uidRef = useRef(uid)
  useEffect(() => { uidRef.current = uid }, [uid])
  // An account leaving this tab takes what storage refused with it. Signing out announces only
  // the keys it removed, and a key whose every write was refused was never there.
  useEffect(() => {
    if (!uid) return
    return () => {
      projectStore.forget()
      tombstoneStore.forget()
      reloadProjects()
    }
  }, [uid, projectStore, tombstoneStore, reloadProjects])

  // Cross-device sync plumbing (mirrors src/hooks/useFirestoreSync.js):
  //  - suppressPushRef: set while/just after a pull so the resulting state
  //    update does not bounce straight back as a redundant push.
  //  - pushTimerRef: debounce handle for the push effect.
  const suppressPushRef = useRef(false)
  const pushTimerRef = useRef(null)
  // Edits the account has not received yet (see utils/unsentTracker).
  const [unsentTracker] = useState(createUnsentTracker)
  const unsentRef = useRef(unsentTracker)
  // What each per-project document on the account holds, as of the last pull
  // or push. See writeRemoteProjects(): it limits a push to what changed here.
  const storedRef = useRef(new Map())
  // The account whose list `storedRef` was read from. Until a read succeeds a push can't know what
  // it would write over, so it checks each project's own document first (writeRemoteProjects, `unread`).
  const storedUidRef = useRef(null)
  // The sign-out mark this visit began with. A read answered under another one is not kept.
  const markRef = useRef(null)
  // The account whose first pull has finished, whether it worked or not. A
  // device with no local copy of an account's projects has an empty list until
  // then, so "no such project" cannot be said before it (see projectsLoading).
  const [pulledUid, setPulledUid] = useState(null)
  // The account whose list was READ, and merged into this device's copy. The count a cap
  // is checked against is the account's only from then on (see projectCountKnown).
  const [countedUid, setCountedUid] = useState(null)
  // Signing out forgets both, so the same account signing back in starts unread again.
  useEffect(() => {
    if (!uid) { setPulledUid(null); setCountedUid(null) }
  }, [uid])

  // The working design as the last write left it. A replace (reset, open a
  // project) sets it at once, so a second call in the same tick checks the
  // design that is really there and not the previous render's.
  const designRef = useRef(design)

  // Auto-persist current design
  // "Last edited" is stamped when the design's work changes (see editKey), never
  // on the first run: opening the app is not an edit, nor is the board restating it.
  const persistedRef = useRef(null)
  useEffect(() => {
    designRef.current = design
    const text = editKey(design)
    if (persistedRef.current !== null && persistedRef.current !== text) stampEdited()
    persistedRef.current = text
    saveCurrent(design)
  }, [design])

  // A sign-in or sign-out in this tab reopens the brand kit question. The first
  // settled answer from the auth provider is the session being restored, not a
  // change, so only a later change of account counts.
  const settledAuthRef = useRef({ seen: false, key: null })
  useEffect(() => {
    if (authLoading) return
    const settled = settledAuthRef.current
    if (!settled.seen) { settledAuthRef.current = { seen: true, key: userKey }; return }
    if (settled.key !== userKey) { settled.key = userKey; markSession(SESSION_AUTH) }
  }, [authLoading, userKey])

  // The working design follows the account: when the
  // account's copy is written into storage — at sign-in on a second device, or
  // back to the blank design at sign-out — every tool shows it now.
  useEffect(() => onAccountApplied([CURRENT_KEY], () => setDesign(loadCurrent())), [])

  // Sign-out removes the saved projects from this browser (utils/signOutClear).
  // The lists in state are read again, or the next save would write the
  // previous person's projects straight back into storage.
  useEffect(() => onAccountApplied([PROJECTS_KEY, TOMBSTONES_KEY], () => {
    projectStore.forget()
    tombstoneStore.forget()
    reloadProjects()
  }), [projectStore, tombstoneStore, reloadProjects])

  // Another tab saved, edited or deleted a project (a null key is a cleared store).
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== null && e.key !== PROJECTS_KEY && e.key !== TOMBSTONES_KEY) return
      // Removed, not rewritten: signed out in another tab, so nothing held here may be written back.
      if (e.newValue === null) {
        if (e.key !== TOMBSTONES_KEY) projectStore.forget()
        if (e.key !== PROJECTS_KEY) tombstoneStore.forget()
      }
      reloadProjects()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [projectStore, tombstoneStore, reloadProjects])

  const projects = useMemo(() => {
    if (!userKey) return []
    return allProjects[userKey] || []
  }, [allProjects, userKey])

  const tombstones = useMemo(() => {
    if (!userKey) return {}
    return allTombstones[userKey] || {}
  }, [allTombstones, userKey])

  // A save's success toast. Asked right after the change, so it reads what that write did.
  const sayProjectKept = useCallback((say, message, ...rest) => (
    sayKept(say, projectStore.holding(), message, ...rest)
  ), [projectStore])
  const projectsHeld = useCallback(() => projectStore.holding(), [projectStore])

  // Every change to an account's list goes through here: `change` gets the latest stored list.
  // False when the write was refused and `opts` said not to hold it.
  const writeProjects = useCallback((change, opts) => {
    tombstoneStore.flush()
    const next = projectStore.update(userKey, (list) => change(list || []), opts)
    if (next) setAllProjects(next)
    return !!next
  }, [projectStore, tombstoneStore, userKey])
  const latestProjects = useCallback(() => projectStore.read()[userKey] || [], [projectStore, userKey])

  const updateDesign = useCallback((patch) => {
    setDesign(prev => {
      const next = { ...prev }
      for (const [key, value] of Object.entries(patch)) {
        if (value && typeof value === 'object' && !Array.isArray(value) && prev[key] && typeof prev[key] === 'object' && !Array.isArray(prev[key])) {
          next[key] = { ...prev[key], ...value }
        } else {
          next[key] = value
        }
      }
      return next
    })
  }, [])

  const setPalette = useCallback((patch) => {
    updateDesign({ palette: patch })
  }, [updateDesign])

  const setFonts = useCallback((patch) => {
    updateDesign({ fonts: patch })
  }, [updateDesign])

  const setTypeScale = useCallback((patch) => {
    updateDesign({ typeScale: patch })
  }, [updateDesign])

  const setStates = useCallback((patch) => {
    updateDesign({ states: patch })
  }, [updateDesign])

  const setTints = useCallback((patch) => {
    updateDesign({ tints: patch })
  }, [updateDesign])

  const setGradient = useCallback((patch) => {
    updateDesign({ gradient: patch })
  }, [updateDesign])

  // Take a parked design back as the working design, exactly as it was parked.
  // A tool reads the design once, as it opens, so `restoredCount` goes up and
  // the Create tool on screen opens again on it (see CreateTool).
  // `onRestore(design)` is for a screen that needs to tidy up after that (the
  // palette board drops the shared link's colours from the address).
  const [restoredCount, setRestoredCount] = useState(0)
  // Open the Create tool on screen again on the working design, as it is now.
  const remountTool = useCallback(() => setRestoredCount((n) => n + 1), [])
  // The slot that holds work put aside, mirrored here so a screen can show it.
  const [parked, setParkedSlot] = useState(() => { try { return readParked(localStorage) } catch { return null } })
  // How many more kits wait behind the one shown (see parkedDesign's shelf).
  const [parkedMore, setParkedMore] = useState(() => { try { return readShelf(localStorage).length } catch { return 0 } })
  const setParked = useCallback((slot) => {
    setParkedSlot(slot)
    try { setParkedMore(readShelf(localStorage).length) } catch { setParkedMore(0) }
  }, [])
  useEffect(() => onAccountApplied([PARKED_KEY, PARKED_SHELF_KEY], () => { try { setParked(readParked(localStorage)) } catch { setParked(null) } }), [setParked])
  const restoreParked = useCallback((slot, onRestore) => {
    let restored = null
    try { restored = takeParked(slot, localStorage) } catch { /* storage blocked */ }
    if (!restored) return
    designRef.current = restored
    setDesign(restored)
    try { setParked(readParked(localStorage)) } catch { setParked(null) }
    stampEdited()
    onRestore?.(restored)
    setRestoredCount((n) => n + 1)
  }, [setParked])

  // Before the working design is replaced: if it holds work nobody has saved,
  // put it in the parking slot and say so, with a button that brings it back.
  // `message` and `label` word the toast. Returns true when it was parked now.
  // Parking never creates a project, so it never meets the project cap.
  const parkWorkingDesign = useCallback(({ message = PUT_ASIDE, label = 'Undo', onRestore } = {}, list) => {
    let parked = { slot: null, fresh: false }
    try {
      parked = parkIfAtRisk({
        design: designRef.current,
        projects: list || allProjects[userKey] || [],
        storage: localStorage,
      })
    } catch { /* storage blocked: nothing can be parked, the replace goes ahead as before */ }
    if (!parked.slot || !parked.fresh) {
      // A write that failed part way may still have moved a kit; show storage as it is.
      try { setParked(readParked(localStorage)) } catch { /* storage blocked */ }
      return false
    }
    const { slot } = parked
    setParked(slot)
    window.dispatchEvent(new CustomEvent('uil4b:toast', {
      detail: { message, type: 'info', action: { label, onAction: () => restoreParked(slot, onRestore) } },
    }))
    return true
  }, [allProjects, userKey, restoreParked, setParked])

  // True from sign-in until the account's projects have been read once. The
  // list above may be missing projects that exist on the account until then.
  const projectsLoading = !!uid && pulledUid !== uid
  // Whether the number of projects on this device can be used for the cap. It can once the
  // account's list was read, and for a device that already holds a copy of the account, whether
  // the read is still running or failed (a returning session keeps saving against the cached
  // count, and the merge that follows only ever blocks the NEXT new project, never removes one).
  // A device with no copy has an empty list that says nothing about the account.
  const hasDeviceCopy = (allProjects[userKey] || []).length > 0
  const projectCountKnown = !uid || countedUid === uid || hasDeviceCopy
  // No cached copy and the account has not answered yet: a new project has to wait.
  const projectCountPending = projectsLoading && !projectCountKnown

  const saveProject = useCallback((name, opts = {}) => {
    if (!userKey) throw new Error('Sign in to save projects')
    // A new project takes a slot, and the slots taken are the account's, not this device's.
    if (!projectCountKnown) throw countUnknownError(projectsLoading)
    // Free-tier cap: block a NEW save once the allowance is reached. Never
    // touches existing projects (non-destructive) and never blocks sync merges.
    const current = latestProjects()
    if (current.length >= projectLimit) {
      throw new Error(`Your ${current.length} ${current.length === 1 ? 'project is' : 'projects are'} saved. Pro gives you as many as you like.`)
    }
    const id = newId()
    const base = opts.blank ? DEFAULT_DESIGN : (opts.from || design)
    // `identityName` and `patch` fold a caller's same-event changes into the
    // saved copy (see utils/designPatch.js).
    const snapshot = projectSnapshot(base, opts)
    const project = {
      id,
      name: name.trim() || `Project ${new Date().toLocaleDateString()}`,
      design: JSON.parse(JSON.stringify(snapshot)),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    if (!writeProjects((list) => [...list, project], holdRefused())) throw notSavedError()
    // P-001 ACTIVATION. A saved project is the first thing that requires an
    // account and survives the session — the audit's own definition of the
    // first real win — so this is the moment the product became useful to
    // someone. Fired after the write succeeds, and only for a genuine save:
    // `opts.blank` creates an empty shell, which is a container, not work.
    if (!opts.blank) {
      try { trackActivation('project', 'save') } catch { /* never break a save */ }
      // The working design now IS this project: it carries the same changes the
      // saved copy was given, and remembers where it came from.
      if (!opts.from) setDesign(prev => ({ ...projectSnapshot(prev, opts), source: { projectId: id, at: project.updatedAt } }))
    }
    return id
  }, [design, userKey, latestProjects, writeProjects, projectLimit, projectCountKnown, projectsLoading])

  /**
   * Copy a project, cap and all.
   *
   * THE CAP IS RE-CHECKED HERE rather than trusted from the caller. Duplicating
   * is a NEW save — it takes a slot — so it has to answer to the same rule
   * saveProject() answers to, and it throws the same message. A duplicate button
   * that quietly created a fourth project on a three-project plan would be the
   * cap leaking, and the cap is the thing Pro sells.
   *
   * The copy is a deep clone with a fresh id and fresh timestamps. It carries the
   * DESIGN, not the identity: `archived` is deliberately not copied, because
   * duplicating something you have put away in order to work on the copy is the
   * whole reason to duplicate an archived project.
   */
  const duplicateProject = useCallback((id) => {
    if (!userKey) throw new Error('Sign in to save projects')
    // No known-count check as in saveProject(): the source is in this list, so the list has been read.
    const current = latestProjects()
    if (current.length >= projectLimit) {
      throw new Error(`Your ${current.length} ${current.length === 1 ? 'project is' : 'projects are'} saved. Pro gives you as many as you like.`)
    }
    const source = current.find((p) => p.id === id)
    if (!source) throw new Error('That project no longer exists')
    const now = new Date().toISOString()
    const copy = {
      id: newId(),
      name: `${source.name} copy`,
      design: JSON.parse(JSON.stringify(source.design)),
      ...(source.savedColors ? { savedColors: JSON.parse(JSON.stringify(source.savedColors)) } : null),
      ...(source.cover ? { cover: source.cover, coverAt: now } : null),
      createdAt: now,
      updatedAt: now,
    }
    if (!writeProjects((list) => [...list, copy], holdRefused())) throw notSavedError()
    return copy.id
  }, [userKey, latestProjects, writeProjects, projectLimit])
  // Only what the patch names gets a new time, so saving a name never outranks a newer design.
  // `opts.touch === false` writes the patch and leaves `updatedAt` alone. "Last edited" and the
  // workspace's lead project are read from `updatedAt`, so a change that is not an edit of the
  // design (the icon) must not move a project to the front. The caller stamps its own field
  // (`iconAt`) so the change still syncs.
  const updateProject = useCallback((id, patch, opts) => {
    if (!userKey) return
    const touch = opts?.touch !== false
    writeProjects((list) => list.map(p => p.id === id
      ? {
        ...p,
        ...patch,
        ...(patch.iconAt ? { iconAt: nextStamp(p.iconAt, patch.iconAt) } : null),
        ...(touch ? stampParts(p, ['name', 'archived', 'design'].filter((part) => part in patch)) : null),
      }
      : p))
  }, [userKey, writeProjects])

  // The cover a person picked for a project. Like the icon it is not an edit of the design, so it
  // carries its own time and leaves `updatedAt` alone.
  const setProjectCover = useCallback((id, cover) => {
    if (!userKey) return
    writeProjects((list) => list.map(p => p.id === id
      ? { ...p, cover: coverChoice(cover), coverAt: nextStamp(p.coverAt) }
      : p))
  }, [userKey, writeProjects])

  // Keep one colour on an existing project (see utils/savedColours.js). It adds
  // to a project that is already there, so it never takes a project slot and
  // does not meet the cap. A colour already on the project changes nothing.
  // Returns { added, hex }.
  const saveColourToProject = useCallback((id, hex, name) => {
    if (!userKey) throw new Error('Sign in to save projects')
    const project = latestProjects().find((p) => p.id === id)
    if (!project) throw new Error('That project no longer exists')
    const at = new Date().toISOString()
    const result = addSavedColour(project.savedColors, hex, { name, at })
    if (!result.added) return { added: false, hex: result.hex }
    const kept = writeProjects((list) => list.map(p => p.id === id
      // `colorsAt`, not `updatedAt`: a saved colour is not an edit to the design, so it must not
      // outrank another device's design edit in the newest-wins merge (projectSync unions the
      // colours by hex instead).
      ? { ...p, savedColors: addSavedColour(p.savedColors, hex, { name, at }).list, colorsAt: nextStamp(p.colorsAt, at) }
      : p), holdRefused())
    if (!kept) throw notSavedError()
    return { added: true, hex: result.hex }
  }, [userKey, latestProjects, writeProjects])

  const renameProject = useCallback((id, name) => {
    updateProject(id, { name: name.trim() })
  }, [updateProject])

  // What saving the working design over this project would replace and keep (utils/projectOverwrite).
  // `own` is a design opened from this project that nobody has saved since; it is stored whole.
  // `dropped` is the oldest kept tint set, when an own save would push it out for a new one.
  // Null when there is no such project any more.
  const overwritePlan = useCallback((id, opts = {}) => {
    const project = latestProjects().find((p) => p.id === id)
    if (!project) return null
    const board = projectSnapshot(design, opts)
    const plan = planOverwrite(project.design, board)
    if (plan.empty || !savesWhole(design, project, opts)) return { ...plan, own: false }
    return { ...plan, own: true, unchanged: designsMatch(board, project.design), dropped: droppedRamp(project.design, board) }
  }, [design, latestProjects])

  // `opts` folds a caller's same-event changes into the saved copy, as saveProject does.
  // A part the working design does not hold keeps its saved version. The exception is a design
  // opened from this same project, which has not been saved since (`source.at`): it began with
  // every part, so one that is back on its default was put there. `opts.keepMissing` is for a
  // control that cannot show the difference.
  // Throws when there is no such project any more, so no caller can report an update that did not happen.
  // Returns an undo, which throws in words when it can no longer put the project back.
  const overwriteProject = useCallback((id, opts = {}) => {
    if (!userKey) return undefined
    if (!latestProjects().some((p) => p.id === id)) {
      reloadProjects()
      throw new Error(UPDATE_GONE)
    }
    const board = projectSnapshot(design, opts)
    let at = null
    let plan = null
    let before = null
    let after = null
    let wasCurrent = false
    const next = changeExisting(projectStore, userKey, id, (p) => {
      const { projectId, at: openedAt } = design.source || {}
      // The board was opened from this project, which has been saved somewhere else since. A caller that
      // asks to be told gets to write only what was changed here.
      if (opts.ifCurrent && projectId === id && openedAt && openedAt !== designTime(p)) throw changedElsewhereError()
      wasCurrent = projectId === id && !!openedAt && openedAt === designTime(p)
      const whole = savesWhole(design, p, opts)
      plan = planOverwrite(p.design, board)
      // An empty design is never a save, not even over the project it came from.
      if (plan.empty) throw new Error(NOTHING_TO_SAVE)
      if (whole) plan = null
      before = p.design
      after = JSON.parse(JSON.stringify(plan ? plan.design : board))
      const stamps = stampParts(p, ['design'])
      at = stamps.designAt
      return { ...p, design: after, ...stamps }
    }, holdRefused())
    if (!next) throw notSavedError()
    setAllProjects(next)
    // The board becomes the project, unless it holds something the project did not take: then it
    // is left as it is. `at` is only for a board that held every part, so a tool still showing a
    // default can never write that default over a part the project kept.
    const boardBefore = design
    const boardNow = {
      ...(plan?.left ? board : { ...DEFAULT_DESIGN, ...after }),
      source: !plan || designsMatch(board, after) ? { projectId: id, at } : { projectId: id },
    }
    designRef.current = boardNow
    setDesign(boardNow)

    return () => {
      if (uidRef.current !== uid) throw new Error(UNDO_LATE)
      const held = latestProjects().find((p) => p.id === id)
      if (!held || !designsMatch(held.design, after)) { reloadProjects(); throw new Error(UNDO_LATE) }
      let undoneAt = null
      const undone = changeExisting(projectStore, userKey, id, (p) => {
        const stamps = stampParts(p, ['design'])
        undoneAt = stamps.designAt
        return { ...p, design: before, ...stamps }
      }, holdRefused())
      if (!undone) throw notSavedError()
      setAllProjects(undone)
      // The board goes back too, unless it has been worked on since.
      if (designsMatch(designRef.current, boardNow)) {
        // The project is as it was when this board was opened from it, so the board is current again.
        const back = wasCurrent ? { ...boardBefore, source: { ...boardBefore.source, at: undoneAt } } : boardBefore
        designRef.current = back
        setDesign(back)
        remountTool()
      }
    }
  }, [design, uid, userKey, latestProjects, reloadProjects, projectStore, remountTool])

  // Change the design of a project that is not the one on the board. `change` is given the design
  // as it is stored at the moment of writing. Throws in words when the project is gone or nothing
  // could be stored, so no caller can report an update that did not happen.
  const changeProjectDesign = useCallback((id, change) => {
    if (!userKey) throw new Error('Sign in to save projects')
    if (!latestProjects().some((p) => p.id === id)) {
      reloadProjects()
      throw new Error(UPDATE_GONE)
    }
    const next = changeExisting(projectStore, userKey, id, (p) => (
      { ...p, design: change(p.design), ...stampParts(p, ['design']) }
    ), holdRefused())
    if (!next) throw notSavedError()
    setAllProjects(next)
  }, [userKey, latestProjects, reloadProjects, projectStore])

  // Open a saved project as the working design. Unsaved work already on the
  // board is parked first. Returns true when it was parked (so a caller with a
  // toast of its own can leave it to this one), false when nothing was, and null
  // when there is no such project to open (signed out, deleted, or not yet pulled
  // to this device).
  const loadProject = useCallback((id) => {
    if (!userKey) return null
    const list = allProjects[userKey] || []
    const project = list.find(p => p.id === id)
    if (!project) return null
    const parked = parkWorkingDesign({ message: `Opened ${project.name}. ${PUT_ASIDE_OPENED}` }, list)
    const next = { ...DEFAULT_DESIGN, ...project.design, source: { projectId: id, at: designTime(project) } }
    designRef.current = next
    setDesign(next)
    // Opening a project answers the brand kit question, and counts as an edit
    // now so the screen it opens on does not read the design as old. A kit just
    // finished keeps its mark: its export page opens it, and the next press asks.
    stampEdited()
    if (readSession() !== SESSION_DONE) markSession(SESSION_ON)
    return parked
  }, [allProjects, userKey, parkWorkingDesign])

  /**
   * Delete, and RECORD THE DELETE.
   *
   * Removing the record from the local list was the whole of this function, and
   * it is why deletes did not propagate: the next pull found the project still
   * present in the remote list, saw no reason to drop it, and merged it back
   * in. A user who deleted a project on their laptop watched it reappear.
   *
   * The tombstone is what turns "absent here" into "deleted, at this time" —
   * the only form of the fact that survives a merge with a device that still
   * has the project. It carries a timestamp rather than a flag so that a design edit
   * made elsewhere AFTER the delete still wins (mergeProjects decides that),
   * because resurrecting work beats destroying it.
   */
  const deleteProject = useCallback((id) => {
    if (!userKey) return
    const at = deleteStamp(latestProjects().find((p) => p.id === id))
    const [list, notes] = deleteWithTombstone(projectStore, tombstoneStore, userKey, id,
      (mine) => pruneTombstones({ ...mine, [id]: at }))
    setAllProjects(list)
    setAllTombstones(notes)
  }, [userKey, latestProjects, projectStore, tombstoneStore])

  const resetDesign = useCallback((toast) => {
    parkWorkingDesign(toast)
    designRef.current = DEFAULT_DESIGN
    setDesign(DEFAULT_DESIGN)
    stampEdited()
    markSession(SESSION_ON)
  }, [parkWorkingDesign])

  // The parked brand kit, from Your workspace. Continue takes it back as the
  // working design (the board's own work goes into the slot if it is at risk),
  // Discard empties the slot and hands it back so the caller can offer Undo.
  const continueParked = useCallback(() => {
    const slot = readParked(localStorage)
    if (!slot) return null
    try { dropParked(localStorage) } catch { /* storage blocked */ }
    try { parkIfAtRisk({ design: designRef.current, projects: allProjects[userKey] || [], storage: localStorage }) } catch { /* storage blocked */ }
    try { setParked(readParked(localStorage)) } catch { setParked(null) }
    designRef.current = slot.design
    setDesign(slot.design)
    stampEdited()
    markSession(SESSION_ON)
    remountTool()
    return slot.design
  }, [allProjects, userKey, remountTool, setParked])
  // A kit waiting behind it moves into the slot. putBackParked (the Undo) puts
  // the kit back beside anything parked since, never over it.
  const discardParked = useCallback(() => {
    const slot = readParked(localStorage)
    try { dropParked(localStorage) } catch { /* storage blocked or full: shown as it is below */ }
    try { setParked(readParked(localStorage)) } catch { setParked(null) }
    return slot
  }, [setParked])
  const putBackParked = useCallback((slot) => {
    if (!slot) return
    try { putBack(slot, localStorage) } catch { /* storage blocked */ }
    try { setParked(readParked(localStorage)) } catch { /* storage blocked */ }
  }, [setParked])

  const archiveProject = useCallback((id) => {
    if (!userKey) return
    writeProjects((list) => list.map(p =>
      p.id === id ? { ...p, archived: !p.archived, ...stampParts(p, ['archived']) } : p
    ))
  }, [userKey, writeProjects])

  // ── NOTHING IS SEEDED. A NEW ACCOUNT STARTS EMPTY. ──────────────────────
  //
  // An effect here used to create a project called "Default Project" in any
  // account that had none, on first sign-in. It is gone, and the two things it
  // cost are the reason:
  //
  //   · IT SPENT A SLOT NOBODY ASKED FOR. The free plan saves three projects,
  //     the cap counts this array, and the seed was already in it — so a brand
  //     new free account had two slots, not three, and the first thing it had
  //     ever "saved" was an untouched copy of DEFAULT_DESIGN. Nobody built it
  //     and nobody could tell what it was for.
  //   · IT MADE THE EMPTY STATE UNREACHABLE. `/projects` renders a "No projects
  //     yet" panel that names the two tools to start with and offers the first
  //     save, and Onboarding's "Not now — take me to my projects" sends people
  //     straight at it. Signed in, the list was never empty, so that panel had
  //     never once been on a real screen. Measuring both
  //     favoured dropping the seed, so the empty state does the teaching and the
  //     cap means three.
  //
  // REMOVING THIS TAKES NOTHING AWAY FROM ANYONE. The effect only ever WROTE,
  // and only into an account whose list was empty; no code path deleted or
  // rewrote a project, here or anywhere. An existing account that already holds
  // a "Default Project" — whether it is untouched or has a year of work in it —
  // still holds it: the record lives in `vs-projects` under that account's key
  // and in the account's sync document, and both are read exactly as before.
  // What stops is the WRITE into an empty account, and only that.
  //
  // Do not put it back "so the tools have something to open". Every Create tool
  // works on the live working design (`vs-current-design`) and needs no saved
  // project at all; every surface that lists projects — the palette save menu,
  // SaveTypeSystem's overwrite list, ColorStudio's Load row, the icon save
  // picker — is already guarded by `projects.length > 0` and renders its create
  // path instead. tests/user-sim/73-hero-headline-new-account.spec.js holds all of it.

  // ── Cross-device sync ───────────────────────────────────────────────────
  //
  // THE EMPTY CATCH IS GONE, and that is the point of this half of the change.
  // Both effects below used to end in `catch {}`, which meant that once the
  // single sync document passed Firestore's 1 MiB ceiling, every push failed,
  // the user kept editing, localStorage kept working, and NOTHING SAID SO. A
  // new device then pulled the last list that fitted. That is the same defect
  // that hid the feedback queue's permission refusal this week, and the rule it
  // produced is the one these lines now follow: silent success is worse than
  // visible failure.
  //
  // So every outcome ends up in exactly one of three places:
  //   · reportSyncOk       — it worked; clear any standing failure.
  //   · reportSyncFailure  — it did not, with the reason and a Try again.
  //   · reportSyncNotice   — it worked and CHANGED something under the user.
  //
  // `retryRef` exists because the failure notice carries a retry button and the
  // function it must call is defined below the report that hands it over.
  const retryRef = useRef(null)
  const pushRef = useRef(null)
  const retry = useCallback(() => retryRef.current?.(), [])

  const failureMessage = useCallback((reason, detail) => syncFailureMessage(reason, detail, {
    held: projectStore.holding() || tombstoneStore.holding(),
  }), [projectStore, tombstoneStore])

  // Nothing here an account could be missing: no project, no noted delete, nothing storage refused. The unsent
  // mark can't say this, because every sign-in is marked until its first push lands.
  const nothingToSend = useCallback(() => !latestProjects().length
    && !Object.keys(tombstoneStore.read()[userKey] || {}).length
    && !projectStore.holding() && !tombstoneStore.holding(), [latestProjects, projectStore, tombstoneStore, userKey])

  // Merge what the account holds into this device's copy, and say what changed on screen.
  // Read from the store rather than from state: every mutator on this provider, in any tab,
  // writes through to storage before it returns.
  //
  // `answered` is for the answer to a save. It only speaks of projects this device still knows: a
  // sign-out in another tab may have cleared them while the save was on its way.
  const adopt = useCallback((account, { answered = false } = {}) => {
    const localList = latestProjects()
    const localTombstones = tombstoneStore.read()[userKey] || {}
    const here = new Set(localList.map((p) => p.id))
    const known = (id) => !answered || here.has(id) || !!localTombstones[id]
    const merged = mergeProjects(localList, account.list.filter((p) => known(p.id)), {
      localTombstones,
      remoteTombstones: Object.fromEntries(Object.entries(account.tombstones).filter(([id]) => known(id))),
    })
    // Deleted here: no news to this person.
    const removed = merged.removed.filter(({ id }) => here.has(id))
    if (!projectListsEqual(localList, merged.list)) writeProjects(() => merged.list)
    if (JSON.stringify(merged.tombstones) !== JSON.stringify(localTombstones)) {
      setAllTombstones(tombstoneStore.update(userKey, () => merged.tombstones))
    }
    // A conflict is news, not an error: the newer side of every project was
    // kept, and the user is told which ones moved under them.
    if (merged.replaced.length || removed.length) {
      reportSyncNotice(SYNC_CHANNEL, conflictMessage(merged.replaced, removed))
    }
  }, [latestProjects, writeProjects, tombstoneStore, userKey])

  const pullNow = useCallback(async (signal) => {
    if (!uid || !userKey) return
    suppressPushRef.current = true
    // Another account's map must never decide what this one pushes. A repeat read of the same account
    // keeps it, so if that fails, projects it already holds aren't checked again one by one.
    if (signal) { storedRef.current = new Map(); markRef.current = signOutMark() }
    storedUidRef.current = null
    // Signing out or switching account mid-read must leave nothing of this one behind.
    const stale = () => !!signal?.cancelled || uidRef.current !== uid
    let again = false
    try {
      const fs = await loadFirestore()
      if (stale()) return
      const remote = await pullRemoteProjects(fs, uid, { step: (promise) => withTimeout(promise, PULL_TIMEOUT_MS) })
      if (stale()) return
      // The visit this read belongs to may be over: keep nothing of it. A tab that is still signed in
      // reads again.
      if (signOutMark() !== markRef.current) {
        again = true
        setTimeout(() => {
          if (stale()) return
          markRef.current = signOutMark()
          retryRef.current?.()
        }, SIGNED_OUT_WAIT_MS)
        return
      }
      storedRef.current = remote.stored instanceof Map ? remote.stored : new Map()
      storedUidRef.current = uid

      adopt(remote)
      setCountedUid(uid)
      // The account's projects were read and merged, but moving them to one
      // document each was refused, so the account is not fully synced yet.
      if (remote.migration && !remote.migration.ok) {
        reportSyncFailure(SYNC_CHANNEL, failureMessage(remote.migration.reason), retry)
        return
      }
      reportSyncOk(SYNC_CHANNEL)
    } catch (error) {
      if (stale()) return
      const reason = classifyError(error)
      reportSyncFailure(SYNC_CHANNEL, failureMessage(reason), retry, { readOnly: nothingToSend(), refused: reason === 'permission-denied' })
    } finally {
      if (!stale() && !again) {
        setPulledUid(uid)
        // Release the suppression shortly after the merge settles so the next
        // genuine local edit can push — and then PUSH ONCE, unprompted.
        //
        // THE SECOND HALF IS NEW AND IT IS THE POINT. Before it, the push
        // effect ran exactly once, during the same commit in which the pull had
        // just set suppressPushRef, so it returned early and nothing rescheduled
        // it: a signed-in session pushed NOTHING until the user next edited a
        // project. Two consequences, and the second is the P1 itself —
        //
        //   · a device holding projects that had never reached the account kept
        //     holding them, indefinitely, in silence;
        //   · a write that Firestore would refuse (the 1 MiB ceiling) was not
        //     attempted, so the failure could not be reported, so a user could
        //     not learn that sync had stopped without editing something first.
        //
        // "Is my work reaching my account?" has to be answerable on load. It
        // costs one small document write per session.
        setTimeout(() => {
          if (stale()) return
          suppressPushRef.current = false
          pushRef.current?.()
        }, 1200)
      }
    }
  }, [uid, userKey, retry, failureMessage, adopt, nothingToSend])

  // A merge needs an answer from the account, so a save made with no connection fails instead of waiting.
  // It stays marked unsent, and goes again when the browser says it is back online, or once by itself
  // for a drop the browser never noticed.
  const offlineRetryRef = useRef({ timer: null, tried: false })
  const retryOffline = useCallback(() => {
    const wait = offlineRetryRef.current
    if (wait.tried) return
    wait.tried = true
    wait.timer = setTimeout(() => pushRef.current?.(), OFFLINE_RETRY_MS)
  }, [])
  useEffect(() => {
    const wait = offlineRetryRef.current
    // The message on show can name this account's projects, so it leaves with the account.
    return () => { clearTimeout(wait.timer); wait.tried = false; clearSyncEntry(SYNC_CHANNEL) }
  }, [uid])

  const pushNow = useCallback(async () => {
    if (!uid) return
    // A read that failed doesn't hold back what was changed here.
    const unread = storedUidRef.current !== uid
    // Ticket taken as the push starts: an edit made while it is in flight is not
    // in what it sends, so it must leave the mark in place.
    const ticket = unsentRef.current.begin()
    try {
      const fs = await loadFirestore()
      if (uidRef.current !== uid) return
      const result = await writeRemoteProjects(fs, uid, {
        list: projects, tombstones, stored: storedRef.current, unread,
      })
      // Marked before the account check: sign-out asks whether anything is still unsent.
      unsentRef.current.finish(ticket, !!result.ok)
      if (uidRef.current !== uid) return
      if (result.ok) {
        // A read that landed meanwhile knows the whole account; what this push saw is only part of it.
        const readSince = unread && storedUidRef.current === uid
        if (result.stored instanceof Map && !readSince) storedRef.current = result.stored
        // What was sent was merged with the account's copy, so this device shows the result.
        clearTimeout(offlineRetryRef.current.timer)
        offlineRetryRef.current.tried = false
        if (result.settled) adopt(result.settled, { answered: true })
        // Sent, but the list on screen may still be short of what the account holds, so the failed
        // read stays on show with its Try again. With nothing here, the page itself says so.
        if (unread && !readSince && projects.length) return
        reportSyncOk(SYNC_CHANNEL)
        return
      }
      if (result.reason === 'offline') retryOffline()
      const detail = result.reason === 'too-large'
        ? `${Math.round(result.bytes / 1024)} KB of a 1 MB limit`
        : null
      // With nothing here to send and the account unread, this is the failed read again, not a failed save.
      const readOnly = unread && nothingToSend()
      reportSyncFailure(SYNC_CHANNEL, failureMessage(result.reason, detail), retry, { readOnly, refused: result.reason === 'permission-denied' })
    } catch (error) {
      // loadFirestore() itself can reject on a deferred build whose chunk never
      // arrived. That is still a sync failure and still gets said out loud.
      if (uidRef.current !== uid) return
      if (classifyError(error) === 'offline') retryOffline()
      reportSyncFailure(SYNC_CHANNEL, failureMessage(classifyError(error)), retry)
    }
  }, [uid, projects, tombstones, retry, failureMessage, nothingToSend, adopt, retryOffline])

  // Declared BEFORE the pull effect on purpose: effects fire in declaration
  // order, so the retry is wired up before the first pull can fail and hand
  // the notice a button.
  useEffect(() => {
    // The pull pushes once it settles, read or not.
    retryRef.current = () => pullNow()
    pushRef.current = pushNow
  }, [pullNow, pushNow])

  // The sign-out buttons send what is pending before they sign out; the saved
  // projects are pending too for the moment between an edit and its push.
  useEffect(() => registerAccountFlush(() => pushRef.current?.()), [])

  // Sign-out clears the saved projects only when none of them is unsent. The
  // answer stays in the ref after the account is gone; if this provider itself
  // leaves first, the registry keeps it (utils/unsentTracker).
  useEffect(() => registerUnsentCheck(() => unsentRef.current.isUnsent()), [])
  // What storage refused is dropped at sign-out, so the warning there has to know.
  useEffect(() => registerUnstoredCheck(() => projectStore.holding() || tombstoneStore.holding()), [projectStore, tombstoneStore])

  // A new sign-in starts with nothing marked unsent. Declared before the pull
  // and push effects so an edit they see afterwards is marked on top of it.
  useEffect(() => {
    if (uid) unsentRef.current.reset()
  }, [uid])

  // PULL on login / uid change.
  useEffect(() => {
    if (!uid || !userKey) return
    const signal = { cancelled: false }
    pullNow(signal)
    return () => {
      signal.cancelled = true
      suppressPushRef.current = false
    }
  }, [uid, userKey, pullNow])

  // An account that could not be read (signed in offline) is tried again once the browser is
  // back; the pull then pushes what was edited meanwhile. One that was read is sent what is waiting.
  useEffect(() => {
    if (!uid) return
    const onOnline = () => {
      if (storedUidRef.current !== uid) pullNow()
      else if (unsentRef.current.isUnsent()) pushRef.current?.()
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [uid, pullNow])

  // PUSH (debounced) on any local change to the list OR to the tombstones —
  // a delete changes only the second, and before this it produced no push at
  // all, which is the other half of why deletes never propagated.
  useEffect(() => {
    if (!uid) return
    // From here until a push of THIS state succeeds, the account is behind.
    // Marked before the pull suppression check: an edit made in the moments
    // after sign-in is still unsent, and the push the pull schedules when it
    // releases clears the mark once it lands.
    unsentRef.current.markChanged()
    if (suppressPushRef.current) return
    if (pushTimerRef.current) clearTimeout(pushTimerRef.current)
    pushTimerRef.current = setTimeout(() => {
      // An account that was never read is tried again first; the pull pushes once it settles.
      if (storedUidRef.current === uid) pushNow()
      else pullNow()
    }, PUSH_DEBOUNCE_MS)
    return () => {
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current)
    }
  }, [uid, pushNow, pullNow])

  const value = {
    design,
    projects,
    canSaveProjects: !!userKey,
    projectsLoading,
    projectCountKnown,
    projectCountPending,
    // Read the account's projects again. Resolves once that read has answered, either way.
    retryProjects: retry,
    projectLimit,
    atProjectLimit: (allProjects[userKey] || []).length >= projectLimit,
    setPalette,
    setFonts,
    setTypeScale,
    setStates,
    setTints,
    setGradient,
    updateDesign,
    saveProject,
    duplicateProject,
    overwriteProject,
    changeProjectDesign,
    overwritePlan,
    // Exported for the workspace's project icon, which is stored ON the project so it syncs with
    // it. An icon write passes { touch: false } and stamps `iconAt` instead of `updatedAt`, so
    // choosing an icon never changes when a project was last edited.
    updateProject,
    setProjectCover,
    saveColourToProject,
    sayProjectKept,
    projectsHeld,
    renameProject,
    loadProject,
    deleteProject,
    archiveProject,
    resetDesign,
    parkWorkingDesign,
    restoredCount,
    remountTool,
    parked,
    parkedMore,
    continueParked,
    discardParked,
    putBackParked,
  }

  return (
    <ProjectContext.Provider value={value}>
      {children}
    </ProjectContext.Provider>
  )
}

export const useProject = () => useContext(ProjectContext)
