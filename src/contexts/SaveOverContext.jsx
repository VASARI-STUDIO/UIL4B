import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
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
//
// A panel that asks in its own place reads `saveOver.plan(project, opts)`, asks, then calls
// `saveOver(project, { ...opts, confirmed: plan })`. No dialog and no error message then: the
// call answers { status: 'saved' | 'held' | 'same' | 'empty' | 'error' | 'ask' }, with the
// error, or with the new plan when what would be replaced has changed since it was read.
// `saveOver.say` is the save message, which knows when the browser held the write back.

// What a plan makes the person agree to before it may be written.
const agreed = (plan) => (plan && !plan.own ? listNames(plan.replaced) : '')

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
    const refused = (error) => {
      if (opts.confirmed === undefined) toast(error.message, 'error')
      return { status: 'error', error }
    }
    try { undo = overwriteProject(project.id, { keepMissing: opts.keepMissing, patch: opts.patch }) } catch (err) { return refused(err) }
    if (!undo) return refused(new Error('Sign in to save projects'))
    // An earlier save's Undo no longer applies.
    if (lastUndo.current) window.dispatchEvent(new CustomEvent('uil4b:toast-dismiss', { detail: { onAction: lastUndo.current } }))
    const status = projectsHeld() ? 'held' : 'saved'
    opts.onDone?.(status)
    const onAction = () => {
      try { undo() } catch (err) { toast(err.message, 'error'); return }
      opts.onDone?.('undone')
      sayProjectKept(toast, `“${project.name}” is back as it was`)
    }
    lastUndo.current = onAction
    const words = plan?.own ? `Updated: ${project.name}` : `Saved over “${project.name}”.${plan?.kept.length ? ` Its ${listNames(plan.kept)} stayed.` : ''}`
    sayProjectKept(toast, words, 'success', { action: { label: 'Undo', onAction, returns: true } })
    return { status }
  }, [overwriteProject, projectsHeld, sayProjectKept, toast])

  const saveOver = useCallback((project, opts = {}) => {
    const plan = overwritePlan(project.id, opts)
    if (opts.confirmed !== undefined) {
      if (plan?.empty) return { status: 'empty' }
      if (plan?.unchanged) return { status: 'same' }
      // Another tab may have saved since the person was asked: ask again if the answer differs.
      if (agreed(plan) && agreed(plan) !== agreed(opts.confirmed)) return { status: 'ask', plan }
      return commit(project, opts, plan)
    }
    if (plan?.empty) {
      toast(`You haven’t made any changes yet, so “${project.name}” is still as you saved it.`, 'info')
      opts.onDone?.('empty')
    } else if (plan?.unchanged) {
      toast(`“${project.name}” already matches your current design.`, 'info')
      opts.onDone?.('same')
    } else if (plan && !plan.own && plan.replaced.length) setAsking({ project, opts, plan })
    else commit(project, opts, plan)
    return undefined
  }, [commit, overwritePlan, toast])

  // Nothing here runs during render: these are called from presses.
  // eslint-disable-next-line react-hooks/refs
  const api = useMemo(() => Object.assign((project, opts) => saveOver(project, opts), {
    plan: (project, opts) => overwritePlan(project.id, opts),
    say: (message, ...rest) => sayProjectKept(toast, message, ...rest),
  }), [saveOver, overwritePlan, sayProjectKept, toast])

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
    <SaveOverContext.Provider value={api}>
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
