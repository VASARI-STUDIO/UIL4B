import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useLoginPrompt } from '../../contexts/LoginPromptContext'
import { useProject } from '../../contexts/ProjectContext'
import useCommunitySubmitGate from '../../hooks/useCommunitySubmitGate'
import { gradientToolUrl } from '../../data/gradientGallery'
import { TYPE_NAMES } from '../../utils/gradientCapabilities.js'
import { toSavedGradient } from '../../utils/gradientUseModel.js'
import { buildGradientPayload } from '../../utils/gradientSubmissions'
import { buildQueueRecord } from '../../utils/communityQueue'
import { publishToQueueOnce } from '../../utils/communityQueueApi'
import { isPostLimit } from '../../utils/communityLimits'
import { getOwnerHandle } from '../../utils/constants'
import { stashPendingSave, clearPendingSave, takePendingSave } from '../../utils/pendingSave'
import SaveShareMenu, { SaveShareItem } from '../tool/SaveShareMenu'
import CommunitySubmitDialog from '../tool/CommunitySubmitDialog'
import { paintStyle } from './paint.js'
// The shared menu and the submit dialog take their buttons and close control from the tool shell.
import '../../styles/deferred/tool-shell.css'

// How long a community submission waits for the queue before it says so. Offline,
// Firestore holds the write and never rejects.
const SUBMIT_TIMEOUT_MS = 8000
// A free-form document id for one submission (crypto.randomUUID where it exists).
const newSubmissionId = () => (globalThis.crypto?.randomUUID?.() ?? `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`)

const clone = (v) => JSON.parse(JSON.stringify(v))

/**
 * The toolbar's Save button and what it opens: name and save a project, overwrite one
 * (with an Undo), copy a link, and send the gradient to the community review queue.
 * `state` is the gradient on screen, `use` the use it is for; `toast(message, kind, options)`
 * is the app's toast. `onExport()` adds an Export row that opens the export dialog.
 */
export function SaveShare({ state, use, toast, onExport }) {
  const { projects, saveProject, overwriteProject, updateProject, canSaveProjects, projectCountPending } = useProject()
  const { user, loading: authLoading } = useAuth()
  const { requireLogin } = useLoginPrompt()

  const [saveOpen, setSaveOpen] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [saveNameError, setSaveNameError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saveNote, setSaveNote] = useState('')
  // A save waiting for the account to reach ProjectContext (see doSave).
  const [pendingSave, setPendingSave] = useState(null)
  const saveTriggerRef = useRef(null)
  // doSave waits on the sign-in popup; these say what became of the page meanwhile.
  const mountedRef = useRef(true)
  const saveOpenRef = useRef(false)
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])
  useEffect(() => { saveOpenRef.current = saveOpen }, [saveOpen])

  const saved = toSavedGradient(state)
  const mesh = state.type === 'mesh'
  const defaultSaveName = `${TYPE_NAMES[state.type] || 'Linear'} gradient`

  const closeSave = useCallback((reason) => {
    setSaveOpen(false)
    setSaveNote('')
    setSaveNameError('')
    setPendingSave(null)
    // A closed menu has nothing to reopen on a remount.
    clearPendingSave()
    // Keyboard and the row actions hand focus back to the button; a press outside
    // is already somewhere else.
    if (reason !== 'outside') saveTriggerRef.current?.focus()
  }, [])
  const toggleSave = () => {
    if (saveOpen) { closeSave('button'); return }
    setSaveName(defaultSaveName)
    setSaveNameError('')
    setSaveError('')
    setSaveNote('')
    setSaveOpen(true)
  }

  // Back from onboarding after signing up to save: reopen the menu with the name typed
  // before. Decided once per mount, when the account is first known.
  const restoreCheckedRef = useRef(false)
  useEffect(() => {
    if (authLoading || restoreCheckedRef.current) return
    restoreCheckedRef.current = true
    if (!user) return
    const stashed = takePendingSave('gradient')
    if (stashed == null) return
    setSaveName(stashed || defaultSaveName)
    setSaveNote('You’re signed in. Press Save to finish.')
    setSaveOpen(true)
  }, [authLoading, user, defaultSaveName])

  // The account is asked for before the name: a signed-out visitor pressing Save with an
  // empty name meets the sign-in, not a refusal about the name.
  const doSave = async () => {
    if (!canSaveProjects) {
      // A new account is sent to onboarding, which unmounts this page; the stash lets
      // the page reopen the menu with the name when it comes back.
      stashPendingSave('gradient', saveName.trim())
      const signedIn = await requireLogin('save this gradient to your account', { free: true, signup: true })
      if (!mountedRef.current) return
      if (!signedIn) { clearPendingSave(); setPendingSave(null); return }
      // Closed while the sign-in was open: nothing to finish.
      if (!saveOpenRef.current) { clearPendingSave(); return }
    }
    const name = saveName.trim()
    if (!name) { clearPendingSave(); setSaveNameError('Name the project to save it.'); return }
    // The save runs in the effect below: right after sign-in this closure still holds the
    // signed-out `saveProject`, which throws.
    setPendingSave(name)
  }
  useEffect(() => {
    if (pendingSave == null || !canSaveProjects || projectCountPending) return
    setPendingSave(null)
    clearPendingSave()
    try {
      saveProject(pendingSave)
      closeSave('item')
      toast?.('Project saved')
    } catch (err) {
      // The free cap's refusal stays under the field, with the way forward as a link.
      setSaveError(err?.message || 'Couldn’t save')
    }
  }, [pendingSave, canSaveProjects, projectCountPending, saveProject, closeSave, toast])

  // Overwriting replaces a project in one press, so the toast carries an Undo that puts the
  // project's earlier design (and its edited time) back.
  const overwriteWith = (project) => {
    const before = projects.find((p) => p.id === project.id)
    const snapshot = before ? { design: clone(before.design), updatedAt: before.updatedAt } : null
    try {
      overwriteProject(project.id)
      closeSave('item')
      toast?.('Updated: ' + project.name, 'success', snapshot ? {
        action: {
          label: 'Undo',
          onAction: () => updateProject(project.id, { design: snapshot.design, updatedAt: snapshot.updatedAt }, { touch: false }),
        },
      } : null)
    } catch (err) {
      toast?.(err?.message || 'Couldn’t save', 'error')
    }
  }

  // Free, no account. A link is not an export, so it writes the clipboard here.
  const copyLink = async () => {
    closeSave('item')
    const url = `${window.location.origin}${gradientToolUrl({
      type: mesh ? 'Mesh' : saved.type,
      angle: saved.angle,
      stops: saved.stops,
      gi: saved.space,
      centre: saved.artwork?.centre,
      src: 'link',
    })}`
    try {
      await navigator.clipboard.writeText(url)
      toast?.('Link copied')
    } catch {
      toast?.('Couldn’t copy the link. Copy it from the address bar after saving.', 'error')
    }
  }

  // ── Submit to the community ──
  // The one write is the account's review queue. The form stays as it was when the write
  // fails, and "submitted" is only shown once the queue has accepted it.
  const [submitOpen, setSubmitOpen] = useState(false)
  const [submitName, setSubmitName] = useState('')
  const [submitErr, setSubmitErr] = useState('')
  const [submitBusy, setSubmitBusy] = useState(false)
  const [submitDone, setSubmitDone] = useState(false)
  const submitOpenRef = useRef(false)
  // The document id for the submission in flight; kept until it is accepted.
  const submitAttemptRef = useRef(null)
  useEffect(() => { submitOpenRef.current = submitOpen }, [submitOpen])
  // Stable, because the dialog re-focuses whenever onClose changes.
  const closeSubmit = useCallback(() => setSubmitOpen(false), [])
  const openSubmitForm = useCallback(() => {
    if (saveOpenRef.current) closeSave('item')
    setSubmitErr('')
    setSubmitDone(false)
    setSubmitName((n) => n.trim() || defaultSaveName)
    setSubmitOpen(true)
  }, [closeSave, defaultSaveName])
  const submitGate = useCommunitySubmitGate({ surface: 'gradient', what: 'gradient', onOpen: openSubmitForm })

  const submitToCommunity = async (author) => {
    if (submitBusy) return
    const name = submitName.trim()
    if (!name) { setSubmitErr('Give the gradient a name first.'); return }
    // The form is only mounted for a signed-in person, but a sign-out mid-flow must not
    // slip a submission through.
    if (!user?.uid) { setSubmitOpen(false); return }
    const payload = buildGradientPayload({ type: saved.type, angle: saved.angle, stops: saved.stops, author, mesh: [], space: saved.space })
    const queued = payload && buildQueueRecord({ kind: 'gradient', name, user, authorName: author, payload })
    if (!queued) { setSubmitErr('This gradient can’t be submitted. Check that every stop has a colour.'); return }
    setSubmitErr('')
    setSubmitBusy(true)
    // Offline, Firestore queues the write and never rejects, so the wait is bounded. One
    // document id per form, so a retry after a timeout cannot post a second copy.
    if (!submitAttemptRef.current) submitAttemptRef.current = newSubmissionId()
    const id = submitAttemptRef.current
    const write = publishToQueueOnce(queued, { id })
    const succeeded = () => {
      if (submitAttemptRef.current !== id) return
      submitAttemptRef.current = null
      if (!mountedRef.current) return
      setSubmitName('')
      setSubmitErr('')
      if (submitOpenRef.current) setSubmitDone(true)
      else toast?.('Gradient submitted for review')
    }
    try {
      let timer
      const outcome = await Promise.race([
        write.then(() => 'sent'),
        new Promise((resolve) => { timer = setTimeout(() => resolve('timeout'), SUBMIT_TIMEOUT_MS) }),
      ])
      clearTimeout(timer)
      if (outcome === 'timeout') {
        // If the write lands later it replaces this message with the confirmation.
        write.then(succeeded, () => {})
        if (!mountedRef.current) return
        const offline = 'This is taking too long, so you may be offline. Your gradient is still here. Check your connection and try again.'
        if (submitOpenRef.current) setSubmitErr(offline)
        else toast?.(offline, 'error')
        return
      }
      succeeded()
    } catch (err) {
      if (!mountedRef.current) return
      const message = isPostLimit(err)
        ? err.message
        : err?.code === 'permission-denied'
          ? 'The community wouldn’t accept that from this account. Sign in again and retry.'
          : 'Couldn’t reach the review queue. Check your connection and try again.'
      if (submitOpenRef.current) setSubmitErr(message)
      else toast?.(message, 'error')
    } finally {
      if (mountedRef.current) setSubmitBusy(false)
    }
  }

  return <div className="grd gu-savewrap">
    <button
      ref={saveTriggerRef}
      type="button"
      className="gu-tl-btn gu-tl-save"
      aria-haspopup="dialog"
      aria-expanded={saveOpen}
      aria-label="Save or share"
      onClick={toggleSave}
    >Save</button>
    {saveOpen && <SaveShareMenu
      label="Save and share this gradient"
      name={saveName}
      onNameChange={(v) => { setSaveName(v); setSaveNameError('') }}
      onSave={doSave}
      busy={authLoading}
      nameError={saveNameError}
      note={saveNote}
      sheetBelow={768}
      saveError={saveError}
      refusalTestId="gradient-save-refusal"
      projects={projects}
      onOverwrite={overwriteWith}
      onClose={closeSave}
      dismiss
      triggerRef={saveTriggerRef}
      focusOnOpen
      selectOnFocus
      share={<SaveShareItem onClick={copyLink}>Copy link to this gradient</SaveShareItem>}
      exports={onExport && <SaveShareItem onClick={() => { closeSave(); onExport() }}>Export code or image</SaveShareItem>}
      after={<>
        <div className="plb-menu-sub">Community</div>
        <SaveShareItem
          icon="users"
          onClick={submitGate.request}
          disabled={authLoading || mesh}
          busy={authLoading}
          reason={mesh ? 'Meshes can’t be submitted yet. Switch to Linear, Radial or Conic first.' : undefined}
          title={authLoading ? 'Checking your account' : undefined}
        >
          Submit to the community
        </SaveShareItem>
      </>}
    />}
    {submitOpen && user?.uid && <CommunitySubmitDialog
      noun="gradient"
      ownerHandle={getOwnerHandle(user.email)}
      name={submitName}
      onNameChange={(v) => { setSubmitName(v); setSubmitErr('') }}
      onSubmit={submitToCommunity}
      onClose={closeSubmit}
      error={submitErr}
      busy={submitBusy}
      done={submitDone ? {
        message: 'Thanks. A reviewer checks it before it appears. Until then it is listed as pending under Your submissions in the Gradient Library, where you can also withdraw it.',
        to: '/discover/gradients',
        toLabel: 'See your submissions',
      } : null}
    >
      <span className="plb-submit-sw" style={paintStyle(state, use)} />
    </CommunitySubmitDialog>}
  </div>
}
