import { useCallback, useMemo, useState } from 'react'
import usePopover from './usePopover'
import { useProject } from '../contexts/ProjectContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { useLoginPrompt } from '../contexts/LoginPromptContext'
import { reportUpgradeGate, useProModal } from '../contexts/ProModalContext'
import { projectQuota } from '../utils/projectQuota'
import { isCountUnknownError } from '../utils/projectCount'
import { newProjectPatch, planTypeOverwrite } from '../utils/typeSave'
import { isChangedElsewhereError, isNotSavedError } from '../utils/sharedStore'

// The connected half of components/SaveTypeSystem.jsx: the store, the
// entitlement and every refusal, with no markup. That file's header explains
// the decision it implements and why the cap is a wall rather than a disabled
// button; SaveTypeSystemMenu there is the view these hooks feed.

/**
 * The connected logic, with no trigger of its own: it owns the store, the
 * entitlement and every refusal, and the caller draws the trigger and menu.
 *
 * @param {string} gate     the id this wall reports to trackUpgradeGate. Names
 *                          WHICH surface converted, so two tools sharing one
 *                          component still measure separately.
 * @param {string} label    what is being saved, in the user's words ("this
 *                          pairing", "this type scale"). Used in the login
 *                          prompt and the saved-confirmation toast.
 * @param {string} summary  one line naming the families/values that will be
 *                          written, so the user can see what a save captures.
 * @param {Function} toast  the page's toast channel.
 * @param {object} shown    the whole type system on screen: heading, body, base,
 *                          ratio, lineHeight, headingSpacing, bodySpacing. A new
 *                          project stores all of it.
 * @param {object} picked   which of those were chosen in this tool, as
 *                          { heading: true }. An existing project takes only
 *                          these and earlier picks (see utils/typeSave.js).
 * @returns {{open: boolean, setOpen: Function, trigger: Function, menuProps: object}}
 *          `trigger` asks for the account when one is needed, then toggles the
 *          menu; `menuProps` is everything SaveTypeSystemMenu takes.
 */
export function useSaveTypeSystem({ gate, label, summary, toast, shown, picked }) {
  const { design, saveProject, overwriteProject, changeProjectDesign, projects, canSaveProjects, projectLimit, sayProjectKept } = useProject()
  const { isPro } = useSubscription()
  const { requireLogin } = useLoginPrompt()
  const { openProModal } = useProModal()

  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')

  // The count that refuses the save is the SAME array saveProject() counts, so
  // the number shown and the rule enforced cannot drift apart. Pro resolves to
  // Infinity upstream, which projectQuota answers as 'unlimited' -- no count,
  // no wall, nothing to dismiss.
  const quota = useMemo(
    () => projectQuota(projects.length, projectLimit),
    [projects.length, projectLimit],
  )

  const raiseWall = useCallback(() => {
    openProModal({
      gate,
      eyebrow: 'Pro projects',
      projects: projects.map((p) => ({ name: p.name })),
      limit: quota.limit,
      caption: 'Palette, fonts and type scale are saved together.',
      title: 'Keep every type system you build',
      subtitle: `The free plan holds ${quota.limit} saved projects — palette, fonts and type scale together. Pro removes the cap, so every pairing and scale you build keeps its own project.`,
    })
  }, [gate, openProModal, projects, quota.limit])

  // Saving is free and only needs an account, exactly as in PaletteBuilder and
  // IconLibrary. `free: true` keeps the login popup's copy off the Pro pitch --
  // this is not the upsell, it is the prerequisite.
  //
  // `signup: true` OPENS ON THE CREATE-ACCOUNT FORM, and it was missing here.
  // The branch only runs for somebody who cannot save projects, which signed
  // out means somebody with no account — and they were being greeted with
  // "Log in to continue", a form for an account they do not have, at the moment
  // they first tried to keep their work. PaletteBuilder's save and the export
  // gate both pass it (useExportGate.js:81 records the rule); this and the
  // Gradient community submit were the two that did not.
  const trigger = useCallback(async () => {
    if (!canSaveProjects) {
      const user = await requireLogin(`save ${label}`, { free: true, signup: true })
      if (!user) return
    }
    setOpen((v) => !v)
  }, [canSaveProjects, label, requireLogin])

  // Re-resolve rather than trust the render that drew the button. The at-cap
  // branch renders no save control at all, so this is belt-and-braces -- but it
  // is the brace that survives someone reintroducing a disabled button later.
  const commit = useCallback(() => {
    const trimmed = name.trim()
    if (!trimmed) return
    if (projectQuota(projects.length, projectLimit).atLimit) {
      setOpen(false)
      raiseWall()
      return
    }
    try {
      saveProject(trimmed, { patch: newProjectPatch(shown) })
      setName('')
      setOpen(false)
      sayProjectKept(toast, `${trimmed} saved, with fonts and type scale`)
    } catch (err) {
      // Not the cap: the account's list is still loading or did not load. Nothing was
      // created and the menu stays open so the name can be sent again.
      if (isCountUnknownError(err) || isNotSavedError(err)) { toast?.(err.message, 'error'); return }
      // Otherwise saveProject threw on the cap. Name the paid edge rather than
      // surfacing its raw message as a failure (P-003: a gate must never read
      // as the product breaking).
      setOpen(false)
      raiseWall()
    }
  }, [name, projects.length, projectLimit, raiseWall, saveProject, toast, sayProjectKept, shown])

  const overwrite = useCallback((project) => {
    const picks = Object.fromEntries(Object.keys(picked || {}).filter((k) => picked[k]).map((k) => [k, shown[k]]))
    const plan = planTypeOverwrite(project, { board: design, picks })
    const unchanged = `Nothing changed here yet, so ${project.name} stays as it is`
    // Writes the picked fields into the project as it is stored now. False when there are none.
    const writePicks = (changedElsewhere) => {
      const planned = (saved) => planTypeOverwrite({ ...project, design: saved }, { board: design, picks, changedElsewhere })
      if (!planned(project.design)) return false
      changeProjectDesign(project.id, (saved) => planned(saved).design)
      return true
    }
    // Nothing was chosen, so nothing is written, and the menu stays open: the same
    // screen can still be saved as a new project.
    if (!plan) { toast?.(unchanged, 'info'); return }
    // Only the project the working design came from becomes that design. Any other keeps its own
    // work, read again at the moment of writing in case another tab has changed it.
    // A refusal leaves the menu open, where the same work can be saved as a new project.
    let said = `Updated: ${project.name}`
    try {
      if (!plan.patch) writePicks(false)
      else {
        try { overwriteProject(project.id, { patch: plan.patch, ifCurrent: true }) } catch (err) {
          if (!isChangedElsewhereError(err)) throw err
          if (!writePicks(true)) { toast?.(unchanged, 'info'); return }
          said = `Updated: ${project.name}. It was changed elsewhere, so only your type changes went in`
        }
      }
    } catch (err) { toast?.(err.message, 'error'); return }
    setOpen(false)
    sayProjectKept(toast, said)
  }, [changeProjectDesign, design, overwriteProject, picked, sayProjectKept, setOpen, shown, toast])

  return {
    open,
    setOpen,
    trigger,
    menuProps: {
      quota,
      projects,
      isPro,
      label,
      summary,
      name,
      onName: setName,
      onSave: commit,
      onOverwrite: overwrite,
      onUpgrade: () => { reportUpgradeGate('type-save-cap'); setOpen(false) },
    },
  }
}

/**
 * The same control for a tool toolbar. The page draws the trigger as a toolbar
 * button (and as an overflow row when the row is full) and mounts
 * <SaveTypeSystemPanel> once. usePopover owns outside-press, Escape and focus;
 * its trigger ref is empty while the button sits in the overflow, which it
 * tolerates.
 */
export function useSaveTypeSystemToolbar(options) {
  const save = useSaveTypeSystem(options)
  const { setOpen } = save
  const close = useCallback(() => setOpen(false), [setOpen])
  const { triggerRef, popRef } = usePopover(save.open, close)
  return { ...save, triggerRef, popRef }
}
