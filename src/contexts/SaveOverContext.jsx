import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import Dialog from '../components/overlay/Dialog'
import { useAuth } from './AuthContext'
import { useProject } from './ProjectContext'
import { listNames } from '../utils/projectOverwrite'

// Saving the working design over a project, the same way from every place that offers it.
//
//   const saveOver = useSaveOver()
//   saveOver(project, { keepMissing, patch, onDone })
//
// Nothing to save, or nothing different: says so and writes nothing. Saved parts that would be
// replaced are named in a dialog first, unless the design was opened from this same project and
// nobody has saved it since: that is an ordinary save. Every save can be undone from its message.
// `onDone(result)` hears 'empty', 'same', 'saved', 'held' (this browser refused the write) or
// 'undone'. It is not called for a cancel or an error. Mounted above the routes, so the dialog
// and the Undo outlive the menu or page that asked.

const SaveOverContext = createContext(null)

// eslint-disable-next-line react-refresh/only-export-components
export const useSaveOver = () => useContext(SaveOverContext)

export function SaveOverProvider({ toast, children }) {
  const { overwriteProject, overwritePlan, sayProjectKept, projectsHeld } = useProject()
  const [asking, setAsking] = useState(null) // { project, opts, plan }

  // The question belongs to the account it was asked for.
  const { user } = useAuth()
  const uid = user?.uid
  useEffect(() => () => setAsking(null), [uid])
  const lastUndo = useRef(null)

  const commit = useCallback((project, opts, plan) => {
    let undo
    try { undo = overwriteProject(project.id, { keepMissing: opts.keepMissing, patch: opts.patch }) } catch (err) { toast(err.message, 'error'); return }
    if (!undo) { toast('Sign in to save projects', 'error'); return }
    // An earlier save's Undo no longer applies.
    if (lastUndo.current) window.dispatchEvent(new CustomEvent('uil4b:toast-dismiss', { detail: { onAction: lastUndo.current } }))
    opts.onDone?.(projectsHeld() ? 'held' : 'saved')
    const onAction = () => {
      try { undo() } catch (err) { toast(err.message, 'error'); return }
      opts.onDone?.('undone')
      sayProjectKept(toast, `“${project.name}” is back as it was`)
    }
    lastUndo.current = onAction
    const words = plan?.own ? `Updated: ${project.name}` : `Saved over “${project.name}”.${plan?.kept.length ? ` Its ${listNames(plan.kept)} stayed.` : ''}`
    sayProjectKept(toast, words, 'success', { action: { label: 'Undo', onAction, returns: true } })
  }, [overwriteProject, projectsHeld, sayProjectKept, toast])

  const saveOver = useCallback((project, opts = {}) => {
    const plan = overwritePlan(project.id, opts)
    if (plan?.empty) {
      toast(`You haven’t made any changes yet, so “${project.name}” is still as you saved it.`, 'info')
      opts.onDone?.('empty')
    } else if (plan?.unchanged) {
      toast(`“${project.name}” already matches your current design.`, 'info')
      opts.onDone?.('same')
    } else if (plan && !plan.own && plan.replaced.length) setAsking({ project, opts, plan })
    else commit(project, opts, plan)
  }, [commit, overwritePlan, toast])

  const onReplace = () => {
    const { project, opts, plan: shown } = asking
    // Another tab may have saved while this was open: ask again if the answer would now differ.
    const plan = overwritePlan(project.id, opts)
    if (plan?.replaced.length && listNames(plan.replaced) !== listNames(shown.replaced)) { setAsking({ project, opts, plan }); return }
    setAsking(null)
    if (plan?.replaced.length) commit(project, opts, plan)
    else saveOver(project, opts)
  }

  return (
    <SaveOverContext.Provider value={saveOver}>
      {children}
      <Dialog
        open={!!asking}
        onClose={() => setAsking(null)}
        title={`Save over ${asking?.project.name}?`}
        initialFocus=".ov-dialog-foot button"
        describedBy="save-over-text"
      >
        <p id="save-over-text" className="ov-dialog-text">
          Your current design will replace the saved <strong>{listNames(asking?.plan.replaced || [])}</strong>.
          {asking?.plan.kept.length ? ` The ${listNames(asking.plan.kept)} will stay as saved.` : ''}
        </p>
        <div className="ov-dialog-foot">
          <button type="button" className="ui-pill ui-pill-out" onClick={() => setAsking(null)}>Cancel</button>
          <button type="button" className="ui-pill ui-pill-ink" onClick={onReplace}>Replace and save</button>
        </div>
      </Dialog>
    </SaveOverContext.Provider>
  )
}
