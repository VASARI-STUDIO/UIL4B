import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useLoginPrompt } from '../../contexts/LoginPromptContext'
import { useProject } from '../../contexts/ProjectContext'
import { useSaveOver } from '../../contexts/SaveOverContext'
import { clearPendingSave, stashPendingSave, takePendingSave } from '../../utils/pendingSave'
import { isNotSavedMessage } from '../../utils/sharedStore'
import Panel from './SavePanel'
import { heldWords } from './saveShareModel'

// The Save or share panel every tool shares: save to a project, copy, download, submit.
//
//   open, onOpenChange  whether the panel is showing
//   triggerRef          the button that opens it (it sits under it, and focus returns to it)
//   tool                unique id; holds a save that is waiting for sign-up
//   noun                the word in every sentence: "Replace the gradient in Spring website?"
//   part                'palette' | 'gradient' | 'tints' | 'states'
//   patch(project)      what is on screen now, for the project being saved into (null: a new one)
//   picture             a list of hexes or one CSS background
//   projectPicture(p)   the same for a saved project, or null
//   has(project)        optional; decides "Has a ..." instead of `part`
//   rows                copy and download rows, in order
//   community           { run }, or left out
//   place               'button' (default) or 'screen-edge'
//   suggestName         a name to fill in and select as it opens
//   onSaved(name)       after a new project is saved; true means the tool has said so itself
//
// Keep it mounted all the time: it reopens itself after someone signs up to save.
export default function SaveShare({
  open, onOpenChange, triggerRef, tool, noun, part, patch, picture, projectPicture, has, rows = [],
  community, place = 'button', suggestName, onSaved,
}) {
  const { user, loading: authLoading } = useAuth()
  const { requireLogin } = useLoginPrompt()
  const { canSaveProjects, projectCountPending, projectsHeld, saveProject } = useProject()
  const saveOver = useSaveOver()

  const [name, setName] = useState('')
  const [nameError, setNameError] = useState(null) // { text, n }: `n` makes a repeat a new message
  const [newError, setNewError] = useState(null) // { name, message }
  const [note, setNote] = useState(null) // { text, warn }
  const [pending, setPending] = useState(null) // a save waiting for the account to reach ProjectContext
  const [savedId, setSavedId] = useState(null) // the project last saved from here
  const [startStep, setStartStep] = useState(null) // where a reopened panel starts

  const mountedRef = useRef(true) // the save waits on the sign-in popup; these say what became of the panel meanwhile
  const openRef = useRef(open)
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  // Closed, from here or by the tool: nothing is waiting on the account or to be reopened.
  useEffect(() => {
    const was = openRef.current
    openRef.current = open
    if (!was || open) return
    setPending(null)
    clearPendingSave()
    setNameError(null)
    setNewError(null)
    setNote(null)
    setStartStep(null)
  }, [open])

  // Filled in as the panel opens, not after, so the panel can select it.
  const suggestion = (open && suggestName) || null
  const [filled, setFilled] = useState(null)
  if (suggestion !== filled) {
    setFilled(suggestion)
    if (suggestion && !name.trim()) setName(suggestion)
  }

  // Back from onboarding after signing up to save: reopen with the name typed before, and let
  // the person press Save. Decided once per mount, when the account is first known.
  const restoredRef = useRef(false)
  useEffect(() => {
    if (authLoading || restoredRef.current) return
    restoredRef.current = true
    if (!user) return
    const stashed = takePendingSave(tool)
    if (stashed == null) return
    setName(stashed)
    setNote({ text: 'You’re signed in. Press Save to finish.' })
    setStartStep(stashed ? 'pick' : 'main')
    onOpenChange(true)
  }, [authLoading, user, tool, onOpenChange])

  // The save runs here, not in saveNew: right after the sign-in resolves, that closure still
  // holds the signed-out `saveProject`. This re-runs with the fresh one.
  useEffect(() => {
    // Waits for the account's list: the cap counts the account's projects, not this device's.
    if (pending == null || !canSaveProjects || projectCountPending) return
    setPending(null)
    // The save is being attempted, so a remount has nothing left to reopen.
    clearPendingSave()
    try {
      const change = patch(null)
      const id = saveProject(pending, change ? { patch: change } : {})
      setName('')
      setNewError(null)
      const held = projectsHeld()
      setNote(held ? { text: heldWords(pending), warn: true } : null)
      setSavedId(held ? null : id)
      if (onSaved?.(pending) === true) onOpenChange(false)
      else saveOver.say('Project saved')
    } catch (err) {
      setNewError({ name: pending, message: err?.message || '' })
    }
  }, [pending, canSaveProjects, projectCountPending, projectsHeld, patch, saveProject, saveOver, onSaved, onOpenChange])

  // A new account is sent to onboarding, which unmounts the page; the stash lets the page
  // reopen the panel with the name when it comes back.
  const signIn = useCallback(async (typed) => {
    stashPendingSave(tool, typed)
    const signedIn = await requireLogin(`save this ${noun}`, { free: true, signup: true })
    // Unmounted: the stash stays for the remount to find.
    if (!mountedRef.current) return false
    // Cancelled, or closed while the sign-in was open: nothing to finish.
    if (!signedIn || !openRef.current) {
      clearPendingSave()
      setPending(null)
      return false
    }
    return true
  }, [tool, noun, requireLogin])

  const saveNew = async () => {
    if (authLoading || pending != null) return
    // The account is asked for before the name is judged.
    if (!canSaveProjects && !await signIn(name.trim())) return
    const typed = name.trim()
    if (!typed) {
      clearPendingSave()
      setNameError((e) => ({ text: 'Give the project a name.', n: (e?.n || 0) + 1 }))
      return
    }
    setNameError(null)
    setNewError(null)
    setPending(typed)
  }

  if (!open) return null

  const changeName = (value) => {
    setName(value)
    setNameError(null)
  }
  const failedNew = newError && {
    ...newError,
    message: isNotSavedMessage(newError.message) || !newError.message
      ? `${newError.name} didn’t save. Your ${noun} is still here. Try again.`
      : newError.message,
  }

  return createPortal(
    <Panel
      onClose={() => onOpenChange(false)}
      triggerRef={triggerRef}
      place={place}
      startStep={startStep}
      noun={noun}
      part={part}
      patch={patch}
      picture={picture}
      projectPicture={projectPicture}
      has={has}
      rows={rows}
      community={community}
      signedOut={!authLoading && !canSaveProjects}
      authLoading={authLoading}
      suggested={!!suggestName}
      name={name}
      onName={changeName}
      onSaveNew={saveNew}
      pending={pending != null}
      nameError={nameError}
      newError={failedNew}
      note={note}
      savedId={savedId}
      onSavedOver={(project) => setSavedId(project ? project.id : null)}
      onSignIn={() => signIn('')}
    />,
    document.body,
  )
}
