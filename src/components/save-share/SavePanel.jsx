import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import ProPrice from '../ProPrice'
import { NavLink } from 'react-router-dom'
import { useProject } from '../../contexts/ProjectContext'
import { useSaveOver } from '../../contexts/SaveOverContext'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import useModalDialog from '../../hooks/useModalDialog'
import useMediaQuery from '../../hooks/useMediaQuery'
import scrollCue from '../../utils/scrollCue'
import sheetEdge from '../../utils/sheetEdge'
import { asksFirst, goneWords, hasPart, heldWords, placePanel, replaceQuestion } from './saveShareModel'
import { Icon, Spinner } from './icons'
import RowList, { CodeStep, useRowRunner } from './Rows'
import './SaveShare.css'

const WIDTH = 340
// Every line of words a row can hold, the small ones too.
const WORDS = '.sav-label, .sav-mi small, .sav-pjname b, .sav-pjname small, .sav-sizes label'

const Say = ({ text, warn }) => (
  <p className={warn ? 'sav-say is-warn' : 'sav-say'} role="status">{warn && <Icon name="warn" />}<span>{text}</span></p>
)

// The panel while it is open: which step shows, the question before a replace, and its place
// on the screen. SaveShare holds what has to outlive it.
export default function Panel({
  onClose, triggerRef, place, startStep, noun, part, patch, picture, projectPicture, has, rows, community,
  signedOut, authLoading, suggested, name, onName, onSaveNew, pending, nameError, newError, note,
  savedId, onSavedOver, onSignIn,
}) {
  const {
    design, projects, projectsLoading, projectCountKnown, canSaveProjects, atProjectLimit, retryProjects, projectsHeld,
  } = useProject()
  const saveOver = useSaveOver()
  const sheet = useMediaQuery('(max-width: 767px)')
  const current = projects.find((p) => p.id === design?.source?.projectId) || null

  // "Saved to X" is read from the stored project, never remembered: it shows only while X, as
  // stored, is what is on screen. `savedId` says a save happened here, so a project that was
  // only opened still offers its button.
  const readSaved = () => {
    if (!current || savedId !== current.id || projectsHeld()) return false
    const plan = saveOver.plan(current, { patch: patch(current) })
    return !!plan?.unchanged && !plan.empty
  }
  const [saved, setSaved] = useState(readSaved)
  // After every render: `patch` may read what the tool's own effects keep up to date.
  useEffect(() => { setSaved(readSaved()) })

  const [step, setStep] = useState(() => startStep || (suggested && !current ? 'pick' : 'main'))
  const [asking, setAsking] = useState(null) // { id, plan, failed }
  const [failed, setFailed] = useState(null) // { id, name }: a save that asked nothing and was refused
  const [said, setSaid] = useState(null) // { text, warn }: why nothing was saved, or not stored yet
  const [code, setCode] = useState(null) // the row whose code is showing

  // Say so when the project on offer, or the one being asked about, is deleted somewhere else.
  const watched = projects.find((p) => p.id === asking?.id) || current
  const watchedRef = useRef(null)
  useEffect(() => {
    const before = watchedRef.current
    watchedRef.current = watched && { id: watched.id, name: watched.name }
    if (!before || !canSaveProjects || projectsLoading || projects.some((p) => p.id === before.id)) return
    setAsking((a) => (a?.id === before.id ? null : a))
    setSaid({ text: goneWords(before.name, noun), warn: true })
  }, [watched, projects, projectsLoading, canSaveProjects, noun])

  const goTo = (next) => {
    onName(name) // the same name, without its error
    setAsking(null)
    setSaid(null)
    setStep(next)
  }
  // Escape and Back go from a step to the first one, then close.
  const back = () => {
    if (step === 'main') { onClose(); return true }
    goTo('main')
    return false
  }
  const backRef = useRef(back)
  useEffect(() => { backRef.current = back })
  useCloseOnBack(sheet, () => backRef.current())

  // A new project that saved goes back to the first step, which says so.
  const wasPending = useRef(false)
  useEffect(() => {
    if (wasPending.current && !pending && savedId && !newError) setStep('main')
    wasPending.current = pending
  }, [pending, savedId, newError])

  const panelRef = useRef(null)
  // Rows below the edge of a short screen: the edge fades until the end is reached.
  useEffect(() => scrollCue(panelRef.current), [])
  useLayoutEffect(() => (sheet ? sheetEdge(panelRef.current, WORDS) : undefined), [sheet])
  useModalDialog(() => backRef.current(), { enabled: sheet, ref: panelRef, back: false })

  // A popover: Escape, a press outside, and focus back to the button.
  useEffect(() => {
    if (sheet) return undefined
    const onKey = (e) => {
      // Tab goes round inside the panel: it sits at the end of the page, so the next stop is the top.
      if (e.key === 'Tab' && panelRef.current?.contains(e.target)) {
        const stops = [...panelRef.current.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]')]
          .filter((el) => el.offsetParent !== null)
        const first = stops[0]
        const last = stops[stops.length - 1]
        const to = e.shiftKey ? (e.target === first || e.target === panelRef.current) && last : e.target === last && first
        if (to) { e.preventDefault(); to.focus() }
        return
      }
      if (e.key !== 'Escape' || e.defaultPrevented) return
      // A dialog on top, such as sign-in, takes Escape first.
      if (e.target instanceof Element && e.target.closest('[aria-modal="true"]')) return
      e.preventDefault()
      backRef.current()
    }
    const onDown = (e) => {
      const t = e.target
      if (!(t instanceof Element) || panelRef.current?.contains(t) || triggerRef?.current?.contains(t)) return
      if (t.closest('[aria-modal="true"], .ui-modal-overlay, [aria-labelledby="ui-login-title"], .ov-layer, .toast')) return
      onClose()
    }
    document.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [sheet, triggerRef, onClose])
  useEffect(() => {
    const opener = document.activeElement
    const trigger = triggerRef?.current
    return () => {
      const now = document.activeElement
      if (now && now !== document.body && now.isConnected) return
      const to = trigger?.matches?.('button') ? trigger : opener
      if (to instanceof HTMLElement && to !== document.body && to.isConnected) to.focus({ preventScroll: true })
    }
  }, [triggerRef])

  const [spot, setSpot] = useState(null)
  useLayoutEffect(() => {
    if (sheet) { setSpot(null); return undefined }
    const measure = () => {
      const box = triggerRef?.current?.getBoundingClientRect()
      setSpot(placePanel({
        anchor: box && box.width ? box : null,
        width: WIDTH,
        view: { width: document.documentElement.clientWidth, height: window.innerHeight },
        place,
      }))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [sheet, triggerRef, place])

  // Focus goes in as the panel opens and as a step or a question changes it.
  const coarse = () => !!window.matchMedia?.('(pointer: coarse)').matches
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const to = !coarse() && panel.querySelector('[data-sav-focus]')
    const target = to || panel
    target.focus({ preventScroll: true })
    if (suggested && target.matches('input')) target.select()
  }, [step, asking?.id, suggested])

  useEffect(() => {
    if (nameError) panelRef.current?.querySelector('.sav-new input')?.focus({ preventScroll: true })
  }, [nameError])

  const holds = (project) => (has ? !!has(project) : hasPart(project.design, part))
  const optsFor = (project) => ({
    patch: patch(project),
    onDone: (result) => { if (result === 'undone') onSavedOver(null) },
  })

  const settle = (project, result, plan) => {
    if (result.status === 'ask') { setAsking({ id: project.id, plan: result.plan }); return }
    if (result.status === 'error') {
      // Deleted somewhere else: its row is going, so the reason shows above the list.
      if (!saveOver.plan(project)) {
        setAsking(null)
        setSaid({ text: result.error?.message || `${project.name} didn’t save. Your ${noun} is still here.`, warn: true })
        return
      }
      if (plan) setAsking({ id: project.id, plan, failed: true })
      else setFailed({ id: project.id, name: project.name })
      return
    }
    setAsking(null)
    setFailed(null)
    if (result.status === 'empty') {
      setSaid({ text: `You haven’t made any changes yet, so “${project.name}” is still as you saved it.` })
      return
    }
    setStep('main')
    // A second press finds nothing new to write, yet this browser still hasn't stored the first.
    if (result.status === 'held' || projectsHeld()) { onSavedOver(null); setSaid({ text: heldWords(project.name), warn: true }); return }
    onSavedOver(project)
  }

  const save = (project) => {
    onName(name)
    setSaid(null)
    setFailed(null)
    const opts = optsFor(project)
    const plan = saveOver.plan(project, opts)
    if (plan?.empty) { settle(project, { status: 'empty' }); return }
    if (plan?.unchanged) { settle(project, { status: 'same' }); return }
    if (asksFirst(plan)) { setAsking({ id: project.id, plan }); return }
    settle(project, saveOver(project, { ...opts, confirmed: plan }))
  }

  const replace = (project) => {
    const { plan } = asking
    settle(project, saveOver(project, { ...optsFor(project), confirmed: plan }), plan)
  }

  const question = (project) => {
    const words = replaceQuestion(asking.plan)
    return (
      <div className="sav-ask" role="group" aria-label={`Replace in ${project.name}`}>
        {asking.failed
          ? <p className="is-err" role="alert">{`${project.name} didn’t save. Its old ${noun} is still there.`}</p>
          : <p role="alert">{words.before}<b>{project.name}</b>{words.after}</p>}
        <div>
          <button type="button" className="sav-btn is-fill" onClick={() => replace(project)}>{asking.failed ? 'Try again' : words.confirm}</button>
          <button type="button" className="sav-btn" data-sav-focus onClick={() => setAsking(null)}>Cancel</button>
        </div>
      </div>
    )
  }

  const run = useRowRunner({ triggerRef, onClose })

  // The form that opens returns focus to the button, so focus goes there first.
  const submit = () => {
    triggerRef?.current?.focus?.({ preventScroll: true })
    onClose()
    community.run()
  }

  const unknown = canSaveProjects && !projectCountKnown && !projectsLoading
  const unchecked = (
    <>
      <p className="sav-say is-err" role="alert">Your projects couldn’t be checked, so you can’t save yet.</p>
      <div className="sav-go"><button type="button" className="sav-btn is-fill" data-sav-focus onClick={() => retryProjects?.()}>Try again</button></div>
    </>
  )

  const primary = () => {
    if (authLoading) {
      return <button type="button" className="sav-btn is-fill" disabled aria-busy="true"><Spinner /> Checking your account…</button>
    }
    if (signedOut) {
      return <button type="button" className="sav-btn is-fill" data-sav-focus onClick={async () => { if (await onSignIn()) goTo('pick') }}>Log in to save</button>
    }
    // `current` goes first when the project is deleted in another tab.
    if (saved && current) {
      return <button type="button" className="sav-btn is-fill" data-sav-focus aria-disabled="true"><Icon name="tick" /> Saved to {current.name}</button>
    }
    if (!current) {
      return <button type="button" className="sav-btn is-fill" data-sav-focus onClick={() => goTo('pick')}>Save to a project</button>
    }
    return (
      <button type="button" className="sav-btn is-fill" data-sav-focus onClick={() => save(current)}>
        {failed?.id === current.id ? 'Try again' : `Save to ${current.name}`}
      </button>
    )
  }

  const thumb = (value) => (
    <span className="sav-th" aria-hidden="true" style={typeof value === 'string' ? { background: value } : undefined}>
      {Array.isArray(value) && value.map((hex, i) => <i key={i} style={{ background: hex }} />)}
    </span>
  )

  const projectList = () => {
    if (projectsLoading && !projects.length) {
      return [0, 1, 2].map((i) => (
        <div className="sav-pj" key={i} data-testid="sav-loading-row">{thumb(null)}<span className="sav-pjname"><span className="sav-bone" /></span></div>
      ))
    }
    const listed = atProjectLimit ? projects : projects.filter((p) => p.id !== current?.id)
    return listed.map((p) => {
      if (asking?.id === p.id) return <div key={p.id}>{question(p)}</div>
      const held = holds(p)
      return (
        <button key={p.id} type="button" className="sav-pj" onClick={() => save(p)}>
          {thumb(held ? projectPicture?.(p) : null)}
          <span className="sav-pjname"><b>{p.name}</b><small>{held ? `Has a ${noun}` : `No ${noun} yet`}</small></span>
          <em>{held ? 'Replace' : 'Save'}</em>
          {failed?.id === p.id && <span role="alert" className="sav-say is-err">{`${p.name} didn’t save. Your ${noun} is still here. Try again.`}</span>}
        </button>
      )
    })
  }

  const pickStep = () => (
    <>
      {unknown && unchecked}
      {atProjectLimit
        ? (
          <p className="sav-say">
            {!note?.warn && `Your ${projects.length} ${projects.length === 1 ? 'project is' : 'projects are'} saved. `}Choose one to save to.
          </p>
        )
        : (
          <>
            <label className="sav-lab" htmlFor="sav-name">New project</label>
            <div className="sav-new">
              <input
                id="sav-name"
                type="text"
                value={name}
                placeholder="Name it"
                onChange={(e) => onName(e.target.value)}
                onFocus={suggested ? (e) => e.target.select() : undefined}
                onKeyDown={(e) => { if (e.key === 'Enter') onSaveNew() }}
                data-sav-focus={asking ? undefined : true}
                aria-invalid={nameError ? true : undefined}
                aria-describedby={nameError ? 'sav-name-error' : undefined}
                autoCapitalize="words"
                enterKeyHint="done"
              />
              <button
                type="button"
                className={`sav-btn${name.trim() ? ' is-fill' : ''}`}
                onClick={onSaveNew}
                disabled={authLoading || pending}
                aria-busy={authLoading || pending || undefined}
                aria-label={authLoading || pending ? 'Checking your account…' : undefined}
              >{authLoading || pending ? <Spinner /> : 'Save'}</button>
            </div>
          </>
        )}
      {note && !nameError && !newError && <Say {...note} />}
      {nameError && <p className="sav-say is-err" id="sav-name-error" role="alert" key={nameError.n}>{nameError.text}</p>}
      {newError && (
        <p className="sav-say is-err" role="alert">
          {newError.message}
          {/Pro gives you/.test(newError.message) && <> <NavLink to="/plans" onClick={onClose}>See what Pro adds</NavLink><ProPrice /></>}
        </p>
      )}
      {said && <Say {...said} />}
      {!atProjectLimit && (projects.length > 0 || projectsLoading) ? <hr className="sav-line" /> : null}
      {projectList()}
      {atProjectLimit && (
        <>
          <hr className="sav-line" />
          <NavLink className="sav-mi" to="/plans" onClick={onClose} aria-label="See what Pro adds" aria-describedby="sav-pro-price"><Icon name="lock" /><span className="sav-label">See what Pro adds<ProPrice className="sav-price" id="sav-pro-price" /></span><Icon name="next" /></NavLink>
        </>
      )}
    </>
  )

  const mainStep = () => (
    <>
      {said && <Say {...said} />}
      {unknown ? unchecked : current && asking?.id === current.id ? question(current) : (
        <>
          {failed && failed.id === current?.id && (
            <p className="sav-say is-err" role="alert">{`That didn’t save to ${failed.name}. Your ${noun} is still here.`}</p>
          )}
          <div className="sav-go">{primary()}</div>
        </>
      )}
      {current && !signedOut && (
        <button type="button" className="sav-mi" onClick={() => goTo('pick')}>
          <Icon name="folder" /><span className="sav-label">Save to another project</span><Icon name="next" />
        </button>
      )}
      <hr className="sav-line" />
      <RowList rows={rows} run={run} signedOut={signedOut} onShow={(row) => { setCode(row.id); goTo('code') }} />
      {community && (
        <>
          <hr className="sav-line" />
          <button
            type="button"
            className="sav-mi"
            disabled={authLoading}
            aria-busy={authLoading || undefined}
            onClick={submit}
          >
            <Icon name="users" /><span className="sav-label">Submit to the community</span>
            {signedOut && <small>Free account</small>}
          </button>
        </>
      )}
    </>
  )

  const codeRow = step === 'code' ? rows.find((r) => r.id === code) : null
  const title = codeRow ? codeRow.show.title : step === 'pick' ? 'Save to a project' : 'Save or share'

  return (
    <div className="sav-root plb-menuwrap">
      {sheet && <div className="sav-scrim" aria-hidden="true" onPointerDown={onClose} />}
      <div
        ref={panelRef}
        className={codeRow ? 'sav has-code' : 'sav'}
        role="dialog"
        aria-label={title}
        aria-modal={sheet || undefined}
        tabIndex={-1}
        data-lenis-prevent
        style={spot || undefined}
      >
        <div className={`sav-head${step === 'main' ? '' : ' has-back'}`}>
          {step !== 'main' && <button type="button" className="sav-x" aria-label="Back" onClick={() => goTo('main')}><Icon name="back" /></button>}
          <h2>{title}</h2>
          <button type="button" className="sav-x" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </div>
        {sheet && picture != null && (
          <div className="sav-strip" aria-hidden="true" style={typeof picture === 'string' ? { background: picture } : undefined}>
            {Array.isArray(picture) && picture.map((hex, i) => <i key={i} style={{ background: hex }} />)}
          </div>
        )}
        {codeRow ? <CodeStep row={codeRow} run={run} /> : step === 'pick' ? pickStep() : mainStep()}
      </div>
    </div>
  )
}
