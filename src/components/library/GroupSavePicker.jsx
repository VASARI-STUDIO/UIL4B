import { useId, useMemo, useState } from 'react'
import ProPrice from '../ProPrice'
import { Link } from 'react-router-dom'
import useModalDialog from '../../hooks/useModalDialog'
import { useProject } from '../../contexts/ProjectContext'
import { useSubscription } from '../../contexts/SubscriptionContext'
import { useProModal } from '../../contexts/ProModalContext'
import { FREE_SAVE_LIMITS } from '../../config/plans'
import { customIconCounts, customIconRoom, readCustomIcons } from '../../utils/customIcons'
import SaveRefusal from '../SaveRefusal'

// "Save to a project" for an icon group: pick which project the group's icons are saved into, or name a
// new one. The same choice the icon editor offers for one icon (a project row with its count against the
// free cap, a "New project" row), as a dialog because a group page has no editor panel to host it.
//
//   count        how many icons the group would save
//   onSave(id)   writes the icons into project `id` and returns { saved, skipped, reason }
//                (saveGroupIcons in src/utils/customIcons.js)
//   onClose      Cancel, Escape, the close button or an outside press
//
// The caller asks for an account first (requireLogin) and only mounts this for someone who can save.
export default function GroupSavePicker({ count, onSave, onClose }) {
  const { projects, saveProject, projectLimit } = useProject()
  const { isPro, plan } = useSubscription()
  const limit = plan?.limits?.['custom-icons'] ?? Infinity
  const capped = !isPro && Number.isFinite(limit)
  const titleId = useId()
  const dialogRef = useModalDialog(onClose)
  const [newOpen, setNewOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [refusal, setRefusal] = useState('')
  const [done, setDone] = useState(null)
  // Read once on open: the counts the rows show are the store as it stood when the dialog opened.
  const stored = useMemo(() => readCustomIcons(), [])
  const counts = useMemo(() => customIconCounts(stored), [stored])
  const atProjectLimit = !isPro && Number.isFinite(projectLimit) && projects.length >= projectLimit

  const { openProModal } = useProModal()
  // A press on a free limit is tried, then answered with the upgrade prompt, not ignored. The picker
  // closes first so the prompt is the only dialog open.
  const askForMoreProjects = () => {
    const cap = Number.isFinite(projectLimit) ? projectLimit : FREE_SAVE_LIMITS.projects
    onClose()
    openProModal({
      gate: 'icon-projects',
      title: `Your ${projects.length} ${projects.length === 1 ? 'project is' : 'projects are'} saved. Want room for more?`,
      projects: projects.map((p) => ({ name: p.name })),
      limit: cap,
      subtitle: 'Pro gives you as many projects and icons as you like.',
    })
  }
  const askForMoreRoom = (used) => {
    onClose()
    openProModal({
      gate: 'icon-project-full',
      title: `Your ${used} ${used === 1 ? 'icon is' : 'icons are'} saved. Want room for more?`,
      subtitle: 'Pro fits this whole group in the project too.',
      lock: 'More icons per project come with Pro',
      reason: 'save more icons to this project',
    })
  }

  const run = (id, name) => {
    const result = onSave(id)
    setDone({ ...result, name })
  }

  const createAndSave = () => {
    const name = newName.trim()
    if (!name) return
    try {
      const id = saveProject(name, { blank: true })
      run(id, name)
    } catch (err) {
      setRefusal(err?.message || 'Couldn’t create the project')
    }
  }

  const summary = (d) => {
    if (d.reason === 'storage') return 'This browser would not store the icons, so nothing was saved.'
    if (d.reason === 'full') return `${d.name} is at the free limit of ${limit} icons, so nothing was saved.`
    if (d.skipped) return `Saved ${d.saved} of ${d.saved + d.skipped} icons to ${d.name}. The rest did not fit under the free limit of ${limit} icons per project.`
    return `Saved ${d.saved} ${d.saved === 1 ? 'icon' : 'icons'} to ${d.name}.`
  }

  return (
    <div className="ui-modal-overlay" onClick={onClose} role="presentation">
      <div className="ui-modal igp-pick" data-testid="group-save-picker" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={dialogRef}>
        <div className="ui-modal-head">
          <h2 id={titleId} className="ui-modal-title">Save to a project</h2>
          <button type="button" className="ui-modal-x" onClick={onClose} aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
        <div className="ui-modal-body igp-pick-body">
          {done ? (
            <>
              <p className="igp-pick-note" role="status" data-testid="group-save-result">{summary(done)}</p>
              {done.skipped > 0 && <ProPrice className="igp-price" />}
              <div className="igp-pick-actions">
                {done.skipped > 0 && <Link className="lib-btn" to="/plans">See what Pro adds</Link>}
                <button type="button" className="lib-btn lib-btn--primary" onClick={onClose}>Done</button>
              </div>
            </>
          ) : (
            <>
              <p className="igp-pick-note">
                {capped
                  ? `Pick where these ${count} icons live. A free project holds ${limit}, so we’ll save the first ones that fit.`
                  : `Pick where these ${count} icons live.`}
              </p>
              <div className="igp-pick-list">
                {projects.map((p) => {
                  const used = counts[p.id] || 0
                  const full = customIconRoom(stored, p.id, { isPro, limit }) === 0
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="igp-pick-row"
                      title={full ? `This project is at the free limit of ${limit} icons.` : undefined}
                      onClick={() => { if (full) askForMoreRoom(used); else run(p.id, p.name) }}
                    >
                      <span className="igp-pick-name">{p.name}</span>
                      <span className="igp-pick-tag">
                        {full && 'Full '}
                        {Number.isFinite(limit) && !isPro ? `${used} of ${limit} icons` : `${used} icons`}
                      </span>
                    </button>
                  )
                })}
                {newOpen ? (
                  <div className="igp-pick-new">
                    <label htmlFor="igp-pick-name">Project name (required)</label>
                    <div className="igp-pick-new-row">
                      <input
                        id="igp-pick-name"
                        type="text"
                        value={newName}
                        onChange={(e) => { setNewName(e.target.value); setRefusal('') }}
                        onKeyDown={(e) => { if (e.key === 'Enter') createAndSave() }}
                        maxLength={60}
                        autoComplete="off"
                        autoFocus
                      />
                      <button type="button" className="lib-btn lib-btn--primary" disabled={!newName.trim()} onClick={createAndSave}>Create &amp; save</button>
                    </div>
                    {refusal && <SaveRefusal message={refusal} testId="group-save-refusal" />}
                  </div>
                ) : (
                  <button
                    type="button"
                    className="igp-pick-row"
                    onClick={() => { if (atProjectLimit) askForMoreProjects(); else setNewOpen(true) }}
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                    <span className="igp-pick-name">New project</span>
                    {!isPro && Number.isFinite(projectLimit) && <span className="igp-pick-tag">{projects.length} of {projectLimit} projects</span>}
                  </button>
                )}
              </div>
              {atProjectLimit && !newOpen && (
                <p className="igp-pick-note">Your {projects.length} {projects.length === 1 ? 'project is' : 'projects are'} saved. Pro gives you as many as you like. <Link to="/plans">See what Pro adds</Link><ProPrice /></p>
              )}
              <div className="igp-pick-actions">
                <button type="button" className="lib-btn" onClick={onClose}>Cancel</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
